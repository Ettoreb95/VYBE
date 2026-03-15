/**
 * session.service.js
 * Gestisce: signup, signin, logout, logoutAll, refresh, getMe
 * ≤ 200 righe per policy architetturale Sprint 26
 */
import bcrypt from 'bcrypt';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { genToken } from '../../config/token.js';
import redisClient from '../../config/redis.js';
import AppError from '../../utils/AppError.js';
import { ErrorCodes } from '../../utils/errorCodes.js';
import logger from '../../utils/logger.js';
import {
  validateSignupInput,
  validateEmail,
  validatePassword,
  validatePersonalData,
} from '../../utils/validators.js';
import { hashSha256Lowercase } from '../../utils/crypto.js';
import UserRepository from '../../repositories/user.repository.js';
import RefreshTokenRepository from '../../repositories/refreshToken.repository.js';
import { syncUserCreateOrUpdate } from '../../utils/searchSync.js';
import speakeasy from 'speakeasy';

export class SessionService {
  async signup({ username, email, password, name, surname, age, country, sex, bio, profession, userAgent }) {
    const accountValidation = validateSignupInput({ username, email, password });
    if (!accountValidation.valid) {
      let msg = accountValidation.error;
      const code = accountValidation.code || ErrorCodes.VALIDATION_ERROR;
      if (accountValidation.field === 'username') msg = 'Nome utente non valido (3-30 caratteri alfanumerici).';
      if (accountValidation.field === 'email') msg = 'Formato email non valido.';
      if (accountValidation.field === 'password') msg = 'La password deve essere di almeno 8 caratteri, contenere un numero e una maiuscola.';
      throw new AppError(msg, 400, code, accountValidation.field);
    }

    const personalValidation = validatePersonalData({ name, surname, age, country, sex });
    if (!personalValidation.valid) {
      const field = Object.keys(personalValidation.errors)[0];
      throw new AppError(personalValidation.errors[field], 400, ErrorCodes.VALIDATION_ERROR, field);
    }

    const existing = await UserRepository.findByEmailHash(hashSha256Lowercase(email));
    if (existing) {
      if (existing.email === email) throw new AppError('Email già registrata. Prova ad accedere.', 400, ErrorCodes.VALIDATION_ERROR, 'email');
      if (existing.username === username) throw new AppError('Nome utente già in uso. Scegli un altro.', 400, ErrorCodes.VALIDATION_ERROR, 'username');
      throw new AppError('Utente già registrato.', 400, ErrorCodes.USER_EXISTS);
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const newUser = await UserRepository.create({ username, email, password: hashedPassword, name, surname, age, country, sex, bio: bio || '', profession: profession || '' });

    const verifyOtp = Math.floor(100000 + Math.random() * 900000).toString();
    newUser.verifyOtp = await bcrypt.hash(verifyOtp, 10);
    newUser.verifyOtpExpires = Date.now() + 24 * 60 * 60 * 1000;
    await UserRepository.save(newUser);
    try { await syncUserCreateOrUpdate(newUser); } catch {}

    if (process.env.NODE_ENV !== 'production') logger.info(`[DEV] Email verify OTP for ${newUser.email}: ${verifyOtp}`);

    let accessToken;
    try { accessToken = genToken(newUser._id); } catch (e) {
      logger.error('Token generation failed:', { error: e.message });
      throw new AppError('Errore del server. Riprova tra qualche istante.', 500, ErrorCodes.INTERNAL_ERROR);
    }

    const refreshToken = crypto.randomBytes(64).toString('hex');
    const familyId = crypto.randomUUID?.() || crypto.randomBytes(16).toString('hex');
    await RefreshTokenRepository.create({ token: refreshToken, family: familyId, userId: newUser._id, expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), deviceInfo: userAgent || '' });

    return { statusCode: 201, message: 'User registered successfully', user: newUser, accessToken, refreshToken };
  }

  async signin({ email, password, ip, userAgent, otp }) {
    const emailV = validateEmail(email);
    if (!emailV.valid) throw new AppError(emailV.error, 400, ErrorCodes.VALIDATION_ERROR, 'email');
    const passV = validatePassword(password);
    if (!passV.valid) throw new AppError(passV.error, 400, ErrorCodes.VALIDATION_ERROR, 'password');

    const user = await UserRepository.findByEmailHash(hashSha256Lowercase(email));
    if (!user) throw new AppError('Credenziali non valide', 400, ErrorCodes.INVALID_CREDENTIALS);

    if (user.isBanned) return { statusCode: 403, body: { success: false, message: 'Account bannato', code: ErrorCodes.ACCOUNT_BANNED } };

    if (user.loginLockedUntil && user.loginLockedUntil.getTime() > Date.now()) {
      return { statusCode: 429, body: { success: false, message: 'Credenziali non valide', code: ErrorCodes.ACCOUNT_LOCKED, retryAfter: Math.ceil((user.loginLockedUntil.getTime() - Date.now()) / 1000) } };
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      await UserRepository.incrementLoginAttempts(user._id, { threshold: 5, lockDurationMs: 15 * 60 * 1000 });
      return { statusCode: 400, body: { success: false, message: 'Credenziali non valide', code: ErrorCodes.INVALID_CREDENTIALS } };
    }

    // 2FA check
    if (user.twoFactorEnabled) {
      if (!otp || typeof otp !== 'string') return { statusCode: 401, body: { success: false, message: '2FA OTP richiesta', code: ErrorCodes.OTP_REQUIRED } };
      const validOtp = speakeasy.totp.verify({ secret: user.twoFactorSecret, encoding: 'base32', token: otp, window: 1 });
      if (!validOtp) return { statusCode: 401, body: { success: false, message: 'OTP non valida o scaduta', code: ErrorCodes.INVALID_OTP } };
    }

    // Silent rehash se cost < 12
    try {
      const parts = String(user.password).split('$');
      const cost = parts.length > 2 ? parseInt(parts[2], 10) : NaN;
      if (!isNaN(cost) && cost < 12) await UserRepository.updateOne({ _id: user._id }, { $set: { password: await bcrypt.hash(password, 12) } });
    } catch {}

    let accessToken;
    try { accessToken = genToken(user._id); } catch (e) {
      logger.error('Token generation failed:', { error: e.message });
      throw new AppError('Error generating authentication token', 500, ErrorCodes.INTERNAL_ERROR);
    }

    const refreshToken = crypto.randomBytes(64).toString('hex');
    const familyId = crypto.randomUUID?.() || crypto.randomBytes(16).toString('hex');
    await RefreshTokenRepository.create({ token: refreshToken, family: familyId, userId: user._id, expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), deviceInfo: userAgent || '' });

