import User from '../models/user.model.js';
import RefreshToken from '../models/RefreshToken.js';
import { genToken } from '../config/token.js';
import { sanitizeUser } from '../utils/sanitizeUser.js';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import AppError from '../utils/AppError.js';
import {
  validateSignupInput,
  validateEmail,
  validatePassword,
  validatePersonalData,
} from '../utils/validators.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import logger from '../utils/logger.js';
import { setAuthCookies, clearAuthCookies } from '../utils/cookie.helper.js';
import jwt from 'jsonwebtoken';
import redisClient from '../config/redis.js';
import { generateCsrfToken, setCsrfCookie } from '../middlewares/csrf.js';
import { track } from '../utils/analytics.js';
import { saveAuditLog } from '../models/auditLog.model.js';
import { hashSha256Lowercase } from '../utils/crypto.js';

export const signUp = async (req, res, next) => {
  try {
    const { username, email, password, name, surname, age, country, sex, bio, profession } =
      req.body;

    // Debug log per diagnosi errori
    logger.info('Signup Request:', {
      username,
      email,
      name,
      surname,
      age,
      country,
      sex,
      bio,
      profession,
    });

    // Validazione Input Account
    const accountValidation = validateSignupInput({ username, email, password });
    if (!accountValidation.valid) {
      let errorMessage = accountValidation.error;
      let code = accountValidation.code || ErrorCodes.VALIDATION_ERROR; // Use code from validator if present

      if (accountValidation.field === 'username')
        errorMessage = 'Nome utente non valido (3-30 caratteri alfanumerici).';
      if (accountValidation.field === 'email') errorMessage = 'Formato email non valido.';
      if (accountValidation.field === 'password') {
        errorMessage =
          'La password deve essere di almeno 8 caratteri, contenere un numero e una maiuscola.';
        code = ErrorCodes.VALIDATION_ERROR;
      }

      // Correct order of arguments: message, statusCode, code, field
      return next(new AppError(errorMessage, 400, code, accountValidation.field));
    }

    // Validazione Dati Personali
    const personalDataValidation = validatePersonalData({ name, surname, age, country, sex });
    if (!personalDataValidation.valid) {
      const firstErrorField = Object.keys(personalDataValidation.errors)[0];
      const errorMessage = personalDataValidation.errors[firstErrorField];
      return next(new AppError(errorMessage, 400, ErrorCodes.VALIDATION_ERROR, firstErrorField));
    }

    const existingUser = await User.findOne({
      $or: [{ emailHash: hashSha256Lowercase(email) }, { username }],
    });
    if (existingUser) {
      if (existingUser.email === email) {
        return next(
          new AppError(
            'Email già registrata. Prova ad accedere.',
            400,
            ErrorCodes.VALIDATION_ERROR,
            'email',
          ),
        );
      }
      if (existingUser.username === username) {
        return next(
          new AppError(
            'Nome utente già in uso. Scegli un altro.',
            400,
            ErrorCodes.VALIDATION_ERROR,
            'username',
          ),
        );
      }
      return next(new AppError('Utente già registrato.', 400, ErrorCodes.USER_EXISTS));
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const newUser = new User({
      username,
      email,
      password: hashedPassword,
      name,
      surname,
      age,
      country,
      sex,
      bio: bio || '',
      profession: profession || '',
    });

    await newUser.save();

    // Genera OTP verifica email (6 cifre)
    const verifyOtp = Math.floor(100000 + Math.random() * 900000).toString();
    const hashedVerifyOtp = await bcrypt.hash(verifyOtp, 10);
    newUser.verifyOtp = hashedVerifyOtp;
    newUser.verifyOtpExpires = Date.now() + 24 * 60 * 60 * 1000; // 24 ore
    await newUser.save();

    // Log OTP in development (da sostituire con SMTP in produzione)
    if (process.env.NODE_ENV !== 'production') {
      logger.info(`[DEV] Email verify OTP for ${newUser.email}: ${verifyOtp}`);
    }

    let token;
    try {
      token = genToken(newUser._id);
    } catch (tokenError) {
      logger.error('Token generation failed:', { error: tokenError.message });
      return next(
        new AppError(
          'Errore del server. Riprova tra qualche istante.',
          500,
          ErrorCodes.INTERNAL_ERROR,
        ),
      );
    }

    // Crea refresh token persistente (7 giorni) con family id per device/session
    const refreshToken = crypto.randomBytes(64).toString('hex');
    const familyId = (crypto.randomUUID && crypto.randomUUID()) || crypto.randomBytes(16).toString('hex');
    await RefreshToken.create({
      token: refreshToken,
      family: familyId,
      userId: newUser._id,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      deviceInfo: req.get('user-agent') || '',
    });

    setAuthCookies(res, token, refreshToken);
    const existingCsrf = req.cookies?.['csrf-token'];
    const csrfToken = existingCsrf || generateCsrfToken();
    if (!existingCsrf) setCsrfCookie(res, csrfToken);

    await track('user_signup', newUser._id, {}, req);

    return res.status(201).json({
      success: true,
      user: sanitizeUser(newUser),
      message: 'User registered successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const logoutAll = async (req, res, next) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return next(new AppError('Unauthorized', 401, ErrorCodes.UNAUTHORIZED));
    }
    await RefreshToken.updateMany(
      { userId },
      { $set: { revoked: true, revokedAt: new Date() } },
    );
    // Blacklist current access token if present
    const accessToken = req.cookies?.access_token;
    if (accessToken) {
      let ttl = 15 * 60;
      try {
        const decoded = jwt.decode(accessToken);
        if (decoded?.exp) {
          const rem = decoded.exp - Math.floor(Date.now() / 1000);
          if (rem > 0) ttl = rem;
        }
      } catch {}
      try {
        await redisClient.setEx(`blacklist:${accessToken}`, ttl, '1');
      } catch {}
    }
    clearAuthCookies(res);
    return res.status(200).json({ success: true, message: 'Logged out from all devices' });
  } catch (error) {
    logger.error('Logout-all Error:', error.message);
    return next(new AppError('Internal Server Error', 500, ErrorCodes.INTERNAL_ERROR));
  }
};

export const signIn = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // Validazione base input
    const emailValidation = validateEmail(email);
    if (!emailValidation.valid) {
      return next(new AppError(emailValidation.error, 400, ErrorCodes.VALIDATION_ERROR, 'email'));
    }

    const passwordValidation = validatePassword(password);
    if (!passwordValidation.valid) {
      return next(
        new AppError(passwordValidation.error, 400, ErrorCodes.VALIDATION_ERROR, 'password'),
      );
    }

    const user = await User.findOne({ emailHash: hashSha256Lowercase(email) });
    if (!user) {
      return next(
        new AppError(req.t('auth.invalid_credentials'), 400, ErrorCodes.INVALID_CREDENTIALS),
      );
    }

    // Account lock check
    if (user.loginLockedUntil && user.loginLockedUntil.getTime() > Date.now()) {
      return res
        .status(429)
        .json({ success: false, message: req.t('auth.invalid_credentials'), code: ErrorCodes.ACCOUNT_LOCKED });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      const attempts = (user.loginAttempts || 0) + 1;
      user.loginAttempts = attempts;
      if (attempts >= 3) {
        user.loginLockedUntil = new Date(Date.now() + 15 * 60 * 1000);
        user.loginAttempts = 0;
      }
      await user.save({ validateBeforeSave: false });
      return res
        .status(400)
        .json({ success: false, message: req.t('auth.invalid_credentials'), code: ErrorCodes.INVALID_CREDENTIALS });
    }
    // Silent rehash if cost factor < 12
    try {
      const parts = String(user.password).split('$');
      const cost = parts.length > 2 ? parseInt(parts[2], 10) : NaN;
      if (!isNaN(cost) && cost < 12) {
        const newHash = await bcrypt.hash(password, 12);
        await User.updateOne({ _id: user._id }, { $set: { password: newHash } });
      }
    } catch {}

    let token;
    try {
      token = genToken(user._id);
    } catch (tokenError) {
      logger.error('Token generation failed:', { error: tokenError.message });
      return next(
        new AppError('Error generating authentication token', 500, ErrorCodes.INTERNAL_ERROR),
      );
    }

    // Crea refresh token persistente (7 giorni) con family id per device/session
    const refreshToken = crypto.randomBytes(64).toString('hex');
    const familyId = (crypto.randomUUID && crypto.randomUUID()) || crypto.randomBytes(16).toString('hex');
    await RefreshToken.create({
      token: refreshToken,
      family: familyId,
      userId: user._id,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      deviceInfo: req.get('user-agent') || '',
    });

    // Reset lock/attempts and update login streak/metadata
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const lastLogin = user.lastLoginDate ? new Date(user.lastLoginDate) : null;
    if (lastLogin) lastLogin.setHours(0, 0, 0, 0);
    const isNewDay = !lastLogin || lastLogin.getTime() < today.getTime();
    const isConsecutive = lastLogin && today.getTime() - lastLogin.getTime() === 86400000;
    let loginStreak = user.loginStreak || 0;
    if (isNewDay) {
      loginStreak = isConsecutive ? loginStreak + 1 : 1;
    }
    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          loginAttempts: 0,
          loginLockedUntil: null,
          lastLoginAt: new Date(),
          lastLoginIP: req.ip || req.headers['x-forwarded-for'] || '',
          lastLoginDate: isNewDay ? new Date() : user.lastLoginDate || new Date(),
          loginStreak,
        },
      },
    );

    setAuthCookies(res, token, refreshToken);
    const existingCsrf = req.cookies?.['csrf-token'];
    const csrfToken = existingCsrf || generateCsrfToken();
    if (!existingCsrf) setCsrfCookie(res, csrfToken);

    await track('user_signin', user._id, {}, req);
    await saveAuditLog({ action: 'LOGIN', req, userId: user._id, success: true });

    return res.status(200).json({
      success: true,
      user: sanitizeUser(user),
      message: 'Logged in successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const logout = async (req, res, next) => {
  try {
    const accessToken = req.cookies?.access_token;
    const refreshToken = req.cookies?.refresh_token;

    if (refreshToken) {
      await RefreshToken.updateOne(
        { token: refreshToken },
        { $set: { revoked: true, revokedAt: new Date() } },
      );
    }

    if (accessToken) {
      let ttl = 15 * 60;
      try {
        const decoded = jwt.decode(accessToken);
        if (decoded?.exp) {
          const rem = decoded.exp - Math.floor(Date.now() / 1000);
          if (rem > 0) ttl = rem;
        }
      } catch {}
      try {
        await redisClient.setEx(`blacklist:${accessToken}`, ttl, '1');
      } catch {}
    }

    clearAuthCookies(res);
    await saveAuditLog({ action: 'LOGOUT', req, userId: req.userId || 'anonymous', success: true });
    return res.status(200).json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    logger.error('Logout Error:', error.message);
    return next(new AppError('Internal Server Error', 500, ErrorCodes.INTERNAL_ERROR));
  }
};

export const refresh = async (req, res, next) => {
  try {
    const oldToken = req.cookies?.refresh_token;
    if (!oldToken) {
      return next(new AppError('Missing refresh token', 401, ErrorCodes.UNAUTHORIZED));
    }
    const tokenDoc = await RefreshToken.findOne({ token: oldToken });
    if (!tokenDoc) {
      return next(new AppError('Invalid refresh token', 401, ErrorCodes.UNAUTHORIZED));
    }
    // Reuse detection or invalid state
    if (tokenDoc.revoked || tokenDoc.revokedAt || tokenDoc.expiresAt < new Date()) {
      if (tokenDoc.family && tokenDoc.userId) {
        await RefreshToken.updateMany(
          { family: tokenDoc.family, userId: tokenDoc.userId, revoked: false },
          { $set: { revoked: true, revokedAt: new Date() } },
        );
      }
      // Pulisci cookie e ritorna 401
      clearAuthCookies(res);
      return res.status(401).json({
        success: false,
        message: 'Refresh token reuse detected',
        code: ErrorCodes.UNAUTHORIZED,
      });
    }

    // Rotazione: revoca il vecchio e crea il nuovo
    tokenDoc.revoked = true;
    tokenDoc.revokedAt = new Date();
    await tokenDoc.save();

    const newRefresh = crypto.randomBytes(64).toString('hex');
    await RefreshToken.create({
      token: newRefresh,
      family: tokenDoc.family,
      userId: tokenDoc.userId,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      deviceInfo: req.get('user-agent') || '',
    });

    // Nuovo access token 15m
    const newAccess = genToken(tokenDoc.userId);

    setAuthCookies(res, newAccess, newRefresh);
    return res.status(200).json({ success: true, message: 'Tokens refreshed' });
  } catch (error) {
    next(error);
  }
};

export const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      return next(new AppError('User not found', 404, ErrorCodes.NOT_FOUND));
    }
    return res.status(200).json({ success: true, user: sanitizeUser(user) });
  } catch (error) {
    next(error);
  }
};

