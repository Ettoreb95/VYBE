import crypto from 'crypto';
import AppError from '../../utils/AppError.js';
import { ErrorCodes } from '../../utils/errorCodes.js';
import EmailToken from '../../models/emailToken.model.js';
import { cache } from '../../config/redis.js';
import AuditLog, { hashWithSalt, saveAuditLog } from '../../models/auditLog.model.js';

const OTP_EXPIRY_MINUTES = 10;
const OTP_MAX_ATTEMPTS = 5;

function generateSixDigitOtp() {
  const n = crypto.randomInt(0, 1000000);
  return String(n).padStart(6, '0');
}

export async function generateEmailOtp2fa({ userId, ip, userAgent }) {
  if (!userId) throw new AppError('UserId mancante', 400, ErrorCodes.VALIDATION_ERROR);

  const ipHash = hashWithSalt(ip || 'unknown');
  const since = new Date(Date.now() - 60 * 60 * 1000);
  const distinctUsers = await AuditLog.distinct('userId', {
    action: 'OTP_2FA_SENT',
    ipHash,
    createdAt: { $gte: since },
  });
  if (distinctUsers.length > 10) {
    await cache.set(`otp2fa:block:${ipHash}`, { blocked: true }, 60 * 60);
    throw new AppError('Richiesta bloccata. Riprova più tardi.', 429, ErrorCodes.TOO_MANY_REQUESTS);
  }
  const blocked = await cache.get(`otp2fa:block:${ipHash}`);
  if (blocked?.blocked) {
    throw new AppError('Richiesta bloccata. Riprova più tardi.', 429, ErrorCodes.TOO_MANY_REQUESTS);
  }

  await EmailToken.updateMany(
    { userId, tokenType: 'otp_2fa', used: false },
    { $set: { used: true, usedAt: new Date() } },
  );

  const otpCode = generateSixDigitOtp();
  await EmailToken.create({
    userId,
    token: crypto.randomUUID?.() || crypto.randomBytes(16).toString('hex'),
    tokenType: 'otp_2fa',
    otpCode,
    attempts: 0,
    expiresAt: new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000),
    used: false,
  });

  await saveAuditLog({
    action: 'OTP_2FA_SENT',
    req: { ip, headers: { 'user-agent': userAgent || '' } },
    userId: String(userId),
    success: true,
  });

  return { otpCode, expiryMinutes: OTP_EXPIRY_MINUTES };
}

export async function verifyEmailOtp2fa({ userId, otpInput, ip, userAgent }) {
  const now = new Date();
  const doc = await EmailToken.findOne({
    userId,
    tokenType: 'otp_2fa',
    used: false,
    expiresAt: { $gt: now },
    attempts: { $lt: OTP_MAX_ATTEMPTS },
  }).sort({ expiresAt: -1 });

  if (!doc) {
    await saveAuditLog({
      action: 'OTP_2FA_FAILED',
      req: { ip, headers: { 'user-agent': userAgent || '' } },
      userId: String(userId || 'anonymous'),
      resource: 'not_found_or_expired',
      success: false,
    });
    return { valid: false, expired: true };
  }

  if (String(doc.otpCode || '') === String(otpInput || '').trim()) {
    doc.used = true;
    doc.usedAt = now;
    await doc.save();
    await saveAuditLog({
      action: 'OTP_2FA_VERIFIED',
      req: { ip, headers: { 'user-agent': userAgent || '' } },
      userId: String(userId),
      success: true,
    });
    return { valid: true };
  }

  doc.attempts = Number(doc.attempts || 0) + 1;
  const attemptsLeft = Math.max(0, OTP_MAX_ATTEMPTS - doc.attempts);
  if (doc.attempts >= OTP_MAX_ATTEMPTS) {
    doc.used = true;
    doc.usedAt = now;
    await doc.save();
    await saveAuditLog({
      action: 'OTP_2FA_LOCKED',
      req: { ip, headers: { 'user-agent': userAgent || '' } },
      userId: String(userId),
      success: false,
    });
    return { valid: false, locked: true, attemptsLeft: 0 };
  }
  await doc.save();
  await saveAuditLog({
    action: 'OTP_2FA_FAILED',
    req: { ip, headers: { 'user-agent': userAgent || '' } },
    userId: String(userId),
    success: false,
  });
  return { valid: false, attemptsLeft };
}

export async function cleanupExpiredOtp2fa() {
  const now = new Date();
  const res = await EmailToken.deleteMany({ tokenType: 'otp_2fa', expiresAt: { $lt: now } });
  return { deletedCount: res?.deletedCount ?? 0 };
}
