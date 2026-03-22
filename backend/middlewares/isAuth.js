import jwt from 'jsonwebtoken';
import { cache } from '../config/redis.js';
import logger from '../utils/logger.js';
import { setAuthCookies } from '../utils/cookie.helper.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import authService from '../services/auth.service.js';

/** Estrae il JWT dai cookie httpOnly: priorità 'token', fallback 'access-token' */
function extractToken(req) {
  const primary = req.cookies?.['token'];
  if (primary && typeof primary === 'string' && primary.length > 10) return primary;
  const fallback = req.cookies?.['access-token'];
  if (fallback && typeof fallback === 'string' && fallback.length > 10) return fallback;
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

    let decoded;
    try {
      decoded = jwt.verify(token, secret);
    } catch (err) {
      if (err.name !== 'TokenExpiredError') {
        logger.warn('isAuth: invalid token detected', {
          error: err.message,
          ip: req.ip,
          path: req.path,
        });
        return res.status(401).json({ success: false, message: 'Invalid token' });
      }

      const oldRefresh = req.cookies?.['refresh-token'];
      if (!oldRefresh) {
        return res.status(401).json({
          success: false,
          code: ErrorCodes.SESSION_EXPIRED,
          message: 'Session expired',
        });
      }

      try {
        const result = await authService.refresh({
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
          // Se per qualche motivo il nuovo access non e' verificabile, fall back 401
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

    if (!decoded?.userId) {
      return res.status(401).json({
        success: false,
        message: 'Invalid token structure',
      });
    }

    try {
      const isBlacklisted = await cache.get(`blacklist:${token}`);
      if (isBlacklisted) {
        return res.status(401).json({
          success: false,
          code: ErrorCodes.TOKEN_REVOKED,
          message: 'Token revoked',
        });
      }
    } catch (e) {
      logger.error('Auth Middleware Error:', e.message);
      return res.status(500).json({
        success: false,
        message: 'Internal server error during authentication',
      });
    }

    req.userId = String(decoded.userId);
    return next();
  } catch (error) {
    logger.error('Auth Middleware Error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Internal server error during authentication',
    });
  }
};
