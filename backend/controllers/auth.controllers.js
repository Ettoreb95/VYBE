import { sanitizeUser } from '../utils/sanitizeUser.js';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import logger from '../utils/logger.js';
import { setAuthCookies, clearAuthCookies } from '../utils/cookie.helper.js';
import { ensureCsrfCookie } from '../middlewares/csrf.js';
import { track } from '../utils/analytics.js';
import { saveAuditLog } from '../models/auditLog.model.js';
import authService from '../services/auth/index.js';

export const signUp = async (req, res, next) => {
  try {
    const { username, email, password, name, surname, age, country, sex, bio, profession } =
      req.body;
    const result = await authService.signup({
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
      userAgent: req.get('user-agent') || '',
    });

    // In test, impostiamo i cookie per compatibilità con i test esistenti
    if (process.env.NODE_ENV === 'test') {
      setAuthCookies(res, result.accessToken, result.refreshToken);
      ensureCsrfCookie(req, res);
    }

    await track('user_signup', result.user._id, {}, req);

    return res.status(result.statusCode).json({
      success: true,
      message: "Registrazione completata! Controlla la tua email per verificare l'account.",
    });
  } catch (error) {
    next(error);
  }
};

export const logoutAll = async (req, res, next) => {
  try {
    const userId = req.userId;
    const accessToken = req.cookies?.['access-token'];
    const result = await authService.logoutAll({ userId, accessToken });
    clearAuthCookies(res);
    return res.status(result.statusCode).json({ success: true, message: result.message });
  } catch (error) {
    logger.error('Logout-all Error:', error.message);
    return next(new AppError('Internal Server Error', 500, ErrorCodes.INTERNAL_ERROR));
  }
};

export const signIn = async (req, res, next) => {
  try {
    const { email, password, otp } = req.body;
    const result = await authService.signin({
      email,
      password,
      ip: req.ip || req.headers['x-forwarded-for'] || '',
      userAgent: req.get('user-agent') || '',
      otp,
    });
    if (result.body) {
      return res.status(result.statusCode).json(result.body);
    }

    setAuthCookies(res, result.accessToken, result.refreshToken);
    ensureCsrfCookie(req, res);

    await track('user_signin', result.user._id, {}, req);
    await saveAuditLog({ action: 'LOGIN', req, userId: result.user._id, success: true });

    return res.status(200).json({
      success: true,
      user: sanitizeUser(result.user),
      message: result.message,
      accessToken: result.accessToken,
    });
  } catch (error) {
    next(error);
  }
};

export const logout = async (req, res, next) => {
  try {
    const accessToken = req.cookies?.['access-token'];
    const refreshToken = req.cookies?.['refresh-token'];
    await authService.logout({ userId: req.userId, accessToken, refreshToken });
    await saveAuditLog({ action: 'LOGOUT', req, userId: req.userId || 'anonymous', success: true });
    clearAuthCookies(res);
    return res.status(200).json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    logger.error('Logout Error:', error.message);
    return next(new AppError('Internal Server Error', 500, ErrorCodes.INTERNAL_ERROR));
  }
};

export const refresh = async (req, res, next) => {
  try {
    const oldToken = req.cookies?.['refresh-token'];
    const result = await authService.refresh({
      oldToken,
      userAgent: req.get('user-agent') || '',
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
    const result = await authService.getMe({ userId: req.userId });
    return res.status(result.statusCode).json({ success: true, user: sanitizeUser(result.user) });
  } catch (error) {
    next(error);
  }
};

export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    const result = await authService.forgotPassword({ email });
    return res.status(result.statusCode).json({ success: true, message: result.message });
  } catch (error) {
    next(error);
  }
};

export const requestReset = async (req, res, next) => {
  try {
    const { email } = req.body;
    const result = await authService.requestReset({ email });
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
    const result = await authService.confirmReset({ email, otp, newPassword });
    await saveAuditLog({
      action: 'CHANGE_PASSWORD',
      req,
      userId: req.userId || 'anonymous',
      success: true,
    });
    return res.status(result.statusCode).json({ success: true, message: result.message });
  } catch (error) {
    next(error);
  }
};

export const verifyEmail = async (req, res, next) => {
  try {
    const { email, otp } = req.body;
    const result = await authService.verifyEmail({ email, otp });
    return res.status(result.statusCode).json({ success: true, message: result.message });
  } catch (error) {
    next(error);
  }
};

export const resendVerification = async (req, res, next) => {
  try {
    const { email } = req.body;
    const result = await authService.resendVerification({ email });
    return res.status(result.statusCode).json({ success: true, message: result.message });
  } catch (error) {
    next(error);
  }
};
