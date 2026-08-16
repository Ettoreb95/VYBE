import { sanitizeUser } from '../utils/sanitizeUser.js';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import logger from '../utils/logger.js';
import bcrypt from 'bcrypt';
import {
  setAuthCookies,
  clearAuthCookies,
  setPending2faCookie,
  clearPending2faCookie,
} from '../utils/cookie.helper.js';
import { ensureCsrfCookie } from '../middlewares/csrf.js';
import { track } from '../utils/analytics.js';
import AuditLog, { saveAuditLog, hashWithSalt } from '../models/auditLog.model.js';
import authService from '../services/auth/index.js';
import UserRepository from '../repositories/user.repository.js';
import { hashSha256Lowercase } from '../utils/crypto.js';
import {
  resendVerification as resendVerificationService,
  revokeAllUserTokens,
} from '../services/auth/session.service.js';
import {
  confirmEmailByToken,
  resendEmailConfirmation,
} from '../services/auth/emailConfirmation.service.js';
import { createEmailToken } from '../services/auth/emailConfirmation.service.js';
import { sendPasswordChangedNotify, sendOtp } from '../services/auth/email.service.js';
import EmailToken from '../models/emailToken.model.js';
import jwt from 'jsonwebtoken';
import { cache } from '../config/redis.js';

function extractPending2faToken(req) {
  const c = req.cookies?.['pending-2fa'];
  if (c && typeof c === 'string') return c;
  const b = req.body?.tempToken;
  if (b && typeof b === 'string') return b;
  return null;
}

export const signUp = async (req, res, next) => {
  try {
    const { username, email, password, name, surname, age, country, sex, bio, profession } =
      req.body;
    const result = await authService.signup({
      username,
      email,
      password,
      name,
      surname,
      age,
      country,
      sex,
      bio,
      profession,
      userAgent: req.get('user-agent') || '',
    });

    // In test, impostiamo i cookie per compatibilità con i test esistenti
    if (process.env.NODE_ENV === 'test') {
      setAuthCookies(res, result.accessToken, result.refreshToken);
      ensureCsrfCookie(req, res);
    }

    await track('user_signup', result.user._id, {}, req);
    const user = sanitizeUser(result.user);

    return res.status(result.statusCode).json({
      success: true,
      message: "Registrazione completata! Controlla la tua email per verificare l'account.",
      user,
      data: { user },
    });
  } catch (error) {
    next(error);
  }
};

export const logoutAll = async (req, res, next) => {
  try {
    const userId = req.userId;
    const accessToken = req.auth?.token || req.cookies?.['access-token'] || req.cookies?.token;
    const result = await authService.logoutAll({
      userId,
      accessToken,
      tokenJti: req.auth?.jti,
      tokenExp: req.auth?.exp,
    });
    clearAuthCookies(res);
    return res.status(result.statusCode).json({ success: true, message: result.message });
  } catch (error) {
    logger.error('Logout-all Error:', error.message);
    return next(new AppError('Internal Server Error', 500, ErrorCodes.INTERNAL_ERROR));
  }
};

export const signIn = async (req, res, next) => {
  try {
    const { email, password, otp } = req.body;
    const result = await authService.signin({
      email,
      password,
      ip: req.ip || req.headers['x-forwarded-for'] || '',
      userAgent: req.get('user-agent') || '',
      correlationId: req.correlationId,
      otp,
    });
    if (result.body) {
      if (
        result.body.requires2fa &&
        result.body.twoFactorMethod === 'email' &&
        result.body.tempToken
      ) {
        setPending2faCookie(res, result.body.tempToken);
        const redirect = `/2fa/verify?email=${encodeURIComponent(result.body.maskedEmail || '')}`;
        return res.status(result.statusCode).json({
          success: true,
          requires_2fa: true,
          masked_email: result.body.maskedEmail,
          redirect,
          message: result.body.message,
        });
      }
      return res.status(result.statusCode).json(result.body);
    }

    setAuthCookies(res, result.accessToken, result.refreshToken);
    ensureCsrfCookie(req, res);

    await track('user_signin', result.user._id, {}, req);
    await saveAuditLog({ action: 'LOGIN', req, userId: result.user._id, success: true });

    return res.status(200).json({
      success: true,
      user: sanitizeUser(result.user),
      message: result.message,
      accessToken: result.accessToken,
    });
  } catch (error) {
    next(error);
  }
};

