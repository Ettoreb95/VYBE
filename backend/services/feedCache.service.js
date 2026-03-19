import redisClient, { cache } from '../config/redis.js';
let cacheHits = { inc: () => {} };
let cacheMisses = { inc: () => {} };
try {
  const m = await import('../utils/metrics.js');
  if (m?.cacheHits && typeof m.cacheHits.inc === 'function') cacheHits = m.cacheHits;
  if (m?.cacheMisses && typeof m.cacheMisses.inc === 'function') cacheMisses = m.cacheMisses;
} catch {}

const FEED_TTL = 60; // secondi

export async function getCachedFeed(userId, page) {
  const key = `feed:${userId}:p${page}`;
  const val = await cache.get(key);
  try {
    if (val) cacheHits.inc();
    else cacheMisses.inc();
  } catch {}
  return val;
}

export async function setCachedFeed(userId, page, data) {
  const key = `feed:${userId}:p${page}`;
  await cache.set(key, data, FEED_TTL);
}

export async function invalidateFeed(userId) {
  // Chiamato quando l'utente posta/interagisce
  if (typeof redisClient.keys !== 'function') return;
  const keys = await redisClient.keys(`feed:${userId}:*`);
  if (keys.length > 0) await redisClient.del(keys);
}
