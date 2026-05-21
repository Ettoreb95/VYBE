import redisClient, { cache } from '../config/redis.js';
import logger from '../utils/logger.js';
let feedCacheHitRate = null;
try {
  const m = await import('../utils/metrics.js');
  feedCacheHitRate = m?.feedCacheHitRate || null;
} catch {}
let cacheHits = { inc: () => {} };
let cacheMisses = { inc: () => {} };
try {
  const m = await import('../utils/metrics.js');
  if (m?.cacheHits && typeof m.cacheHits.inc === 'function') cacheHits = m.cacheHits;
  if (m?.cacheMisses && typeof m.cacheMisses.inc === 'function') cacheMisses = m.cacheMisses;
} catch {}

const FEED_TTL = Number(process.env.FEED_CACHE_TTL || 300);
const FEED_ML_TTL = 300;
const FEED_CACHE_ENABLED =
  String(process.env.FEED_CACHE_ENABLED || 'true').toLowerCase() === 'true';
let antiCartelChecks = 0;
let antiCartelHits = 0;
const ANTICARTEL_REV_KEY_PREFIX = 'feed:anticartel:rev:';

async function getAntiCartelRevision(userId) {
  const key = `${ANTICARTEL_REV_KEY_PREFIX}${userId}`;
  try {
    if (typeof redisClient?.get === 'function') {
      const val = await redisClient.get(key);
      const n = parseInt(val || '0', 10);
      return Number.isFinite(n) ? n : 0;
    }
    if (typeof redisClient?.sendCommand === 'function') {
      const val = await redisClient.sendCommand(['GET', key]);
      const n = parseInt(String(val || '0'), 10);
      return Number.isFinite(n) ? n : 0;
    }
    return 0;
  } catch {
    return 0;
  }
}

export async function getCachedFeed(userId, page) {
  const key = `feed:${userId}:p${page}`;
  let val;
  try {
    val = await cache.get(key);
  } catch (err) {
    try {
      logger.warn(`Failed to read feed cache: ${err?.message || 'error'}`);
    } catch {}
  }
  const out = val ?? null;
  try {
    if (out) cacheHits.inc();
    else cacheMisses.inc();
  } catch {}
  return out;
}

export async function setCachedFeed(userId, page, data) {
  const key = `feed:${userId}:p${page}`;
  try {
    await cache.set(key, data, FEED_TTL);
  } catch (err) {
    try {
      logger.warn(`Failed to write feed cache: ${err?.message || 'error'}`);
    } catch {}
  }
}

export async function getCachedMlRanking(userId, signature) {
  const key = `feed:ml:${userId}:${signature}`;
  try {
    return (await cache.get(key)) ?? null;
  } catch {
    return null;
  }
}

export async function setCachedMlRanking(userId, signature, data) {
  const key = `feed:ml:${userId}:${signature}`;
  try {
    await cache.set(key, data, FEED_ML_TTL);
  } catch (err) {
    try {
      logger.warn(`Failed to set ML feed cache: ${err?.message || 'error'}`);
    } catch {}
  }
}

export async function invalidateFeed(userId) {
  if (typeof redisClient.keys !== 'function') return;
  try {
    const keys = await redisClient.keys(`feed:${userId}:*`);
    if (keys.length > 0) await redisClient.del(keys);
  } catch {}
}

export async function getCachedAntiCartelFeed(userId, page) {
  if (!FEED_CACHE_ENABLED) return null;
  const rev = await getAntiCartelRevision(userId);
  const key = `feed:anticartel:${userId}:r${rev}:p${page}`;
  const val = await cache.get(key);
  antiCartelChecks += 1;
  if (val) antiCartelHits += 1;
  if (antiCartelChecks % 100 === 0) {
    const rate = antiCartelHits / Math.max(antiCartelChecks, 1);
    try {
      if (feedCacheHitRate && typeof feedCacheHitRate.set === 'function') {
        feedCacheHitRate.set(rate * 100);
      }
    } catch {}
    try {
      const level = rate < 0.6 ? 'warn' : 'info';
      logger[level](
        `[FeedCache] hit/miss ratio: ${(rate * 100).toFixed(1)}% (${antiCartelHits}/${antiCartelChecks})`,
      );
    } catch {}
  }
  return val;
}

export async function setCachedAntiCartelFeed(userId, page, data) {
  if (!FEED_CACHE_ENABLED) return;
  const rev = await getAntiCartelRevision(userId);
  const key = `feed:anticartel:${userId}:r${rev}:p${page}`;
  try {
    await cache.set(key, data, FEED_TTL);
  } catch (err) {
    try {
      logger.warn(`Failed to set anti-cartel feed cache: ${err?.message || 'error'}`);
    } catch {}
  }
}

export async function invalidateUserFeed(userId) {
  const pattern = `feed:anticartel:${userId}:*`;
  try {
    if (typeof redisClient.scanIterator === 'function') {
      const keys = [];
      for await (const k of redisClient.scanIterator({ MATCH: pattern, COUNT: 200 })) {
        keys.push(k);
        if (keys.length >= 1000) {
          await redisClient.del(keys.splice(0, keys.length));
        }
      }
      if (keys.length > 0) {
        await redisClient.del(keys);
      }
      return;
    }
    let cursor = '0';
    do {
      const [nextCursor, found] = await redisClient.sendCommand([
        'SCAN',
        cursor,
        'MATCH',
        pattern,
        'COUNT',
        '200',
      ]);
      cursor = nextCursor;
      if (Array.isArray(found) && found.length) {
        await redisClient.del(found);
      }
    } while (cursor !== '0');
  } catch {}
}