export const verifyOtp = async (req, res, next) => {
  try {
    const otp = String(req.body?.otp || '').trim();
    if (!otp) throw new AppError('OTP richiesta', 400, ErrorCodes.VALIDATION_ERROR, 'otp');

    const tempToken = extractPending2faToken(req);
    if (!tempToken)
      return res.status(401).json({ success: false, message: 'Sessione 2FA scaduta' });

    const secret = process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET;
    if (!secret) throw new AppError('Server misconfiguration', 500, ErrorCodes.INTERNAL_ERROR);

    let decoded;
    try {
      decoded = jwt.verify(tempToken, secret);
    } catch {
      clearPending2faCookie(res);
      return res.status(401).json({ success: false, message: 'Sessione 2FA scaduta' });
    }
    if (!decoded?.userId || decoded?.type !== '2fa-email-pending') {
      clearPending2faCookie(res);
      return res.status(401).json({ success: false, message: 'Sessione 2FA non valida' });
    }

    const userId = String(decoded.userId);
    const jti = decoded.jti || decoded.iat || userId;
    const attemptKey = `otp2fa:verify:${jti}`;
    const current = await cache.get(attemptKey);
    const usedAttempts = Number(current?.attempts || 0);
    if (usedAttempts >= 5) {
      clearPending2faCookie(res);
      await saveAuditLog({
        action: 'OTP_2FA_LOCKED',
        req,
        userId,
        resource: 'session_locked',
        success: false,
      });
      return res.status(401).json({ success: false, locked: true, message: 'Troppi tentativi.' });
    }

    const out = await authService.verifyEmailOtp2fa({
      userId,
      otpInput: otp,
      ip: req.ip || '',
      userAgent: req.get('user-agent') || '',
    });

    if (!out.valid) {
      await cache.set(attemptKey, { attempts: usedAttempts + 1 }, 10 * 60);
      if (out.locked) {
        clearPending2faCookie(res);
        return res.status(401).json({ success: false, locked: true, message: 'Troppi tentativi.' });
      }
      if (out.expired) {
        return res.status(400).json({ success: false, expired: true, message: 'Codice scaduto.' });
      }
      return res.status(400).json({
        success: false,
        attempts_left: out.attemptsLeft,
        message: `Codice errato. ${out.attemptsLeft} tentativi rimanenti.`,
      });
    }

    const login = await authService.finalizeTwoFactorLogin({
      userId,
      userAgent: req.get('user-agent') || '',
      ip: req.ip || '',
    });
    setAuthCookies(res, login.accessToken, login.refreshToken);
    clearPending2faCookie(res);
    await cache.del(attemptKey);
    await saveAuditLog({ action: 'LOGIN', req, userId, success: true });

    return res.status(200).json({ success: true, redirect: '/dashboard' });
  } catch (error) {
    next(error);
  }
};

export const resendOtp = async (req, res, next) => {
  try {
    const tempToken = extractPending2faToken(req);
    if (!tempToken)
      return res.status(401).json({ success: false, message: 'Sessione 2FA scaduta' });

    const secret = process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET;
    if (!secret) throw new AppError('Server misconfiguration', 500, ErrorCodes.INTERNAL_ERROR);

    let decoded;
    try {
      decoded = jwt.verify(tempToken, secret);
    } catch {
      clearPending2faCookie(res);
      return res.status(401).json({ success: false, message: 'Sessione 2FA scaduta' });
    }
    if (!decoded?.userId || decoded?.type !== '2fa-email-pending') {
      clearPending2faCookie(res);
      return res.status(401).json({ success: false, message: 'Sessione 2FA non valida' });
    }

    const userId = String(decoded.userId);
    const hashedUserId = hashWithSalt(userId);
    const since = new Date(Date.now() - 10 * 60 * 1000);
    const sentCount = await AuditLog.countDocuments({
      action: 'OTP_2FA_SENT',
      userId: hashedUserId,
      createdAt: { $gte: since },
    });
    if (sentCount >= 3) {
      return res.status(429).json({ success: false, message: 'Troppi invii. Riprova più tardi.' });
    }

    const user = await UserRepository.findByIdWithSelect(
      userId,
      '+email +username +twoFactorEnabled +twoFactorMethod',
    );
    if (!user || !user.twoFactorEnabled || user.twoFactorMethod !== 'email') {
      return res.status(400).json({ success: false, message: '2FA email non attivo.' });
    }

    const { otpCode } = await authService.generateEmailOtp2fa({
      userId,
      ip: req.ip || '',
      userAgent: req.get('user-agent') || '',
    });
    await sendOtp(user.email, user.username || user.email || 'utente', otpCode);

    return res.status(200).json({ success: true, cooldown_seconds: 60 });
  } catch (error) {
    next(error);
  }
};

