import redisClient, { cache } from '../config/redis.js';

const FEED_TTL = 60; // secondi

export async function getCachedFeed(userId, page) {
  const key = `feed:${userId}:p${page}`;
  return cache.get(key);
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