export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;

    // Validation
    if (!email) {
      return next(new AppError('Email is required', 400, ErrorCodes.VALIDATION_ERROR, 'email'));
    }

    const user = await User.findOne({ emailHash: hashSha256Lowercase(email) });

    if (!user) {
      // No user enumeration
      return res.status(200).json({
        success: true,
        message: 'If an account with that email exists, a reset link has been sent.',
      });
    }

    // Generate token
    const resetToken = crypto.randomBytes(32).toString('hex');

    // Hash token and save to DB
    user.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    user.resetPasswordExpires = Date.now() + 60 * 60 * 1000; // 1 hour

    await user.save({ validateBeforeSave: false });

    // Create reset URL
    const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`;

    // Send email
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: process.env.SMTP_PORT,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    const message = {
      from: `"VYBE Support" <${process.env.SMTP_USER}>`,
      to: user.email,
      subject: 'Password Reset Request',
      text: `You requested a password reset. Please go to this link to reset your password: \n\n ${resetUrl} \n\n If you did not request this, please ignore this email.`,
      html: `
                <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
                    <h2>Reset Your Password</h2>
                    <p>You requested a password reset for your VYBE account.</p>
                    <p>Please click the button below to reset your password. This link is valid for 1 hour.</p>
                    <a href="${resetUrl}" style="display: inline-block; padding: 12px 24px; background-color: #6366f1; color: white; text-decoration: none; border-radius: 6px; font-weight: bold;">Reset Password</a>
                    <p style="margin-top: 24px; font-size: 12px; color: #6b7280;">If you did not request this, please ignore this email.</p>
                </div>
            `,
    };

    try {
      await transporter.sendMail(message);

      res.status(200).json({
        success: true,
        message: 'If an account with that email exists, a reset link has been sent.',
      });
    } catch (emailError) {
      user.resetPasswordToken = undefined;
      user.resetPasswordExpires = undefined;
      await user.save({ validateBeforeSave: false });

      logger.error('Email send failed:', emailError);
      return next(new AppError('Email could not be sent', 500, ErrorCodes.INTERNAL_ERROR));
    }
  } catch (error) {
    next(error);
  }
};

export const requestReset = async (req, res, next) => {
  try {
    const { email } = req.body;

    const emailValidation = validateEmail(email);
    if (!emailValidation.valid) {
      return next(new AppError(emailValidation.error, 400, ErrorCodes.VALIDATION_ERROR, 'email'));
    }

    const user = await User.findOne({ emailHash: hashSha256Lowercase(email) });
    if (!user) {
      // Per sicurezza, non riveliamo se l'utente esiste o no
      // Ma per il task, restituiamo successo
      return res.status(200).json({
        success: true,
        message: 'If an account with that email exists, a reset code has been sent.',
      });
    }

    // Genera OTP 6 cifre
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    // Hash OTP
    const hashedOtp = await bcrypt.hash(otp, 10);

    // Salva su DB
    user.resetOtp = hashedOtp;
    user.resetOtpExpires = Date.now() + 15 * 60 * 1000; // 15 minuti
    await user.save();

    const response = {
      success: true,
      message: 'If an account with that email exists, a reset code has been sent.',
    };

    // Debug mode per sviluppo
    if (process.env.NODE_ENV !== 'production') {
      response.debugOtp = otp;
    }

    return res.status(200).json(response);
  } catch (error) {
    next(error);
  }
};

export const confirmReset = async (req, res, next) => {
  try {
    const { email, otp, newPassword } = req.body;

    if (!email || !otp || !newPassword) {
      return next(new AppError('All fields are required', 400, ErrorCodes.VALIDATION_ERROR));
    }

    const user = await User.findOne({ emailHash: hashSha256Lowercase(email) });
    if (!user) {
      return next(new AppError('User not found', 404, ErrorCodes.USER_NOT_FOUND));
    }

    // Verifica scadenza
    if (!user.resetOtpExpires || user.resetOtpExpires < Date.now()) {
      return next(new AppError('Reset code expired', 400, 'EXPIRED_OTP'));
    }

    // Verifica OTP
    const isMatch = await bcrypt.compare(otp, user.resetOtp);
    if (!isMatch) {
      return next(new AppError('Invalid reset code', 400, 'INVALID_OTP'));
    }

    // Valida nuova password
    const passwordValidation = validatePassword(newPassword);
    if (!passwordValidation.valid) {
      return next(
        new AppError(passwordValidation.error, 400, ErrorCodes.VALIDATION_ERROR, 'password'),
      );
    }

    // Hash e salva nuova password
    const hashedPassword = await bcrypt.hash(newPassword, 12);
    user.password = hashedPassword;
    user.resetOtp = undefined;
    user.resetOtpExpires = undefined;
    await user.save();
    await saveAuditLog({ action: 'CHANGE_PASSWORD', req, userId: user._id, success: true });

    return res.status(200).json({
      success: true,
      message: 'Password reset successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const verifyEmail = async (req, res, next) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return next(new AppError('Email and OTP are required', 400, ErrorCodes.VALIDATION_ERROR));
    }

    const user = await User.findOne({ emailHash: hashSha256Lowercase(email) });
    if (!user) {
      return next(new AppError('User not found', 404, ErrorCodes.NOT_FOUND));
    }

    if (user.isVerified) {
      return res.status(200).json({ success: true, message: 'Email already verified' });
    }

    if (!user.verifyOtpExpires || user.verifyOtpExpires < Date.now()) {
      return next(new AppError('Verification code expired', 400, 'EXPIRED_OTP'));
    }

    const isMatch = await bcrypt.compare(otp, user.verifyOtp);
    if (!isMatch) {
      return next(new AppError('Invalid verification code', 400, 'INVALID_OTP'));
    }

    user.isVerified = true;
    user.verifyOtp = null;
    user.verifyOtpExpires = null;
    await user.save();

    return res.status(200).json({ success: true, message: 'Email verified successfully' });
  } catch (error) {
    next(error);
  }
};