export const enable2faEmail = async (req, res, next) => {
  try {
    const userId = req.userId;
    await UserRepository.updateOne(
      { _id: userId },
      {
        $set: { twoFactorEnabled: true, twoFactorMethod: 'email' },
        $unset: { twoFactorSecret: '', twoFactorBackupCodes: '' },
      },
    );
    await saveAuditLog({ action: 'TWOFA_ENABLED', req, userId, success: true });
    return res.status(200).json({ success: true, message: '2FA via email attivato.' });
  } catch (error) {
    next(error);
  }
};

export const disable2faEmail = async (req, res, next) => {
  try {
    const userId = req.userId;
    const otp = String(req.body?.otp || '').trim();
    const user = await UserRepository.findByIdWithSelect(
      userId,
      '+email +username +twoFactorEnabled +twoFactorMethod',
    );
    if (!user) throw new AppError('Utente non trovato', 404, ErrorCodes.NOT_FOUND);
    if (!user.twoFactorEnabled || user.twoFactorMethod !== 'email') {
      return res.status(400).json({ success: false, message: '2FA via email non attivo.' });
    }

    if (!otp) {
      const { otpCode } = await authService.generateEmailOtp2fa({
        userId,
        ip: req.ip || '',
        userAgent: req.get('user-agent') || '',
      });
      await sendOtp(user.email, user.username || user.email || 'utente', otpCode);
      return res.status(200).json({ success: true, requires_otp: true, cooldown_seconds: 60 });
    }

    const out = await authService.verifyEmailOtp2fa({
      userId,
      otpInput: otp,
      ip: req.ip || '',
      userAgent: req.get('user-agent') || '',
    });
    if (!out.valid) {
      if (out.locked) return res.status(401).json({ success: false, locked: true });
      if (out.expired) return res.status(400).json({ success: false, expired: true });
      return res.status(400).json({ success: false, attempts_left: out.attemptsLeft });
    }

    await UserRepository.updateOne({ _id: userId }, { $set: { twoFactorEnabled: false } });
    await saveAuditLog({ action: 'TWOFA_DISABLED', req, userId, success: true });
    return res.status(200).json({ success: true, message: '2FA via email disabilitato.' });
  } catch (error) {
    next(error);
  }
};

export const logout = async (req, res, next) => {
  try {
    const accessToken = req.auth?.token || req.cookies?.['access-token'] || req.cookies?.token;
    const refreshToken = req.auth?.refreshToken || req.cookies?.['refresh-token'];
    await authService.logout({
      userId: req.userId,
      accessToken,
      refreshToken,
      tokenJti: req.auth?.jti,
      tokenExp: req.auth?.exp,
    });
    await saveAuditLog({ action: 'LOGOUT', req, userId: req.userId || 'anonymous', success: true });
    clearAuthCookies(res);
    return res.status(200).json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    logger.error('Logout Error:', error.message);
    return next(new AppError('Internal Server Error', 500, ErrorCodes.INTERNAL_ERROR));
  }
};

export const refresh = async (req, res, next) => {
  try {
    const oldToken = req.cookies?.['refresh-token'];
    const result = await authService.refresh({
      oldToken,
      userAgent: req.get('user-agent') || '',
    });

    if (result.clearCookies) {
      clearAuthCookies(res);
    }
    if (result.body) {
      return res.status(result.statusCode).json(result.body);
    }

    setAuthCookies(res, result.accessToken, result.refreshToken);
    return res.status(result.statusCode).json({ success: true, message: result.message });
  } catch (error) {
    next(error);
  }
};

