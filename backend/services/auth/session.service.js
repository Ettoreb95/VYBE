import bcrypt from 'bcrypt';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { genToken } from '../../config/token.js';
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
import { decryptField } from '../../utils/fieldEncryption.js';
import UserRepository from '../../repositories/user.repository.js';
import RefreshTokenRepository from '../../repositories/refreshToken.repository.js';
import RefreshToken from '../../models/RefreshToken.js';
import { saveAuditLog } from '../../models/auditLog.model.js';
import { revokeToken } from '../tokenBlacklist.js';
import { sendVerificationEmail } from './email.service.js';
import { sendEmailConfirmationForUser } from './emailConfirmation.service.js';
import { sendOtp } from './email.service.js';
import { generateEmailOtp2fa } from './otp2fa.service.js';

const SELECT_LOGIN =
  '+password +loginAttempts +loginLockedUntil +twoFactorEnabled +twoFactorSecret +isBanned +isVerified +lastLoginDate +loginStreak';
const SELECT_EXISTS_ONLY = 'username email emailHash';

/**
 * Decide se il login deve essere bloccato per email non verificata.
 * - REQUIRE_EMAIL_VERIFICATION=true  -> blocco in tutti gli ambienti
 * - REQUIRE_EMAIL_VERIFICATION=false -> nessun blocco (sconsigliato in produzione)
 * - non impostata                    -> blocco solo in produzione (comportamento storico)
 */
const requireEmailVerification = () => {
  const raw = String(process.env.REQUIRE_EMAIL_VERIFICATION || '')
    .trim()
    .toLowerCase();
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  return process.env.NODE_ENV === 'production';
};

async function issueTokens(userId, userAgent) {
  const accessToken = genToken(userId);
  const refreshToken = crypto.randomBytes(64).toString('hex');
  const familyId = crypto.randomUUID?.() || crypto.randomBytes(16).toString('hex');
  // Hashing strategy: memorizziamo SOLAMENTE il token di refresh in forma hashed (SHA-256).
  // Il client riceve il token raw e lo invia nelle richieste; lato server, eseguiamo sempre l'hash
  // prima di effettuare lookup/salvataggio, evitando dual-write e riducendo i rischi di leakage.
  const hashed = crypto.createHash('sha256').update(refreshToken).digest('hex');
  await RefreshToken.create({
    token: hashed,
    family: familyId,
    userId,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    deviceInfo: userAgent || '',
    tokenRaw: process.env.NODE_ENV === 'test' ? refreshToken : null,
  });
  return { accessToken, refreshToken };
}

async function rollbackSignup(userId) {
  if (!userId) return;
  try {
    await UserRepository.deleteOne({ _id: userId });
  } catch (err) {
    logger.error('[AUTH] rollback signup failed:', err?.message || String(err));
  }
}

