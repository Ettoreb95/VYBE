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
import { saveAuditLog } from '../../models/auditLog.model.js';
import { createEmailToken, getPasswordResetConfig } from './emailConfirmation.service.js';
import { sendPasswordResetEmail } from './email.service.js';

const SELECT_RESET_OTP = '+resetOtp +resetOtpExpires +resetPasswordToken +resetPasswordExpires';
const SELECT_VERIFY_EMAIL = '+verifyOtp +verifyOtpExpires +isVerified';
const SELECT_PASSWORD = '+password';
const SELECT_SECURITY_QUESTIONS = '+securityQuestions +securityQuestionsEnabled +password';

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

export async function createRecoverySecurityQuestionsChallenge({
  email,
  ip,
  userAgent,
  correlationId,
}) {
  const emailValidation = validateEmail(email);
  if (!emailValidation.valid)
    throw new AppError(emailValidation.error, 400, ErrorCodes.VALIDATION_ERROR, 'email');

  const emailHash = hashSha256Lowercase(email);
  const auditReq = { ip: ip || '', headers: { 'user-agent': userAgent || '' } };
  const baseMeta = { emailHash, correlationId: correlationId || null };

  const user = await UserRepository.findOneWithSelect(
    { emailHash },
    '+securityQuestionsEnabled +securityQuestions',
  );

  if (!user || !user.securityQuestionsEnabled || !Array.isArray(user.securityQuestions)) {
    await saveAuditLog({
      action: 'RECOVERY_SQ_CHALLENGE',
      req: auditReq,
      userId: user ? String(user._id) : 'anonymous',
      success: false,
      resource: 'not_available',
      meta: baseMeta,
    });
    return {
      statusCode: 200,
      message: "Se l'account esiste, potrai procedere con il recupero.",
      data: { challengeToken: null, questions: [] },
    };
  }

  const questions = user.securityQuestions.map((q) => String(q.questionId));
  if (questions.length < 2) {
    await saveAuditLog({
      action: 'RECOVERY_SQ_CHALLENGE',
      req: auditReq,
      userId: String(user._id),
      success: false,
      resource: 'not_configured',
      meta: baseMeta,
    });
    return {
      statusCode: 200,
      message: "Se l'account esiste, potrai procedere con il recupero.",
      data: { challengeToken: null, questions: [] },
    };
  }

  const challengeToken = crypto.randomBytes(32).toString('hex');
  await EmailToken.create({
    userId: user._id,
    token: challengeToken,
    tokenType: 'recovery_sq',
    attempts: 0,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    used: false,
    usedAt: null,
  });

  await saveAuditLog({
    action: 'RECOVERY_SQ_CHALLENGE',
    req: auditReq,
    userId: String(user._id),
    success: true,
    meta: { ...baseMeta, questionsCount: questions.length },
  });

  return {
    statusCode: 200,
    message: 'Rispondi alle domande per recuperare il tuo account.',
    data: { challengeToken, questions },
  };
}

export async function resetPasswordWithSecurityQuestions({
  challengeToken,
  answers,
  newPassword,
  ip,
  userAgent,
  correlationId,
}) {
  if (!challengeToken || !Array.isArray(answers) || !newPassword) {
    throw new AppError('All fields are required', 400, ErrorCodes.VALIDATION_ERROR);
  }

  const passwordValidation = validatePassword(newPassword);
  if (!passwordValidation.valid)
    throw new AppError(passwordValidation.error, 400, ErrorCodes.VALIDATION_ERROR, 'password');

  const auditReq = { ip: ip || '', headers: { 'user-agent': userAgent || '' } };
  const now = new Date();
  const doc = await EmailToken.findOne({ token: String(challengeToken), tokenType: 'recovery_sq' });
  if (!doc || doc.used || (doc.expiresAt && doc.expiresAt.getTime() < now.getTime())) {
    await saveAuditLog({
      action: 'RECOVERY_SQ_FAILED',
      req: auditReq,
      userId: doc?.userId ? String(doc.userId) : 'anonymous',
      success: false,
      resource: 'invalid_or_expired_token',
      meta: { correlationId: correlationId || null },
    });
    throw new AppError('Recovery session expired', 401, ErrorCodes.UNAUTHORIZED);
  }

  const user = await UserRepository.findByIdWithSelect(doc.userId, SELECT_SECURITY_QUESTIONS);
  if (!user || !user.securityQuestionsEnabled) {
    doc.used = true;
    doc.usedAt = now;
    await doc.save();
    await saveAuditLog({
      action: 'RECOVERY_SQ_FAILED',
      req: auditReq,
      userId: doc?.userId ? String(doc.userId) : 'anonymous',
      success: false,
      resource: 'not_available',
      meta: { correlationId: correlationId || null },
    });
    throw new AppError('Recovery not available', 400, ErrorCodes.VALIDATION_ERROR);
  }

  const qMap = new Map(
    (user.securityQuestions || []).map((q) => [String(q.questionId), String(q.answerHash)]),
  );
  const incoming = new Map(
    answers.map((a) => [
      String(a?.questionId || ''),
      String(a?.answer || '')
        .trim()
        .toLowerCase(),
    ]),
  );

  let ok = true;
  for (const [qid, hash] of qMap.entries()) {
    const ans = incoming.get(qid);
    if (!ans) {
      ok = false;
      break;
    }
    const match = await bcrypt.compare(ans, hash);
    if (!match) {
      ok = false;
      break;
    }
  }

  if (!ok) {
    doc.attempts = Number(doc.attempts || 0) + 1;
    const attemptsLeft = Math.max(0, 5 - doc.attempts);
    const locked = doc.attempts >= 5;
    if (locked) {
      doc.used = true;
      doc.usedAt = now;
    }
    await doc.save();
    await saveAuditLog({
      action: 'RECOVERY_SQ_FAILED',
      req: auditReq,
      userId: String(user._id),
      success: false,
      resource: locked ? 'locked' : 'wrong_answers',
      meta: { correlationId: correlationId || null, attemptsLeft },
    });
    throw new AppError('Identity verification failed', locked ? 401 : 400, ErrorCodes.INVALID_OTP);
  }

  user.password = await bcrypt.hash(String(newPassword), 12);
  user.loginAttempts = 0;
  user.loginLockedUntil = null;
  await UserRepository.save(user, { validateBeforeSave: false });

  doc.used = true;
  doc.usedAt = now;
  await doc.save();

  await saveAuditLog({
    action: 'RECOVERY_SQ_RESET',
    req: auditReq,
    userId: String(user._id),
    success: true,
    meta: { correlationId: correlationId || null },
  });

  return { statusCode: 200, message: 'Password reset successfully' };
}
