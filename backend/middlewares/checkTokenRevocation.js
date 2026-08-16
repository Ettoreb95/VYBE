import { isRevoked } from '../services/tokenBlacklist.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import logger from '../utils/logger.js';

export async function checkTokenRevocation(req, res, next) {
  try {
    const jti = String(req.auth?.jti || '').trim();

    if (!jti) {
      return res.status(401).json({
        success: false,
        code: ErrorCodes.UNAUTHORIZED,
        message: 'Invalid token',
      });
    }

    const revoked = await isRevoked(jti);
    if (revoked) {
      return res.status(401).json({
        success: false,
        code: ErrorCodes.TOKEN_REVOKED,
        message: 'Token revoked',
      });
    }

    return next();
  } catch (error) {
    logger.error('Token revocation middleware error', {
      error: error?.message || String(error),
      path: req.originalUrl || req.path,
    });

    return res.status(500).json({
      success: false,
      code: ErrorCodes.INTERNAL_ERROR,
      message: 'Internal server error during token revocation check',
    });
  }
}

export default checkTokenRevocation;
