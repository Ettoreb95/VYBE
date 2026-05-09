/**
 * password.service.js — Gestione reset password e verifica email.
 * Responsabilità: forgotPassword, requestReset, confirmReset, verifyEmail.
 * ≤ 120 righe.
 */
import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import AppError from '../../utils/AppError.js';
import { ErrorCodes } from '../../utils/errorCodes.js';
import { validateEmail, validatePassword } from '../../utils/validators.js';
import { hashSha256Lowercase } from '../../utils/crypto.js';
import UserRepository from '../../repositories/user.repository.js';
import logger from '../../utils/logger.js';
import EmailToken from '../../models/emailToken.model.js';
import { createEmailToken, getPasswordResetConfig } from './emailConfirmation.service.js';
import { sendPasswordResetEmail } from './email.service.js';

const SELECT_RESET_OTP = '+resetOtp +resetOtpExpires +resetPasswordToken +resetPasswordExpires';
const SELECT_VERIFY_EMAIL = '+verifyOtp +verifyOtpExpires +isVerified';
const SELECT_PASSWORD = '+password';

/**
 * Invia link di reset password via email.
 */
export async function forgotPassword({ email }) {
  if (!email) throw new AppError('Email is required', 400, ErrorCodes.VALIDATION_ERROR, 'email');

  const user = await UserRepository.findOneWithSelect(
    { emailHash: hashSha256Lowercase(email) },
    `${SELECT_RESET_OTP} +email +name +username +isVerified`,
  );
  // Risposta anonima: non rivela se l'email esiste
  if (!user)
    return {
      statusCode: 200,
      message: 'If an account with that email exists, a reset link has been sent.',
    };

  const { expiryMinutes } = getPasswordResetConfig();
  await EmailToken.updateMany(
    { userId: user._id, tokenType: 'password_reset', used: false },
    { $set: { used: true, usedAt: new Date() } },
  );
  const { token } = await createEmailToken(user._id, 'password_reset', expiryMinutes * 60 * 1000);

  user.resetPasswordToken = crypto.createHash('sha256').update(token).digest('hex');
  user.resetPasswordExpires = new Date(Date.now() + expiryMinutes * 60 * 1000);
  await UserRepository.save(user, { validateBeforeSave: false });

  try {
    await sendPasswordResetEmail(user.email, token);
    if (process.env.NODE_ENV !== 'production') {
      const masked =
        String(user.email || '')
          .trim()
          .replace(/(^.).*(@.*$)/, '$1***$2') || '';
      logger.info('[PASSWORD_RESET] Email inviata', { to: masked });
    }
  } catch (_err) {
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await UserRepository.save(user, { validateBeforeSave: false });
    throw new AppError('Internal Server Error', 500, ErrorCodes.INTERNAL_ERROR);
  }
  return {
    statusCode: 200,
    message: 'If an account with that email exists, a reset link has been sent.',
  };
}

export async function validatePasswordResetToken(token) {
  const now = new Date();
  const doc = await EmailToken.findOne({ token, tokenType: 'password_reset' });
  if (!doc) return { status: 'not_found' };
  if (doc.used) return { status: 'used' };
  if (doc.expiresAt && doc.expiresAt.getTime() < now.getTime()) return { status: 'expired' };
  return { status: 'ok' };
}

export async function resetPasswordWithToken({ token, password, confirmPassword }) {
  if (!token || !password || !confirmPassword)
    throw new AppError('All fields are required', 400, ErrorCodes.VALIDATION_ERROR);

  if (password !== confirmPassword)
    throw new AppError(
      'Passwords do not match',
      400,
      ErrorCodes.VALIDATION_ERROR,
      'confirm_password',
    );

  const passwordValidation = validatePassword(password);
  if (!passwordValidation.valid)
    throw new AppError(passwordValidation.error, 400, ErrorCodes.VALIDATION_ERROR, 'password');

  const now = new Date();
  const doc = await EmailToken.findOne({ token, tokenType: 'password_reset' });
  if (!doc) throw new AppError('Invalid reset link', 404, ErrorCodes.NOT_FOUND);
  if (doc.used) throw new AppError('Password already updated', 400, ErrorCodes.VALIDATION_ERROR);
  if (doc.expiresAt && doc.expiresAt.getTime() < now.getTime())
    throw new AppError('Reset link expired', 400, 'LINK_EXPIRED');

  doc.used = true;
  doc.usedAt = now;
  await doc.save();

  const user = await UserRepository.findByIdWithSelect(doc.userId, SELECT_PASSWORD);
  if (!user) throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);

  user.password = await bcrypt.hash(password, 12);
  await UserRepository.save(user, { validateBeforeSave: false });

  return { statusCode: 200, message: 'Password updated' };
}

export async function resendResetLink({ email }) {
  const emailValidation = validateEmail(email);
  if (!emailValidation.valid)
    throw new AppError(emailValidation.error, 400, ErrorCodes.VALIDATION_ERROR, 'email');
  return forgotPassword({ email });
}

/**
 * Genera OTP di reset e la salva (hashata) sull'utente.
 */
export async function requestReset({ email }) {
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
  user.resetOtp = await bcrypt.hash(otp, 10);
  user.resetOtpExpires = Date.now() + 15 * 60 * 1000; // 15min
  await UserRepository.save(user);

  if (process.env.NODE_ENV !== 'production')
    logger.info(`[DEV] Reset OTP for ${user.email}: ${otp}`);

  const result = {
    statusCode: 200,
    message: 'If an account with that email exists, a reset code has been sent.',
  };
  if (process.env.NODE_ENV !== 'production') result.debugOtp = otp;
  return result;
}

/**
 * Verifica OTP e aggiorna la password.
 */
export async function confirmReset({ email, otp, newPassword }) {
  if (!email || !otp || !newPassword)
    throw new AppError('All fields are required', 400, ErrorCodes.VALIDATION_ERROR);

  const user = await UserRepository.findOneWithSelect(
    { emailHash: hashSha256Lowercase(email) },
    `${SELECT_RESET_OTP} +password`,
  );
  if (!user) throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);
  if (!user.resetOtpExpires || user.resetOtpExpires < Date.now())
    throw new AppError('Reset code expired', 400, ErrorCodes.EXPIRED_OTP || 'EXPIRED_OTP');

  const isMatch = await bcrypt.compare(otp, user.resetOtp);
  if (!isMatch) throw new AppError('Invalid reset code', 400, ErrorCodes.INVALID_OTP);

  const passwordValidation = validatePassword(newPassword);
  if (!passwordValidation.valid)
    throw new AppError(passwordValidation.error, 400, ErrorCodes.VALIDATION_ERROR, 'password');

  user.password = await bcrypt.hash(newPassword, 12);
  user.resetOtp = undefined;
  user.resetOtpExpires = undefined;
  await UserRepository.save(user);
  return { statusCode: 200, message: 'Password reset successfully' };
}

/**
 * Verifica OTP email e marca l'utente come verificato.
 */
export async function verifyEmail({ email, otp }) {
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
