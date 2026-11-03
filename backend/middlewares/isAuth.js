import jwt from 'jsonwebtoken';
import logger from '../utils/logger.js';
import { setAuthCookies } from '../utils/cookie.helper.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import authService from '../services/auth.service.js';
import { getOrThrow, RedisUnavailableError } from '../config/redis.js';
import { isRevoked } from '../services/tokenBlacklist.js';
import { hashIp } from '../utils/crypto.js';

/** Estrae il JWT dai cookie httpOnly: priorità 'token', fallback 'access-token' */
function extractToken(req) {
  const primary = req.cookies?.['token'];
  if (primary && typeof primary === 'string' && primary.length > 10) return primary;
  const fallback = req.cookies?.['access-token'];
  if (fallback && typeof fallback === 'string' && fallback.length > 10) return fallback;
  return null;
}

// Fail-closed: se lo stato di revoca non è verificabile NON si autorizza.
// Risposta controllata (503) entro il budget HTTP, senza attendere un timeout
// indefinito della offline-queue di Redis.
function respondRevocationUnavailable(res, reason, path) {
  logger.warn('isAuth: verifica revoca non disponibile (fail-closed)', { reason, path });
  return res.status(503).json({
    success: false,
    code: ErrorCodes.SERVICE_UNAVAILABLE,
    message: 'Authentication service temporarily unavailable',
  });
}

function buildAuthContext(token, decoded, refreshToken = null) {
  return {
    token,
    decoded,
    jti: decoded?.jti ? String(decoded.jti) : null,
    exp: Number(decoded?.exp || 0),
    iat: Number(decoded?.iat || 0),
    refreshToken: refreshToken || null,
  };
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

    // Controllo legacy per-token. Fail-closed: se non è verificabile si
    // risponde 503 invece di proseguire (nessuna autorizzazione implicita).
    try {
      const isBlacklisted = await getOrThrow(`blacklist:${token}`);
      if (isBlacklisted) {
        return res.status(401).json({
          success: false,
          message: 'Token revoked',
        });
      }
    } catch (err) {
      if (err instanceof RedisUnavailableError) {
        return respondRevocationUnavailable(res, err.reason, req.path);
      }
      throw err;
    }

    let decoded;
    try {
      decoded = jwt.verify(token, secret);
    } catch (err) {
      if (err.name !== 'TokenExpiredError') {
        logger.warn('isAuth: invalid token detected', {
          error: err.message,
          ipHash: hashIp(req.ip),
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
          req.auth = buildAuthContext(result.accessToken, decodedNew, result.refreshToken);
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

    // Revoca per JTI: allineata alla chiave realmente scritta da tokenBlacklist.
    // (Il controllo legacy per-token sopra resta per compatibilità.)
    // Fail-closed: "non verificabile" ≠ "non revocato" → 503 controllato.
    try {
      if (await isRevoked(decoded.jti)) {
        return res.status(401).json({
          success: false,
          code: ErrorCodes.TOKEN_REVOKED,
          message: 'Token revoked',
        });
      }
    } catch (err) {
      if (err instanceof RedisUnavailableError) {
        return respondRevocationUnavailable(res, err.reason, req.path);
      }
      throw err;
    }

    req.userId = String(decoded.userId);
    req.auth = buildAuthContext(token, decoded, req.cookies?.['refresh-token']);
    return next();
  } catch (error) {
    logger.error('Auth Middleware Error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Internal server error during authentication',
    });
  }
};
