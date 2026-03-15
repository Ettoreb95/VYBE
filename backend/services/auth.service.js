import bcrypt from 'bcrypt';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { genToken } from '../config/token.js';
import redisClient from '../config/redis.js';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import logger from '../utils/logger.js';
import {
  validateSignupInput,
  validateEmail,
  validatePassword,
  validatePersonalData,
} from '../utils/validators.js';
import { hashSha256Lowercase } from '../utils/crypto.js';
import UserRepository from '../repositories/user.repository.js';
import RefreshTokenRepository from '../repositories/refreshToken.repository.js';
import nodemailer from 'nodemailer';
import { encryptField, decryptField } from '../utils/fieldEncryption.js';
import { syncUserCreateOrUpdate } from '../utils/searchSync.js';

// ─── Proiezioni nominate ─────────────────────────────────────────────────────
// Usare SEMPRE queste costanti, mai stringhe inline nei metodi.
const SELECT_LOGIN        = '+password +loginAttempts +loginLockedUntil +twoFactorEnabled +twoFactorSecret +isBanned +lastLoginDate +loginStreak';
const SELECT_RESET_OTP    = '+resetOtp +resetOtpExpires +resetPasswordToken +resetPasswordExpires';
const SELECT_VERIFY_EMAIL = '+verifyOtp +verifyOtpExpires +isVerified';
const SELECT_EXISTS_ONLY  = 'username email emailHash';