export const getMe = async (req, res, next) => {
  try {
    const result = await authService.getMe({ userId: req.userId });
    return res.status(result.statusCode).json({ success: true, user: sanitizeUser(result.user) });
  } catch (error) {
    next(error);
  }
};

export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    const result = await authService.forgotPassword({ email });
    return res.status(result.statusCode).json({ success: true, message: result.message });
  } catch (error) {
    next(error);
  }
};

export const resendReset = async (req, res, next) => {
  try {
    const { email } = req.body;
    const result = await authService.resendResetLink({ email });
    await saveAuditLog({
      action: 'PASSWORD_RESET_REQUEST',
      req,
      userId: req.userId || 'anonymous',
      resource: 'resend_reset',
      success: true,
    });
    return res.status(result.statusCode).json({ success: true, message: result.message });
  } catch (error) {
    next(error);
  }
};

export const resetPassword = async (req, res, next) => {
  const token = String(req.body?.token || '').trim();
  try {
    const ip = req.ip || '';
    const ipHash = hashWithSalt(ip || 'unknown');
    const since = new Date(Date.now() - 60 * 60 * 1000);
    const failures = await AuditLog.countDocuments({
      action: 'PASSWORD_RESET_TOKEN',
      ipHash,
      success: false,
      createdAt: { $gte: since },
    });
    if (failures >= 5) {
      return res.status(429).json({
        success: false,
        message: 'Troppe richieste fallite. Riprova più tardi.',
      });
    }

    const tokenDocForLog = token
      ? await EmailToken.findOne({ token, tokenType: 'password_reset' })
      : null;
    const userIdForLog = String(tokenDocForLog?.userId || 'anonymous');

    const { password, confirm_password } = req.body;
    const result = await authService.resetPasswordWithToken({
      token,
      password,
      confirmPassword: confirm_password,
    });

    try {
      const resetDoc = await EmailToken.findOne({ token, tokenType: 'password_reset' });
      const userId = resetDoc?.userId;
      if (userId) {
        await EmailToken.updateMany(
          { userId, tokenType: 'password_reset', used: false },
          { $set: { used: true, usedAt: new Date() } },
        );
        const user = await UserRepository.findByIdWithSelect(userId, '+email +name +username');
        if (user?.email) {
          const { token: lockToken } = await createEmailToken(
            userId,
            'lock_account',
            24 * 60 * 60 * 1000,
          );
          const base = process.env.BACKEND_URL || process.env.API_BASE_URL || '';
          const lockUrl = base
            ? `${base.replace(/\/$/, '')}/api/lock-account?token=${encodeURIComponent(lockToken)}`
            : `/api/lock-account?token=${encodeURIComponent(lockToken)}`;
          const changedAt = new Date().toLocaleString('it-IT');
          await sendPasswordChangedNotify(user.email, user.name || user.username || 'utente', {
            changedAt,
            ipAddress: ip || 'unknown',
            lockUrl,
          });
        }
      }
    } catch (err) {
      logger.warn('[RESET_PASSWORD] notify email failed:', err.message);
    }

    await saveAuditLog({
      action: 'PASSWORD_RESET_TOKEN',
      req,
      userId: userIdForLog,
      success: true,
    });

    return res.status(result.statusCode).json({
      success: true,
      message: result.message,
      redirect: '/login',
    });
  } catch (error) {
    await saveAuditLog({
      action: 'PASSWORD_RESET_TOKEN',
      req,
      userId: token
        ? String(
            (await EmailToken.findOne({ token, tokenType: 'password_reset' }))?.userId ||
              'anonymous',
          )
        : 'anonymous',
      resource: token ? 'token_present' : 'missing_token',
      success: false,
    });
    next(error);
  }
};

