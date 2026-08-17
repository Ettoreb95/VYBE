import crypto from 'crypto';
import AppError from '../../utils/AppError.js';
import { ErrorCodes } from '../../utils/errorCodes.js';
import logger from '../../utils/logger.js';
import { hashSha256Lowercase } from '../../utils/crypto.js';
import UserRepository from '../../repositories/user.repository.js';
import EmailToken from '../../models/emailToken.model.js';
import { sendConfirmationEmail } from './email.service.js';

function getExpiryHours() {
  const raw = Number(process.env.TOKEN_EXPIRY_HOURS);
  if (Number.isFinite(raw) && raw > 0) return raw;
  return 24;
}

function getResetExpiryMinutes() {
  const raw = Number(process.env.RESET_TOKEN_EXPIRY_MINUTES);
  if (Number.isFinite(raw) && raw > 0) return raw;
  return 30;
}

function buildConfirmationUrl(token) {
  const base = process.env.CONFIRMATION_BASE_URL || process.env.API_BASE_URL || '';
  if (!base) return `/api/v1/auth/confirm?token=${encodeURIComponent(token)}`;
  return `${base.replace(/\/$/, '')}/api/v1/auth/confirm?token=${encodeURIComponent(token)}`;
}

function buildResetUrl(token) {
  const base = process.env.BACKEND_URL || process.env.API_BASE_URL || '';
  if (!base) return `/reset-password?token=${encodeURIComponent(token)}`;
  return `${base.replace(/\/$/, '')}/reset-password?token=${encodeURIComponent(token)}`;
}

async function invalidateConfirmationToken(token, userId) {
  if (!token || !userId) return;
  await EmailToken.updateOne(
    { token, userId, tokenType: 'confirmation', used: false },
    { $set: { used: true, usedAt: new Date() } },
  );
}

function buildEmailDeliveryError(err) {
  logger.error('[EMAIL_CONFIRMATION] delivery failed:', err?.message || String(err));
  return new AppError(
    'Invio email di conferma non riuscito. Riprova tra poco.',
    503,
    'EMAIL_DELIVERY_FAILED',
  );
}

export async function createEmailToken(userId, tokenType, ttlMs) {
  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + ttlMs);
  await EmailToken.create({ userId, token, tokenType, expiresAt });
  return { token, expiresAt };
}

export async function createEmailConfirmationToken(userId) {
  const expiryHours = getExpiryHours();
  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + expiryHours * 60 * 60 * 1000);
  await EmailToken.create({ userId, token, tokenType: 'confirmation', expiresAt });
  return { token, expiresAt };
}

export async function sendEmailConfirmationForUser(user) {
  const { token } = await createEmailConfirmationToken(user._id);
  const confirmationUrl = buildConfirmationUrl(token);
  try {
    await sendConfirmationEmail(
      user.email,
      user.name || user.username || 'utente',
      confirmationUrl,
    );
  } catch (err) {
    await invalidateConfirmationToken(token, user._id);
    throw buildEmailDeliveryError(err);
  }
}

export async function confirmEmailByToken(token) {
  const now = new Date();
  if (!token || typeof token !== 'string') return { status: 'not_found' };

  const doc = await EmailToken.findOne({
    token,
    $or: [{ tokenType: 'confirmation' }, { tokenType: { $exists: false } }],
  });
  if (!doc) return { status: 'not_found' };
  if (doc.used) return { status: 'used' };
  if (doc.expiresAt && doc.expiresAt.getTime() < now.getTime()) return { status: 'expired' };

  doc.used = true;
  doc.usedAt = now;
  await doc.save();

  const user = await UserRepository.findByIdWithSelect(doc.userId, '+isVerified');
  if (!user) return { status: 'not_found' };
  if (user.isVerified) return { status: 'used' };

  user.isVerified = true;
  user.verifyOtp = undefined;
  user.verifyOtpExpires = undefined;
  await UserRepository.save(user, { validateBeforeSave: false });

  return { status: 'ok', userName: user.name || user.username || '' };
}

export async function resendEmailConfirmation({ email }) {
  if (!email || typeof email !== 'string')
    throw new AppError('Email obbligatoria', 400, ErrorCodes.VALIDATION_ERROR, 'email');

  const user = await UserRepository.findOneWithSelect(
    { emailHash: hashSha256Lowercase(email) },
    '+isVerified +email +name +username',
  );

  if (!user) {
    return { statusCode: 200, message: "Se l'email esiste, riceverai un nuovo link di conferma." };
  }
  if (user.isVerified) {
    return { statusCode: 200, message: 'Account già attivo.' };
  }

  const { token } = await createEmailConfirmationToken(user._id);
  const confirmationUrl = buildConfirmationUrl(token);
  try {
    await sendConfirmationEmail(
      user.email,
      user.name || user.username || 'utente',
      confirmationUrl,
    );
  } catch (err) {
    await invalidateConfirmationToken(token, user._id);
    throw buildEmailDeliveryError(err);
  }

  await EmailToken.updateMany(
    {
      userId: user._id,
      used: false,
      token: { $ne: token },
      $or: [{ tokenType: 'confirmation' }, { tokenType: { $exists: false } }],
    },
    { $set: { used: true, usedAt: new Date() } },
  );

  return { statusCode: 200, message: 'Email di conferma reinviata.' };
}

export function getPasswordResetConfig() {
  return { expiryMinutes: getResetExpiryMinutes(), buildResetUrl };
}

export async function cleanupExpiredTokens() {
  const now = new Date();
  const result = await EmailToken.deleteMany({ expiresAt: { $lt: now } });
  return { deletedCount: result?.deletedCount ?? 0 };
}
