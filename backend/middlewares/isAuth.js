import jwt from 'jsonwebtoken';
import { cache } from '../config/redis.js';
import logger from '../utils/logger.js';
import RefreshToken from '../models/RefreshToken.js';
import { genToken } from '../config/token.js';
import { setAuthCookies } from '../utils/cookie.helper.js';
import { ErrorCodes } from '../utils/errorCodes.js';

export const isAuth = async (req, res, next) => {
  try {
    let token = req.cookies?.token || req.cookies?.access_token;
    if (token && token.includes(';')) token = token.split(';')[0].trim();
    if (token && token.startsWith('token=')) token = token.slice(6);
    if (!token && req.headers?.cookie) {
      const m = String(req.headers.cookie)
        .split(';')
        .map((s) => s.trim())
        .find((p) => p.startsWith('token=') || p.startsWith('access_token='));
      if (m) token = m.split('=')[1];
    }
    // Fallback: Authorization Bearer per ambienti test/CI
    if (!token && process.env.NODE_ENV !== 'production') {
      const authHeader = req.headers['authorization'];
      if (authHeader?.startsWith('Bearer ')) {
        token = authHeader.slice(7);
      }
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication token missing',
      });
    }

    try {
      // Check blacklist in Redis
      const isBlacklisted = await cache.get(`blacklist:${token}`);
      if (isBlacklisted) {
        return res.status(401).json({
          success: false,
          message: 'Token revoked',
        });
      }

      const secret = process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET;
      const decoded = jwt.verify(token, secret);

      if (!decoded || !decoded.userId) {
        return res.status(401).json({
          success: false,
          message: 'Invalid token structure',
        });
      }

      req.userId = decoded.userId;
      next();
    } catch (error) {
      // Gestione specifica per errore di scadenza o validità token
      if (error.name === 'TokenExpiredError') {
        // Silent refresh via refresh_token cookie
        const oldRefresh = req.cookies?.refresh_token;
        if (!oldRefresh) {
          return res.status(401).json({
            success: false,
            message: 'Sessione scaduta',
            code: ErrorCodes.SESSION_EXPIRED,
          });
        }
        const tokenDoc = await RefreshToken.findOne({ token: oldRefresh });
        if (
          !tokenDoc ||
          tokenDoc.revoked ||
          tokenDoc.revokedAt ||
          tokenDoc.expiresAt < new Date()
        ) {
          return res.status(401).json({
            success: false,
            message: 'Sessione scaduta',
            code: ErrorCodes.SESSION_EXPIRED,
          });
        }
        // Issue nuovo access token e prosegui
        const newAccess = genToken(tokenDoc.userId);
        setAuthCookies(res, newAccess, null);
        req.userId = String(tokenDoc.userId);
        return next();
      }
      if (error.name === 'JsonWebTokenError') {
        return res.status(401).json({
          success: false,
          message: 'Invalid token',
        });
      }
      throw error; // Rilancia per il catch esterno se non è un errore JWT
    }
  } catch (error) {
    logger.error('Auth Middleware Error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Internal server error during authentication',
    });
  }
};
