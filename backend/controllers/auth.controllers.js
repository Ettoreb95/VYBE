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
import {
  signUpService,
  signInService,
  logoutAllService,
  logoutService,
  refreshService,
  getMeService,
  forgotPasswordService,
  requestResetService,
  confirmResetService,
  verifyEmailService,
} from '../services/auth.service.js';

const deps = {
  User,
  RefreshToken,
  genToken,
  sanitizeUser,
  bcrypt,
  crypto,
  nodemailer,
  AppError,
  validateSignupInput,
  validateEmail,
  validatePassword,
  validatePersonalData,
  ErrorCodes,
  logger,
  setAuthCookies,
  clearAuthCookies,
  jwt,
  redisClient,
  generateCsrfToken,
  setCsrfCookie,
  track,
  saveAuditLog,
  hashSha256Lowercase,
};

export const signUp = async (req, res, next) => {
  try {
    const { username, email, password, name, surname, age, country, sex, bio, profession } =
      req.body;
    const result = await signUpService({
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
      req,
      deps,
    });

    setAuthCookies(res, result.accessToken, result.refreshToken);
    const existingCsrf = req.cookies?.['csrf-token'];
    const csrfToken = existingCsrf || generateCsrfToken();
    if (!existingCsrf) setCsrfCookie(res, csrfToken);

    return res.status(result.statusCode).json({
      success: true,
      user: sanitizeUser(result.user),
      message: result.message,
    });
  } catch (error) {
    next(error);
  }
};

export const logoutAll = async (req, res, next) => {
  try {
    const userId = req.userId;
    const accessToken = req.cookies?.access_token;
    const result = await logoutAllService({ userId, accessToken, deps });
    clearAuthCookies(res);
    return res.status(result.statusCode).json({ success: true, message: result.message });
  } catch (error) {
    logger.error('Logout-all Error:', error.message);
    return next(new AppError('Internal Server Error', 500, ErrorCodes.INTERNAL_ERROR));
  }
};

export const signIn = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const result = await signInService({ email, password, req, deps });
    if (result.body) {
      return res.status(result.statusCode).json(result.body);
    }

    setAuthCookies(res, result.accessToken, result.refreshToken);
    const existingCsrf = req.cookies?.['csrf-token'];
    const csrfToken = existingCsrf || generateCsrfToken();
    if (!existingCsrf) setCsrfCookie(res, csrfToken);

    return res.status(200).json({
      success: true,
      user: sanitizeUser(result.user),
      message: result.message,
    });
  } catch (error) {
    next(error);
  }
};

export const logout = async (req, res, next) => {
  try {
    const accessToken = req.cookies?.access_token;
    const refreshToken = req.cookies?.refresh_token;
    await logoutService({ userId: req.userId, accessToken, refreshToken, req, deps });
    clearAuthCookies(res);
    return res.status(200).json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    logger.error('Logout Error:', error.message);
    return next(new AppError('Internal Server Error', 500, ErrorCodes.INTERNAL_ERROR));
  }
};

export const refresh = async (req, res, next) => {
  try {
    const oldToken = req.cookies?.refresh_token;
    const result = await refreshService({
      oldToken,
      userAgent: req.get('user-agent') || '',
      deps,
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
    const result = await getMeService({ userId: req.userId, deps });
    return res.status(result.statusCode).json({ success: true, user: sanitizeUser(result.user) });
  } catch (error) {
    next(error);
  }
};

export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    const result = await forgotPasswordService({ email, deps });
    return res.status(result.statusCode).json({ success: true, message: result.message });
  } catch (error) {
    next(error);
  }
};

export const requestReset = async (req, res, next) => {
  try {
    const { email } = req.body;
    const result = await requestResetService({ email, deps });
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
    const result = await confirmResetService({ email, otp, newPassword, req, deps });
    return res.status(result.statusCode).json({ success: true, message: result.message });
  } catch (error) {
    next(error);
  }
};

export const verifyEmail = async (req, res, next) => {
  try {
    const { email, otp } = req.body;
    const result = await verifyEmailService({ email, otp, deps });
    return res.status(result.statusCode).json({ success: true, message: result.message });
  } catch (error) {
    next(error);
  }
};