    // Login streak
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const lastLogin = user.lastLoginDate ? new Date(user.lastLoginDate) : null;
    if (lastLogin) lastLogin.setHours(0, 0, 0, 0);
    const isNewDay = !lastLogin || lastLogin.getTime() < today.getTime();
    const isConsecutive = lastLogin && today.getTime() - lastLogin.getTime() === 86400000;
    let loginStreak = user.loginStreak || 0;
    if (isNewDay) loginStreak = isConsecutive ? loginStreak + 1 : 1;

    await UserRepository.updateOne({ _id: user._id }, { $set: { loginAttempts: 0, loginLockedUntil: null, lastLoginAt: new Date(), lastLoginIP: ip || '', lastLoginDate: isNewDay ? new Date() : user.lastLoginDate || new Date(), loginStreak } });

    return { statusCode: 200, message: 'Logged in successfully', user, accessToken, refreshToken };
  }

  async logout({ userId: _userId, accessToken, refreshToken }) {
    if (refreshToken) await RefreshTokenRepository.updateOne({ token: refreshToken }, { $set: { revoked: true, revokedAt: new Date() } });
    if (accessToken) {
      let ttl = 15 * 60;
      try { const d = jwt.decode(accessToken); if (d?.exp) { const rem = d.exp - Math.floor(Date.now() / 1000); if (rem > 0) ttl = rem; } } catch {}
      try { await redisClient.setEx(`blacklist:${accessToken}`, ttl, '1'); } catch {}
    }
    return { statusCode: 200, message: 'Logged out successfully' };
  }

  async logoutAll({ userId, accessToken }) {
    if (!userId) throw new AppError('Unauthorized', 401, ErrorCodes.UNAUTHORIZED);
    await RefreshTokenRepository.updateMany({ userId }, { $set: { revoked: true, revokedAt: new Date() } });
    if (accessToken) {
      let ttl = 15 * 60;
      try { const d = jwt.decode(accessToken); if (d?.exp) { const rem = d.exp - Math.floor(Date.now() / 1000); if (rem > 0) ttl = rem; } } catch {}
      try { await redisClient.setEx(`blacklist:${accessToken}`, ttl, '1'); } catch {}
    }
    return { statusCode: 200, message: 'Logged out from all devices' };
  }

  async refresh({ oldToken, userAgent }) {
    if (!oldToken) throw new AppError('Missing refresh token', 401, ErrorCodes.UNAUTHORIZED);
    const tokenDoc = await RefreshTokenRepository.findOne({ token: oldToken });
    if (!tokenDoc) throw new AppError('Invalid refresh token', 401, ErrorCodes.UNAUTHORIZED);

    if (tokenDoc.revoked || tokenDoc.revokedAt || tokenDoc.expiresAt < new Date()) {
      // Token reuse detection — revoca intera famiglia
      if (tokenDoc.family && tokenDoc.userId) {
        await RefreshTokenRepository.updateMany({ family: tokenDoc.family, userId: tokenDoc.userId, revoked: false }, { $set: { revoked: true, revokedAt: new Date() } });
        logger.warn('[Security] Refresh token reuse detected — family revoked', { family: tokenDoc.family, userId: tokenDoc.userId });
      }
      return { statusCode: 401, clearCookies: true, body: { success: false, message: 'Refresh token reuse detected', code: ErrorCodes.TOKEN_FAMILY_REVOKED } };
    }

    tokenDoc.revoked = true;
    tokenDoc.revokedAt = new Date();
    await tokenDoc.save();

    const newRefresh = crypto.randomBytes(64).toString('hex');
    await RefreshTokenRepository.create({ token: newRefresh, family: tokenDoc.family, userId: tokenDoc.userId, expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), deviceInfo: userAgent || '' });
    const newAccess = genToken(tokenDoc.userId);
    return { statusCode: 200, message: 'Tokens refreshed', accessToken: newAccess, refreshToken: newRefresh };
  }

  async getMe({ userId }) {
    const user = await UserRepository.findById(userId);
    if (!user) throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);
    return { statusCode: 200, user };
  }
}

export default new SessionService();
