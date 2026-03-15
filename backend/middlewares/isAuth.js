import jwt from 'jsonwebtoken';
import { cache } from '../config/redis.js';
import logger from '../utils/logger.js';
import { setAuthCookies } from '../utils/cookie.helper.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import authService, { refreshService } from '../services/auth.service.js';

/** Estrae il JWT esclusivamente dal cookie httpOnly 'access_token' */
function extractToken(req) {
  const token = req.cookies?.access_token;
  if (token && typeof token === 'string' && token.length > 10) return token;
  return null;
}

export const isAuth = async (req, res, next) => {
  try {
    const token = extractToken(req);

    if (!token) {
      return res.status(401).json({
        success: false,
        code: ErrorCodes.AUTH_MISSING,
        message: 'Authentication token missing',
      });
    }

    const secret = process.env.JWT_ACCESS_SECRET;
    if (!secret) {
      logger.error('FATAL: JWT_ACCESS_SECRET not set');
      return res.status(500).json({ success: false, message: 'Server misconfiguration' });
    }

    const isBlacklisted = await cache.get(`blacklist:${token}`);
    if (isBlacklisted) {
      return res.status(401).json({
        success: false,
        code: ErrorCodes.TOKEN_REVOKED,
        message: 'Token revoked',
      });
    }

    try {
      const decoded = jwt.verify(token, secret);
      if (!decoded?.userId) {
        return res.status(401).json({
          success: false,
          message: 'Invalid token structure',
        });
      }

      req.userId = decoded.userId;
      return next();
    } catch (err) {
      if (err.name !== 'TokenExpiredError') {
        return res.status(401).json({ success: false, message: 'Invalid token' });
      }

      const oldRefresh = req.cookies?.refresh_token;
      if (!oldRefresh) {
        return res.status(401).json({
          success: false,
          code: ErrorCodes.SESSION_EXPIRED,
          message: 'Session expired',
        });
      }

      try {
        const result = await refreshService({
          oldToken: oldRefresh,
          userAgent: req.get?.('user-agent') || '',
        });
        if (result.clearCookies) {
          return res
            .status(result.statusCode)
            .json(result.body || { success: false, message: 'Session expired' });
        }
        if (result.body && result.statusCode !== 200) {
          return res.status(result.statusCode).json(result.body);
        }
        setAuthCookies(res, result.accessToken, result.refreshToken);
        try {
          const decodedNew = jwt.verify(result.accessToken, secret);
          req.userId = decodedNew?.userId ? String(decodedNew.userId) : undefined;
        } catch {
          // Se per qualche motivo il nuovo access non è verificabile, fall back 401
          return res.status(401).json({
            success: false,
            code: ErrorCodes.SESSION_EXPIRED,
            message: 'Session expired',
          });
        }
      } catch (_e) {
        return res.status(401).json({
          success: false,
          code: ErrorCodes.SESSION_EXPIRED,
          message: 'Session expired',
        });
      }
      return next();
    }
  } catch (error) {
    logger.error('Auth Middleware Error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Internal server error during authentication',
    });
  }
};