export async function finalizeTwoFactorLogin({ userId, userAgent, ip }) {
  if (!userId) throw new AppError('UserId mancante', 400, ErrorCodes.VALIDATION_ERROR);

  const user = await UserRepository.findById(userId);
  if (!user) throw new AppError('Utente non trovato', 404, ErrorCodes.NOT_FOUND);

  const { accessToken, refreshToken } = await issueTokens(userId, userAgent);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const lastLogin = user.lastLoginDate ? new Date(user.lastLoginDate) : null;
  if (lastLogin) lastLogin.setHours(0, 0, 0, 0);
  const isNewDay = !lastLogin || lastLogin.getTime() < today.getTime();
  const isConsecutive = lastLogin && today.getTime() - lastLogin.getTime() === 86400000;
  const loginStreak = isNewDay
    ? isConsecutive
      ? (user.loginStreak || 0) + 1
      : 1
    : user.loginStreak || 0;

  await UserRepository.updateOne(
    { _id: userId },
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

  const safeUser = await UserRepository.findById(userId);
  return { statusCode: 200, accessToken, refreshToken, user: safeUser };
}

async function revokeAccessToken({ accessToken, tokenJti, tokenExp }) {
  let jti = tokenJti ? String(tokenJti) : '';
  let exp = Number(tokenExp || 0);

  try {
    if ((!jti || !exp) && accessToken) {
      const decoded = jwt.decode(accessToken);
      if (decoded?.jti) jti = String(decoded.jti);
      if (decoded?.exp) exp = Number(decoded.exp);
    }
  } catch {}

  if (!jti || !exp) return;
  await revokeToken(jti, exp);
}

export async function signup({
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
    throw new AppError(
      personalDataValidation.errors[firstErrorField],
      400,
      ErrorCodes.VALIDATION_ERROR,
      firstErrorField,
    );
  }

  const existingUser = await UserRepository.findOneWithSelect(
    { $or: [{ emailHash: hashSha256Lowercase(email) }, { username }] },
    SELECT_EXISTS_ONLY,
  );
  if (existingUser) {
    if (existingUser.email === email)
      throw new AppError(
        'Email già registrata. Prova ad accedere.',
        400,
        ErrorCodes.VALIDATION_ERROR,
        'email',
      );
    if (existingUser.username === username)
      throw new AppError(
        'Nome utente già in uso. Scegli un altro.',
        400,
        ErrorCodes.VALIDATION_ERROR,
        'username',
      );
    throw new AppError('Utente già registrato.', 400, ErrorCodes.USER_EXISTS);
  }

  const newUser = await UserRepository.create({
    username,
    email,
    password: await bcrypt.hash(password, 12),
    name,
    surname,
    age,
    country,
    sex,
    bio: bio || '',
    profession: profession || '',
  });

  const verifyOtp = Math.floor(100000 + Math.random() * 900000).toString();
  newUser.verifyOtp = await bcrypt.hash(verifyOtp, 10);
  newUser.verifyOtpExpires = Date.now() + 24 * 60 * 60 * 1000;
  await UserRepository.save(newUser);

  try {
    const { syncUserCreateOrUpdate } = await import('../../utils/searchSync.js');
    await syncUserCreateOrUpdate(newUser);
  } catch {}
  try {
    await sendEmailConfirmationForUser(newUser);
  } catch (err) {
    if (process.env.NODE_ENV === 'production') {
      await rollbackSignup(newUser._id);
      throw err;
    }
    logger.warn(
      '[AUTH] confirmation email failed outside production:',
      err?.message || String(err),
    );
  }
  if (process.env.NODE_ENV !== 'production')
    logger.info(`[DEV] Email verify OTP for ${newUser.email}: ${verifyOtp}`);

  const { accessToken, refreshToken } = await issueTokens(newUser._id, userAgent);
  return {
    statusCode: 201,
    message: 'User registered successfully',
    user: newUser,
    accessToken,
    refreshToken,
  };
}

export async function signin({ email, password, ip, userAgent, correlationId, otp }) {
  const emailV = validateEmail(email);
  if (!emailV.valid) throw new AppError(emailV.error, 400, ErrorCodes.VALIDATION_ERROR, 'email');

  const passV = validatePassword(password);
  if (!passV.valid) throw new AppError(passV.error, 400, ErrorCodes.VALIDATION_ERROR, 'password');

  const emailHash = hashSha256Lowercase(email);
  const auditReq = { ip: ip || '', headers: { 'user-agent': userAgent || '' } };
  const baseMeta = { emailHash, correlationId: correlationId || null };
  await saveAuditLog({
    action: 'LOGIN_ATTEMPT',
    req: auditReq,
    userId: 'anonymous',
    success: true,
    meta: baseMeta,
  });

  const user = await UserRepository.findOneWithSelect({ emailHash }, SELECT_LOGIN);
  if (!user) {
    await saveAuditLog({
      action: 'LOGIN_FAILED',
      req: auditReq,
      userId: 'anonymous',
      success: false,
      resource: 'user_not_found',
      meta: baseMeta,
    });
    throw new AppError('Credenziali non valide', 400, ErrorCodes.INVALID_CREDENTIALS);
  }

  if (user.isBanned) {
    logger.warn(`[AUTH] Login tentato da account bannato: userId=${user._id}`);
    await saveAuditLog({
      action: 'LOGIN_BLOCKED',
      req: auditReq,
      userId: String(user._id),
      success: false,
      resource: 'banned',
      meta: baseMeta,
    });
    return {
      statusCode: 403,
      body: {
        success: false,
        message: 'Account bannato. Contatta il supporto.',
        code: ErrorCodes.ACCOUNT_BANNED,
      },
    };
  }

  if (!user.isVerified && requireEmailVerification()) {
    logger.warn(`[AUTH] Login tentato da account non verificato: userId=${user._id}`);
    await saveAuditLog({
      action: 'LOGIN_BLOCKED',
      req: auditReq,
      userId: String(user._id),
      success: false,
      resource: 'email_not_verified',
      meta: baseMeta,
    });
    return {
      statusCode: 403,
      body: {
        success: false,
        message:
          'Devi verificare la tua email prima di accedere. Controlla la tua casella di posta.',
        code: 'EMAIL_NOT_VERIFIED',
      },
    };
  }

  if (user.loginLockedUntil && user.loginLockedUntil.getTime() > Date.now()) {
    const retryAfter = Math.ceil((user.loginLockedUntil.getTime() - Date.now()) / 1000);
    await saveAuditLog({
      action: 'LOGIN_BLOCKED',
      req: auditReq,
      userId: String(user._id),
      success: false,
      resource: 'account_locked',
      meta: { ...baseMeta, retryAfter },
    });
    return {
      statusCode: 429,
      retryAfter,
      body: {
        success: false,
        message: 'Account temporaneamente bloccato.',
        code: ErrorCodes.ACCOUNT_LOCKED,
        retryAfter,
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
      logger.warn(`[AUTH] Account bloccato dopo 3 tentativi: userId=${user._id}`);
    }
    await UserRepository.save(user, { validateBeforeSave: false });
    await saveAuditLog({
      action: 'LOGIN_FAILED',
      req: auditReq,
      userId: String(user._id),
      success: false,
      resource: 'invalid_password',
      meta: {
        ...baseMeta,
        next: user.loginLockedUntil ? 'locked' : 'retry',
        lockedUntil: user.loginLockedUntil || null,
      },
    });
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
    const method = user.twoFactorMethod || 'app';
    if (method === 'email') {
      const secret = process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET;
      if (!secret) {
        return {
          statusCode: 500,
          body: {
            success: false,
            message: 'Server misconfiguration',
            code: ErrorCodes.INTERNAL_ERROR,
          },
        };
      }
      const { otpCode } = await generateEmailOtp2fa({ userId: String(user._id), ip, userAgent });
      await sendOtp(user.email, user.username || user.email || 'utente', otpCode);
      const tempToken = jwt.sign({ userId: String(user._id), type: '2fa-email-pending' }, secret, {
        expiresIn: '10m',
      });
      const maskedEmail = String(user.email || '').replace(
        /^(.).+(@.+)$/,
        (_m, a, b) => `${a}***${b}`,
      );
      await saveAuditLog({
        action: 'LOGIN_2FA_REQUIRED',
        req: auditReq,
        userId: String(user._id),
        success: false,
        resource: '2fa_email',
        meta: baseMeta,
      });
      return {
        statusCode: 200,
        body: {
          success: true,
          requires2fa: true,
          twoFactorMethod: 'email',
          maskedEmail,
          tempToken,
          message: '2FA email richiesta',
          code: ErrorCodes.OTP_REQUIRED,
        },
      };
    }
    if (!otp || typeof otp !== 'string') {
      const secret = process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET;
      if (!secret) {
        return {
          statusCode: 500,
          body: {
            success: false,
            message: 'Server misconfiguration',
            code: ErrorCodes.INTERNAL_ERROR,
          },
        };
      }
      const tempToken = jwt.sign({ userId: String(user._id), type: '2fa-pending' }, secret, {
        expiresIn: '5m',
      });
      await saveAuditLog({
        action: 'LOGIN_2FA_REQUIRED',
        req: auditReq,
        userId: String(user._id),
        success: false,
        resource: '2fa_app',
        meta: baseMeta,
      });
      return {
        statusCode: 200,
        body: {
          success: true,
          requiresOtp: true,
          tempToken,
          message: '2FA OTP richiesta',
          code: ErrorCodes.OTP_REQUIRED,
        },
      };
    }

    let secret = user.twoFactorSecret;
    if (secret?.includes(':')) {
      try {
        secret = decryptField(secret);
      } catch {
        return {
          statusCode: 500,
          body: { success: false, message: 'Errore interno 2FA', code: ErrorCodes.INTERNAL_ERROR },
        };
      }
    }

    let validOtp = false;
    try {
      const { TOTP, Secret } = await import('otpauth');
      validOtp =
        new TOTP({
          secret: Secret.fromBase32(secret),
          algorithm: 'SHA1',
          digits: 6,
          period: 30,
        }).validate({ token: otp, window: 1 }) !== null;
    } catch {
      logger.warn('otpauth non disponibile');
    }

    if (!validOtp)
      await saveAuditLog({
        action: 'LOGIN_FAILED',
        req: auditReq,
        userId: String(user._id),
        success: false,
        resource: 'invalid_otp',
        meta: baseMeta,
      });
    if (!validOtp)
      return {
        statusCode: 401,
        body: { success: false, message: 'OTP non valida o scaduta', code: ErrorCodes.INVALID_OTP },
      };
  }

  try {
    const cost = parseInt(String(user.password).split('$')[2], 10);
    if (!isNaN(cost) && cost < 12)
      await UserRepository.updateOne(
        { _id: user._id },
        { $set: { password: await bcrypt.hash(password, 12) } },
      );
  } catch {}

  const { accessToken, refreshToken } = await issueTokens(user._id, userAgent);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const lastLogin = user.lastLoginDate ? new Date(user.lastLoginDate) : null;
  if (lastLogin) lastLogin.setHours(0, 0, 0, 0);
  const isNewDay = !lastLogin || lastLogin.getTime() < today.getTime();
  const isConsecutive = lastLogin && today.getTime() - lastLogin.getTime() === 86400000;
  const loginStreak = isNewDay
    ? isConsecutive
      ? (user.loginStreak || 0) + 1
      : 1
    : user.loginStreak || 0;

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

  const safeUser = await UserRepository.findById(user._id);
  return {
    statusCode: 200,
    message: 'Logged in successfully',
    user: safeUser,
    accessToken,
    refreshToken,
  };
}

export async function logout({ accessToken, refreshToken, tokenJti, tokenExp }) {
  if (refreshToken)
    try {
      const hashed = crypto.createHash('sha256').update(refreshToken).digest('hex');
      // Revoca tramite lookup hashed; fallback al raw per record legacy
      const res = await RefreshTokenRepository.updateOne(
        { token: hashed },
        { $set: { revoked: true, revokedAt: new Date() } },
      );
      if (!res?.modifiedCount) {
        await RefreshTokenRepository.updateOne(
          { token: refreshToken },
          { $set: { revoked: true, revokedAt: new Date() } },
        );
      }
    } catch {}
  await revokeAccessToken({ accessToken, tokenJti, tokenExp });
  return { statusCode: 200, message: 'Logged out successfully' };
}

export async function logoutAll({ userId, accessToken, tokenJti, tokenExp }) {
  if (!userId) throw new AppError('Unauthorized', 401, ErrorCodes.UNAUTHORIZED);
  await RefreshTokenRepository.updateMany(
    { userId },
    { $set: { revoked: true, revokedAt: new Date() } },
  );
  await revokeAccessToken({ accessToken, tokenJti, tokenExp });
  return { statusCode: 200, message: 'Logged out from all devices' };
}

export async function refresh({ oldToken, userAgent }) {
  if (!oldToken) throw new AppError('Missing refresh token', 401, ErrorCodes.UNAUTHORIZED);

  // Cerchiamo il token memorizzato in forma hashed (SHA-256). Manteniamo un fallback al raw
  // per retrocompatibilità con eventuali record esistenti precedenti alla migrazione.
  const hashedLookup = crypto.createHash('sha256').update(oldToken).digest('hex');
  let tokenDoc = await RefreshTokenRepository.findOne({ token: hashedLookup });
  if (!tokenDoc) tokenDoc = await RefreshTokenRepository.findOne({ token: oldToken });
  if (!tokenDoc) throw new AppError('Invalid refresh token', 401, ErrorCodes.UNAUTHORIZED);

  if (tokenDoc.revoked || tokenDoc.revokedAt || tokenDoc.expiresAt < new Date()) {
    if (tokenDoc.family && tokenDoc.userId) {
      const result = await RefreshTokenRepository.updateMany(
        { family: tokenDoc.family, userId: tokenDoc.userId, revoked: false },
        { $set: { revoked: true, revokedAt: new Date() } },
      );
      logger.warn(
        `[SECURITY] REFRESH_TOKEN_REUSE detected — userId=${tokenDoc.userId} family=${tokenDoc.family} revokedTokens=${result?.modifiedCount ?? 'n/a'}`,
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
  // Rotazione: salviamo SOLO l'hash del nuovo refresh token.
  const newHashed = crypto.createHash('sha256').update(newRefresh).digest('hex');
  await RefreshToken.create({
    token: newHashed,
    family: tokenDoc.family,
    userId: tokenDoc.userId,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    deviceInfo: userAgent || '',
    tokenRaw: process.env.NODE_ENV === 'test' ? newRefresh : null,
  });

  return {
    statusCode: 200,
    message: 'Tokens refreshed',
    accessToken: genToken(tokenDoc.userId),
    refreshToken: newRefresh,
  };
}

export async function getMe({ userId }) {
  const user = await UserRepository.findById(userId);
  if (!user) throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);
  const userObj = typeof user.toObject === 'function' ? user.toObject() : user;
  if (!userObj.privacySettings) userObj.privacySettings = {};
  return { statusCode: 200, user: userObj };
}

export const generateTokenPair = async (userId, existingFamily = null, storeHashed = true) => {
  const family = existingFamily || crypto.randomUUID?.() || crypto.randomBytes(16).toString('hex');
  const accessToken = genToken(String(userId));
  const refreshTokenRaw = crypto.randomBytes(40).toString('hex');
  const refreshTokenHashed = crypto.createHash('sha256').update(refreshTokenRaw).digest('hex');
  const refreshTtlSec = Number(process.env.REFRESH_TOKEN_EXPIRY || 7 * 24 * 60 * 60);
  await RefreshToken.create({
    token: storeHashed ? refreshTokenHashed : refreshTokenRaw,
    userId,
    family,
    expiresAt: new Date(Date.now() + refreshTtlSec * 1000),
  });
  return { accessToken, refreshToken: refreshTokenRaw, family };
};

export const refreshTokens = async (rawToken) => {
  const hashed = crypto.createHash('sha256').update(rawToken).digest('hex');
  let storedToken = await RefreshToken.findOne({ token: hashed });
  if (!storedToken) {
    storedToken = await RefreshToken.findOne({ token: rawToken });
  }
  if (!storedToken) throw new AppError('INVALID_REFRESH_TOKEN', 401, 'INVALID_REFRESH_TOKEN');
  if (storedToken.revokedAt) {
    await RefreshToken.updateMany(
      { userId: storedToken.userId, family: storedToken.family },
      { $set: { revokedAt: new Date() } },
    );
    throw new AppError('TOKEN_REUSE_DETECTED', 401, 'TOKEN_REUSE_DETECTED');
  }
  if (storedToken.expiresAt < new Date()) {
    throw new AppError('REFRESH_TOKEN_EXPIRED', 401, 'REFRESH_TOKEN_EXPIRED');
  }
  storedToken.revokedAt = new Date();
  await storedToken.save();
  const originalWasHashed = storedToken.token === hashed;
  const result = await generateTokenPair(storedToken.userId, storedToken.family, originalWasHashed);
  try {
    const newHashed = crypto.createHash('sha256').update(result.refreshToken).digest('hex');
    await RefreshToken.updateOne(
      { _id: storedToken._id },
      { $set: { replacedByToken: originalWasHashed ? newHashed : result.refreshToken } },
    );
  } catch {}
  return result;
};

export const revokeAllUserTokens = async (userId) => {
  await RefreshToken.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: new Date() } });
};

export async function resendVerification({ email }) {
  const user = await UserRepository.findOneWithSelect(
    { emailHash: hashSha256Lowercase(email) },
    '+verifyOtp +verifyOtpExpires +isVerified +email',
  );
  if (!user) throw new AppError('Utente non trovato.', 404, ErrorCodes.NOT_FOUND);
  if (user.isVerified)
    throw new AppError('Account già verificato.', 400, ErrorCodes.VALIDATION_ERROR);

  // Verifica che sia passato almeno 1 minuto dall'ultimo invio (rate limiting semplice)
  if (user.verifyOtpExpires) {
    const sentAtMs = user.verifyOtpExpires.getTime() - 24 * 60 * 60 * 1000;
    const msSinceLastSend = Date.now() - sentAtMs;
    if (msSinceLastSend < 60 * 1000) {
      const secondsLeft = Math.ceil((60 * 1000 - msSinceLastSend) / 1000);
      throw new AppError(
        `Attendi ${secondsLeft} secondi prima di richiedere un nuovo codice.`,
        429,
        'RATE_LIMIT',
      );
    }
  }

  const verifyOtp = Math.floor(100000 + Math.random() * 900000).toString();
  user.verifyOtp = await bcrypt.hash(verifyOtp, 10);
  user.verifyOtpExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await UserRepository.save(user);

  sendVerificationEmail(email, verifyOtp).catch((e) =>
    logger.warn('[RESEND] sendVerificationEmail failed:', e.message),
  );

  if (process.env.NODE_ENV !== 'production')
    logger.info(`[DEV] Resend verify OTP for ${email}: ${verifyOtp}`);

  return { statusCode: 200, message: 'Codice di verifica reinviato.' };
}
