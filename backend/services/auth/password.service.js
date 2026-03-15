/**
 * password.service.js
 * Gestisce: forgotPassword, requestReset, confirmReset, verifyEmail
 */
import bcrypt from 'bcrypt';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import AppError from '../../utils/AppError.js';
import { ErrorCodes } from '../../utils/errorCodes.js';
import logger from '../../utils/logger.js';
import { validateEmail, validatePassword } from '../../utils/validators.js';
import { hashSha256Lowercase } from '../../utils/crypto.js';
import UserRepository from '../../repositories/user.repository.js';

export class PasswordService {
  async forgotPassword({ email }) {
    if (!email) throw new AppError('Email is required', 400, ErrorCodes.VALIDATION_ERROR, 'email');
    const user = await UserRepository.findByEmailHash(hashSha256Lowercase(email));
    // No user enumeration: risposta identica se email non esiste
    if (!user) return { statusCode: 200, message: 'If an account with that email exists, a reset link has been sent.' };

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
    try {
      await transporter.sendMail({
        from: `"VYBE Support" <${process.env.SMTP_USER}>`,
        to: user.email,
        subject: 'Password Reset Request',
        text: `Reset your VYBE password: ${resetUrl}`,
        html: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto"><h2>Reset Your Password</h2><p>Click below — valid 1 hour.</p><a href="${resetUrl}" style="display:inline-block;padding:12px 24px;background:#6366f1;color:#fff;text-decoration:none;border-radius:6px;font-weight:bold">Reset Password</a><p style="font-size:12px;color:#6b7280;margin-top:24px">If you did not request this, ignore this email.</p></div>`,
      });
      return { statusCode: 200, message: 'If an account with that email exists, a reset link has been sent.' };
    } catch (emailError) {
      user.resetPasswordToken = undefined;
      user.resetPasswordExpires = undefined;
      await UserRepository.save(user, { validateBeforeSave: false });
      logger.error('Email send failed:', emailError);
      throw new AppError('Email could not be sent', 500, ErrorCodes.INTERNAL_ERROR);
    }
  }

  async requestReset({ email }) {
    const emailV = validateEmail(email);
    if (!emailV.valid) throw new AppError(emailV.error, 400, ErrorCodes.VALIDATION_ERROR, 'email');
    const user = await UserRepository.findByEmailHash(hashSha256Lowercase(email));
    if (!user) return { statusCode: 200, message: 'If an account with that email exists, a reset code has been sent.' };

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    user.resetOtp = await bcrypt.hash(otp, 10);
    user.resetOtpExpires = Date.now() + 15 * 60 * 1000;
    await UserRepository.save(user);

    const result = { statusCode: 200, message: 'If an account with that email exists, a reset code has been sent.' };
    if (process.env.NODE_ENV !== 'production') result.debugOtp = otp;
    return result;
  }

  async confirmReset({ email, otp, newPassword }) {
    if (!email || !otp || !newPassword) throw new AppError('All fields are required', 400, ErrorCodes.VALIDATION_ERROR);
    const user = await UserRepository.findByEmailHash(hashSha256Lowercase(email));
    if (!user) throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);
    if (!user.resetOtpExpires || user.resetOtpExpires < Date.now()) throw new AppError('Reset code expired', 400, ErrorCodes.EXPIRED_OTP);
    const isMatch = await bcrypt.compare(otp, user.resetOtp);
    if (!isMatch) throw new AppError('Invalid reset code', 400, ErrorCodes.INVALID_OTP);
    const passV = validatePassword(newPassword);
    if (!passV.valid) throw new AppError(passV.error, 400, ErrorCodes.VALIDATION_ERROR, 'password');
    user.password = await bcrypt.hash(newPassword, 12);
    user.resetOtp = undefined;
    user.resetOtpExpires = undefined;
    await UserRepository.save(user);
    return { statusCode: 200, message: 'Password reset successfully' };
  }

  async verifyEmail({ email, otp }) {
    if (!email || !otp) throw new AppError('Email and OTP are required', 400, ErrorCodes.VALIDATION_ERROR);
    const user = await UserRepository.findByEmailHash(hashSha256Lowercase(email));
    if (!user) throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);
    if (user.isVerified) return { statusCode: 200, message: 'Email already verified' };
    if (!user.verifyOtpExpires || user.verifyOtpExpires < Date.now()) throw new AppError('Verification code expired', 400, ErrorCodes.EXPIRED_OTP);
    const isMatch = await bcrypt.compare(otp, user.verifyOtp);
    if (!isMatch) throw new AppError('Invalid verification code', 400, ErrorCodes.INVALID_OTP);
    user.isVerified = true;
    user.verifyOtp = null;
    user.verifyOtpExpires = null;
    await UserRepository.save(user);
    return { statusCode: 200, message: 'Email verified successfully' };
  }
}

export default new PasswordService();
