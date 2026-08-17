import crypto from 'crypto';
import { ErrorCodes } from '../utils/errorCodes.js';

const CSRF_COOKIE_NAME = 'csrf-token';
const ONE_HOUR_MS = 60 * 60 * 1000;
const isProd = process.env.NODE_ENV === 'production';

export const generateCsrfToken = () => crypto.randomBytes(32).toString('hex');

export const setCsrfCookie = (res, token) => {
  res.cookie(CSRF_COOKIE_NAME, token, {
    httpOnly: false,
    secure: isProd,
    sameSite: isProd ? 'None' : 'strict',
    path: '/',
    maxAge: ONE_HOUR_MS,
  });
};

export const ensureCsrfCookie = (req, res) => {
  const existing = req.cookies?.[CSRF_COOKIE_NAME];
  if (existing) return existing;
  const token = generateCsrfToken();
  setCsrfCookie(res, token);
  return token;
};

export const getCsrfToken = async (req, res) => {
  try {
    let token = req.cookies?.[CSRF_COOKIE_NAME];
    if (!token) {
      token = generateCsrfToken();
      setCsrfCookie(res, token);
    }
    return res.status(200).json({
      success: true,
      message: 'CSRF token issued',
      data: { token },
    });
  } catch (_error) {
    return res.status(500).json({
      success: false,
      code: ErrorCodes.INTERNAL_ERROR,
      message: 'Internal Server Error',
    });
  }
};

export const verifyCsrf = (req, res, next) => {
  const method = req.method?.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return next();
  }
  const fullPath = `${req.baseUrl || ''}${req.path || ''}`;
  // Whitelist public auth endpoints (no CSRF required)
  const csrfExempt = new Set([
    '/api/v1/auth/refresh',
    '/api/v1/auth/signin',
    '/api/v1/auth/signup',
    '/api/v1/auth/register',
    '/api/v1/auth/forgot-password',
    '/api/v1/auth/resend-reset',
    '/api/v1/auth/reset-password',
    '/api/v1/auth/verify-otp',
    '/api/v1/auth/resend-otp',
    '/api/v1/auth/request-reset',
    '/api/v1/auth/confirm-reset',
    '/api/v1/auth/verify-email',
    '/api/v1/auth/resend-verification',
    '/api/v1/auth/resend-confirmation',
    '/api/v1/auth/recovery/security-questions/challenge',
    '/api/v1/auth/recovery/security-questions/reset',
    '/api/v1/auth/logout',
    '/api/v1/auth/logout-all',
    '/api/v1/auth/logout-all-devices',
  ]);
  // Dynamic exemptions
  const isAdClick = method === 'POST' && /^\/api\/v1\/ads\/[^/]+\/click$/.test(fullPath);
  if (csrfExempt.has(fullPath) || isAdClick) {
    return next();
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
  const headerToken = req.get('x-csrf-token');

  if (cookieToken && headerToken && cookieToken === headerToken) {
    return next();
  }

  return res.status(403).json({
    success: false,
    code: ErrorCodes.FORBIDDEN,
    message: 'Invalid CSRF token',
  });
};