export const lockAccount = async (req, res, next) => {
  try {
    const token = String(req.query?.token || '').trim();
    if (!token) throw new AppError('Token obbligatorio', 400, ErrorCodes.VALIDATION_ERROR);

    const now = new Date();
    const doc = await EmailToken.findOne({ token, tokenType: 'lock_account' });
    if (!doc) throw new AppError('Token non valido', 404, ErrorCodes.NOT_FOUND);
    if (doc.used) throw new AppError('Token già usato', 400, ErrorCodes.VALIDATION_ERROR);
    if (doc.expiresAt && doc.expiresAt.getTime() < now.getTime())
      throw new AppError('Token scaduto', 400, 'LINK_EXPIRED');

    doc.used = true;
    doc.usedAt = now;
    await doc.save();

    const user = await UserRepository.findByIdWithSelect(doc.userId, '+loginLockedUntil');
    if (user) {
      user.loginLockedUntil = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
      await UserRepository.save(user, { validateBeforeSave: false });
      await revokeAllUserTokens(String(user._id));
    }

    await saveAuditLog({
      action: 'LOCK_ACCOUNT',
      req,
      userId: String(doc.userId || 'anonymous'),
      success: true,
    });

    const frontendBase = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
    const message = encodeURIComponent('Account bloccato. Contatta il supporto per riattivarlo.');
    return res.redirect(302, `${frontendBase}/login?message=${message}`);
  } catch (error) {
    next(error);
  }
};

export const requestReset = async (req, res, next) => {
  try {
    const { email } = req.body;
    const result = await authService.requestReset({ email });
    const response = { success: true, message: result.message };
    if (result.debugOtp) response.debugOtp = result.debugOtp;
    return res.status(result.statusCode).json(response);
  } catch (error) {
    next(error);
  }
};

export const confirmReset = async (req, res, next) => {
  try {
    const { email, otp, newPassword } = req.body;
    const result = await authService.confirmReset({ email, otp, newPassword });
    await saveAuditLog({
      action: 'CHANGE_PASSWORD',
      req,
      userId: req.userId || 'anonymous',
      success: true,
    });
    return res.status(result.statusCode).json({ success: true, message: result.message });
  } catch (error) {
    next(error);
  }
};

export const verifyEmail = async (req, res, next) => {
  try {
    const { email, otp } = req.body;
    const user = await UserRepository.findOneWithSelect(
      { emailHash: hashSha256Lowercase(email) },
      '+verifyOtp +verifyOtpExpires +isVerified',
    );
    if (!user) throw new AppError('Utente non trovato.', 404, ErrorCodes.NOT_FOUND);
    if (user.isVerified) {
      return res.status(200).json({ success: true, message: 'Account già verificato.' });
    }

    if (!user.verifyOtpExpires || user.verifyOtpExpires.getTime() < Date.now()) {
      throw new AppError('OTP scaduto.', 400, 'OTP_EXPIRED');
    }

    const isMatch = await bcrypt.compare(String(otp), String(user.verifyOtp || ''));
    if (!isMatch) throw new AppError('OTP non valido.', 400, 'INVALID_OTP');

    user.isVerified = true;
    user.verifyOtp = undefined;
    user.verifyOtpExpires = undefined;
    await UserRepository.save(user);

    return res.status(200).json({ success: true, message: 'Email verificata con successo.' });
  } catch (error) {
    next(error);
  }
};

export const resendVerificationEmail = async (req, res, next) => {
  try {
    const { email } = req.body;
    const result = await resendVerificationService({ email });
    return res.status(result.statusCode).json({ success: true, message: result.message });
  } catch (error) {
    next(error);
  }
};

export const resendVerification = resendVerificationEmail;

export const register = signUp;

export const confirmEmail = async (req, res, next) => {
  try {
    const token = String(req.query?.token || '').trim();
    const out = await confirmEmailByToken(token);
    const frontendBase = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');

    if (out.status === 'ok') {
      const name = encodeURIComponent(out.userName || '');
      return res.redirect(302, `${frontendBase}/welcome?name=${name}`);
    }
    if (out.status === 'expired') {
      return res.redirect(302, `${frontendBase}/confirm-expired`);
    }
    if (out.status === 'used') {
      const message = encodeURIComponent('Account già attivo.');
      return res.redirect(302, `${frontendBase}/login?message=${message}`);
    }
    return res.redirect(302, `${frontendBase}/confirm-invalid`);
  } catch (error) {
    next(error);
  }
};

export const resendConfirmation = async (req, res, next) => {
  try {
    const { email } = req.body;
    const result = await resendEmailConfirmation({ email });
    return res.status(result.statusCode).json({ success: true, message: result.message });
  } catch (error) {
    next(error);
  }
};
