import redisClient from '../config/redis.js';
import logger from '../utils/logger.js';

export const TOKEN_BLACKLIST_KEY_PREFIX = 'auth:revoked:jti:';
export const TOKEN_BLACKLIST_INDEX_KEY = 'auth:revoked:jti:index';

function getBlacklistKey(jti) {
  return `${TOKEN_BLACKLIST_KEY_PREFIX}${String(jti).trim()}`;
}

function getRemainingTtlSeconds(exp) {
  const expSeconds = Number(exp);
  if (!Number.isFinite(expSeconds) || expSeconds <= 0) return 0;

  const nowSeconds = Math.floor(Date.now() / 1000);
  return Math.max(expSeconds - nowSeconds, 0);
}

async function indexRevokedToken(key, exp) {
  try {
    if (!redisClient?.isReady || typeof redisClient.zAdd !== 'function') return;
    await redisClient.zAdd(TOKEN_BLACKLIST_INDEX_KEY, [{ score: Number(exp), value: key }]);
    if (typeof redisClient.zRemRangeByScore === 'function') {
      await redisClient.zRemRangeByScore(
        TOKEN_BLACKLIST_INDEX_KEY,
        Number.NEGATIVE_INFINITY,
        Math.floor(Date.now() / 1000),
      );
    }
  } catch (error) {
    logger.warn('Token blacklist index update skipped', {
      error: error?.message || String(error),
    });
  }
}

export async function revokeToken(jti, exp) {
  const normalizedJti = String(jti || '').trim();
  if (!normalizedJti) return false;

  const ttlSeconds = getRemainingTtlSeconds(exp);
  if (ttlSeconds <= 0) return false;

  const key = getBlacklistKey(normalizedJti);

  try {
    if (!redisClient?.isReady) return false;

    await redisClient.setEx(key, ttlSeconds, '1');
    await indexRevokedToken(key, exp);
    return true;
  } catch (error) {
    logger.warn('Token revoke skipped (Redis unavailable)', {
      error: error?.message || String(error),
      jti: normalizedJti,
    });
    return false;
  }
}

export async function isRevoked(jti) {
  const normalizedJti = String(jti || '').trim();
  if (!normalizedJti) return false;

  try {
    if (!redisClient?.isReady) return false;

    const value = await redisClient.get(getBlacklistKey(normalizedJti));
    return value === '1';
  } catch (error) {
    logger.warn('Token revoke lookup skipped (Redis unavailable)', {
      error: error?.message || String(error),
      jti: normalizedJti,
    });
    return false;
  }
}