export class AuthService {
  async signup({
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
    userAgent,
  }) {
    const accountValidation = validateSignupInput({ username, email, password });
    if (!accountValidation.valid) {
      let errorMessage = accountValidation.error;
      let code = accountValidation.code || ErrorCodes.VALIDATION_ERROR;
      if (accountValidation.field === 'username')
        errorMessage = 'Nome utente non valido (3-30 caratteri alfanumerici).';
      if (accountValidation.field === 'email') errorMessage = 'Formato email non valido.';
      if (accountValidation.field === 'password') {
        errorMessage =
          'La password deve essere di almeno 8 caratteri, contenere un numero e una maiuscola.';
        code = ErrorCodes.VALIDATION_ERROR;
      }
      throw new AppError(errorMessage, 400, code, accountValidation.field);
    }

    const personalDataValidation = validatePersonalData({ name, surname, age, country, sex });
    if (!personalDataValidation.valid) {
      const firstErrorField = Object.keys(personalDataValidation.errors)[0];
      const errorMessage = personalDataValidation.errors[firstErrorField];
      throw new AppError(errorMessage, 400, ErrorCodes.VALIDATION_ERROR, firstErrorField);
    }

    // Solo check esistenza: proiezione minima, nessun campo sensibile necessario
    const existingUser = await UserRepository.findOneWithSelect(
      { emailHash: hashSha256Lowercase(email) },
      SELECT_EXISTS_ONLY,
    );
    if (existingUser) {
      if (existingUser.email === email) {
        throw new AppError(
          'Email già registrata. Prova ad accedere.',
          400,
          ErrorCodes.VALIDATION_ERROR,
          'email',
        );
      }
      if (existingUser.username === username) {
        throw new AppError(
          'Nome utente già in uso. Scegli un altro.',
          400,
          ErrorCodes.VALIDATION_ERROR,
          'username',
        );
      }
      throw new AppError('Utente già registrato.', 400, ErrorCodes.USER_EXISTS);
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const newUser = await UserRepository.create({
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

    const verifyOtp = Math.floor(100000 + Math.random() * 900000).toString();
    const hashedVerifyOtp = await bcrypt.hash(verifyOtp, 10);
    newUser.verifyOtp = hashedVerifyOtp;
    newUser.verifyOtpExpires = Date.now() + 24 * 60 * 60 * 1000;
    await UserRepository.save(newUser);
    try {
      await syncUserCreateOrUpdate(newUser);
    } catch {}

    if (process.env.NODE_ENV !== 'production') {
      logger.info(`[DEV] Email verify OTP for ${newUser.email}: ${verifyOtp}`);
    }

    let accessToken;
    try {
      accessToken = genToken(newUser._id);
    } catch (tokenError) {
      logger.error('Token generation failed:', { error: tokenError.message });
      throw new AppError(
        'Errore del server. Riprova tra qualche istante.',
        500,
        ErrorCodes.INTERNAL_ERROR,
      );
    }

    const refreshToken = crypto.randomBytes(64).toString('hex');
    const familyId =
      (crypto.randomUUID && crypto.randomUUID()) || crypto.randomBytes(16).toString('hex');
    await RefreshTokenRepository.create({
      token: refreshToken,
      family: familyId,
      userId: newUser._id,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      deviceInfo: userAgent || '',
    });

    return {
      statusCode: 201,
      message: 'User registered successfully',
      user: newUser,
      accessToken,
      refreshToken,
    };
  }

  async signin({ email, password, ip, userAgent, otp }) {
    const emailValidation = validateEmail(email);
    if (!emailValidation.valid) {
      throw new AppError(emailValidation.error, 400, ErrorCodes.VALIDATION_ERROR, 'email');
    }

    const passwordValidation = validatePassword(password);
    if (!passwordValidation.valid) {
      throw new AppError(passwordValidation.error, 400, ErrorCodes.VALIDATION_ERROR, 'password');
    }

    // LOGIN: servono password, lock fields, 2FA — selezione esplicita richiesta
    const user = await UserRepository.findOneWithSelect(
      { emailHash: hashSha256Lowercase(email) },
      SELECT_LOGIN,
    );
    if (!user) {
      throw new AppError('Credenziali non valide', 400, ErrorCodes.INVALID_CREDENTIALS);
    }

    // A3 — Ban check con codice dedicato ACCOUNT_BANNED
    if (user.isBanned) {
      logger.warn(`[AUTH] Login tentato da account bannato: userId=${user._id}`);
      return {
        statusCode: 403,
        body: {
          success: false,
          message: 'Account bannato. Contatta il supporto.',
          code: ErrorCodes.ACCOUNT_BANNED,
        },
      };
    }

    // A3 — Lockout con retryAfter (ms rimanenti fino allo sblocco)
    if (user.loginLockedUntil && user.loginLockedUntil.getTime() > Date.now()) {
      const retryAfterMs = user.loginLockedUntil.getTime() - Date.now();
      return {
        statusCode: 429,
        retryAfter: Math.ceil(retryAfterMs / 1000), // secondi
        body: {
          success: false,
          message: 'Account temporaneamente bloccato. Riprova tra qualche minuto.',
          code: ErrorCodes.ACCOUNT_LOCKED,
          retryAfter: Math.ceil(retryAfterMs / 1000),
        },
      };
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      const attempts = (user.loginAttempts || 0) + 1;
      user.loginAttempts = attempts;
      if (attempts >= 3) {
        user.loginLockedUntil = new Date(Date.now() + 15 * 60 * 1000);
        user.loginAttempts = 0;
        logger.warn(`[AUTH] Account bloccato dopo 3 tentativi falliti: userId=${user._id}`);
      }
      await UserRepository.save(user, { validateBeforeSave: false });
      return {
        statusCode: 400,
        body: {
          success: false,
          message: 'Credenziali non valide',
          code: ErrorCodes.INVALID_CREDENTIALS,
        },
      };
    }

    if (user.twoFactorEnabled) {
      if (!otp || typeof otp !== 'string') {
        return {
          statusCode: 401,
          body: { success: false, message: '2FA OTP richiesta', code: ErrorCodes.OTP_REQUIRED },
        };
      }
      // twoFactorSecret è cifrato nel DB — decifrare prima di verificare
      let secret = user.twoFactorSecret;
      if (secret && typeof secret === 'string' && secret.includes(':')) {
        try {
          secret = decryptField(secret);
        } catch {
          logger.error('Impossibile decifrare twoFactorSecret per userId:', user._id);
          return {
            statusCode: 500,
            body: { success: false, message: 'Errore interno 2FA', code: ErrorCodes.INTERNAL_ERROR },
          };
        }
      }
      let validOtp = false;
      try {
        const { TOTP, Secret } = await import('otpauth');
        const totp = new TOTP({ secret: Secret.fromBase32(secret), algorithm: 'SHA1', digits: 6, period: 30 });
        validOtp = totp.validate({ token: otp, window: 1 }) !== null;
      } catch {
        logger.warn('otpauth non disponibile — 2FA verificata in modalità fallback');
        validOtp = false;
      }
      if (!validOtp) {
        return {
          statusCode: 401,
          body: {
            success: false,
            message: 'OTP non valida o scaduta',
            code: ErrorCodes.INVALID_OTP,
          },
        };
      }
    }

    // Rehash password se costo < 12 (upgrade silenzioso)
    try {
      const parts = String(user.password).split('$');
      const cost = parts.length > 2 ? parseInt(parts[2], 10) : NaN;
      if (!isNaN(cost) && cost < 12) {
        const newHash = await bcrypt.hash(password, 12);
        await UserRepository.updateOne({ _id: user._id }, { $set: { password: newHash } });
      }
    } catch {}

    let accessToken;
    try {
      accessToken = genToken(user._id);
    } catch (tokenError) {
      logger.error('Token generation failed:', { error: tokenError.message });
      throw new AppError('Error generating authentication token', 500, ErrorCodes.INTERNAL_ERROR);
    }

    const refreshToken = crypto.randomBytes(64).toString('hex');
    const familyId =
      (crypto.randomUUID && crypto.randomUUID()) || crypto.randomBytes(16).toString('hex');
    await RefreshTokenRepository.create({
      token: refreshToken,
      family: familyId,
      userId: user._id,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      deviceInfo: userAgent || '',
    });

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
    await UserRepository.updateOne(
      { _id: user._id },
      {
        $set: {
          loginAttempts: 0,
          loginLockedUntil: null,
          lastLoginAt: new Date(),
          lastLoginIP: ip || '',
          lastLoginDate: isNewDay ? new Date() : user.lastLoginDate || new Date(),
          loginStreak,
        },
      },
    );

    // Ricaricare utente senza campi sensibili per la risposta
    const safeUser = await UserRepository.findById(user._id);
    return { statusCode: 200, message: 'Logged in successfully', user: safeUser, accessToken, refreshToken };
  }

  async logoutAll({ userId, accessToken }) {
    if (!userId) throw new AppError('Unauthorized', 401, ErrorCodes.UNAUTHORIZED);

    await RefreshTokenRepository.updateMany(
      { userId },
      { $set: { revoked: true, revokedAt: new Date() } },
    );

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
    return { statusCode: 200, message: 'Logged out from all devices' };
  }

  async logout({ userId: _userId, accessToken, refreshToken }) {
    if (refreshToken) {
      await RefreshTokenRepository.updateOne(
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
    return { statusCode: 200, message: 'Logged out successfully' };
  }

  async refresh({ oldToken, userAgent }) {
    if (!oldToken) throw new AppError('Missing refresh token', 401, ErrorCodes.UNAUTHORIZED);

    const tokenDoc = await RefreshTokenRepository.findOne({ token: oldToken });
    if (!tokenDoc) throw new AppError('Invalid refresh token', 401, ErrorCodes.UNAUTHORIZED);

    if (tokenDoc.revoked || tokenDoc.revokedAt || tokenDoc.expiresAt < new Date()) {
      if (tokenDoc.family && tokenDoc.userId) {
        // A4 — Family invalidation: revoca TUTTI i token della stessa famiglia
        const revokedCount = await RefreshTokenRepository.updateMany(
          { family: tokenDoc.family, userId: tokenDoc.userId, revoked: false },
          { $set: { revoked: true, revokedAt: new Date() } },
        );
        // Audit log del reuse event
        logger.warn(
          `[SECURITY] REFRESH_TOKEN_REUSE detected — userId=${tokenDoc.userId} family=${tokenDoc.family} revokedTokens=${revokedCount?.modifiedCount ?? 'n/a'}`,
        );
      }
      return {
        statusCode: 401,
        clearCookies: true,
        body: {
          success: false,
          message: 'Sessione non valida. Effettua nuovamente il login.',
          code: ErrorCodes.UNAUTHORIZED,
        },
      };
    }

    tokenDoc.revoked = true;
    tokenDoc.revokedAt = new Date();
    await tokenDoc.save();

    const newRefresh = crypto.randomBytes(64).toString('hex');
    await RefreshTokenRepository.create({
      token: newRefresh,
      family: tokenDoc.family,
      userId: tokenDoc.userId,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      deviceInfo: userAgent || '',
    });

    const newAccess = genToken(tokenDoc.userId);
    return {
      statusCode: 200,
      message: 'Tokens refreshed',
      accessToken: newAccess,
      refreshToken: newRefresh,
    };
  }

  async getMe({ userId }) {
    const user = await UserRepository.findById(userId);
    if (!user) throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);
    return { statusCode: 200, user };
  }

  async forgotPassword({ email }) {
    if (!email) throw new AppError('Email is required', 400, ErrorCodes.VALIDATION_ERROR, 'email');

    const user = await UserRepository.findOneWithSelect(
      { emailHash: hashSha256Lowercase(email) },
      SELECT_RESET_OTP,
    );
    if (!user)
      return {
        statusCode: 200,
        message: 'If an account with that email exists, a reset link has been sent.',
      };

    const resetToken = crypto.randomBytes(32).toString('hex');
    user.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    user.resetPasswordExpires = Date.now() + 60 * 60 * 1000;
    await UserRepository.save(user, { validateBeforeSave: false });

    const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`;
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: process.env.SMTP_PORT,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
    const message = {
      from: `"VYBE Support" <${process.env.SMTP_USER}>`,
      to: user.email,
      subject: 'Password Reset Request',
      text: `You requested a password reset. Please go to this link to reset your password: \n\n ${resetUrl} \n\n If you did not request this, please ignore this email.`,
      html: `<div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>Reset Your Password</h2>
        <p>You requested a password reset for your VYBE account.</p>
        <p>Please click the button below to reset your password. This link is valid for 1 hour.</p>
        <a href="${resetUrl}" style="display: inline-block; padding: 12px 24px; background-color: #6366f1; color: white; text-decoration: none; border-radius: 6px; font-weight: bold;">Reset Password</a>
        <p style="margin-top: 24px; font-size: 12px; color: #6b7280;">If you did not request this, please ignore this email.</p>
      </div>`,
    };
    try {
      await transporter.sendMail(message);
      return {
        statusCode: 200,
        message: 'If an account with that email exists, a reset link has been sent.',
      };
    } catch (emailError) {
      user.resetPasswordToken = undefined;
      user.resetPasswordExpires = undefined;
      await UserRepository.save(user, { validateBeforeSave: false });
      logger.error('Email send failed:', emailError);
      throw new AppError('Email could not be sent', 500, ErrorCodes.INTERNAL_ERROR);
    }
  }

  async requestReset({ email }) {
    const emailValidation = validateEmail(email);
    if (!emailValidation.valid)
      throw new AppError(emailValidation.error, 400, ErrorCodes.VALIDATION_ERROR, 'email');

    const user = await UserRepository.findOneWithSelect(
      { emailHash: hashSha256Lowercase(email) },
      SELECT_RESET_OTP,
    );
    if (!user)
      return {
        statusCode: 200,
        message: 'If an account with that email exists, a reset code has been sent.',
      };

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const hashedOtp = await bcrypt.hash(otp, 10);
    user.resetOtp = hashedOtp;
    user.resetOtpExpires = Date.now() + 15 * 60 * 1000;
    await UserRepository.save(user);

    const result = {
      statusCode: 200,
      message: 'If an account with that email exists, a reset code has been sent.',
    };
    if (process.env.NODE_ENV !== 'production') result.debugOtp = otp;
    return result;
  }

  async confirmReset({ email, otp, newPassword }) {
    if (!email || !otp || !newPassword)
      throw new AppError('All fields are required', 400, ErrorCodes.VALIDATION_ERROR);

    const user = await UserRepository.findOneWithSelect(
      { emailHash: hashSha256Lowercase(email) },
      `${SELECT_RESET_OTP} +password`,
    );
    if (!user) throw new AppError('User not found', 404, ErrorCodes.USER_NOT_FOUND);
    if (!user.resetOtpExpires || user.resetOtpExpires < Date.now())
      throw new AppError('Reset code expired', 400, 'EXPIRED_OTP');

    const isMatch = await bcrypt.compare(otp, user.resetOtp);
    if (!isMatch) throw new AppError('Invalid reset code', 400, 'INVALID_OTP');

    const passwordValidation = validatePassword(newPassword);
    if (!passwordValidation.valid)
      throw new AppError(passwordValidation.error, 400, ErrorCodes.VALIDATION_ERROR, 'password');

    const hashedPassword = await bcrypt.hash(newPassword, 12);
    user.password = hashedPassword;
    user.resetOtp = undefined;
    user.resetOtpExpires = undefined;
    await UserRepository.save(user);
    return { statusCode: 200, message: 'Password reset successfully' };
  }

  async verifyEmail({ email, otp }) {
    if (!email || !otp)
      throw new AppError('Email and OTP are required', 400, ErrorCodes.VALIDATION_ERROR);

    const user = await UserRepository.findOneWithSelect(
      { emailHash: hashSha256Lowercase(email) },
      SELECT_VERIFY_EMAIL,
    );
    if (!user) throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);
    if (user.isVerified) return { statusCode: 200, message: 'Email already verified' };
    if (!user.verifyOtpExpires || user.verifyOtpExpires < Date.now())
      throw new AppError('Verification code expired', 400, 'EXPIRED_OTP');

    const isMatch = await bcrypt.compare(otp, user.verifyOtp);
    if (!isMatch) throw new AppError('Invalid verification code', 400, 'INVALID_OTP');

    user.isVerified = true;
    user.verifyOtp = null;
    user.verifyOtpExpires = null;
    await UserRepository.save(user);
    return { statusCode: 200, message: 'Email verified successfully' };
  }
}

const authService = new AuthService();

export const signUpService = (args) => authService.signup(args);
export const signInService = (args) => authService.signin(args);
export const logoutAllService = (args) => authService.logoutAll(args);
export const logoutService = (args) => authService.logout(args);
export const refreshService = (args) => authService.refresh(args);
export const getMeService = (args) => authService.getMe(args);
export const forgotPasswordService = (args) => authService.forgotPassword(args);
export const requestResetService = (args) => authService.requestReset(args);
export const confirmResetService = (args) => authService.confirmReset(args);
export const verifyEmailService = (args) => authService.verifyEmail(args);

export default authService;
