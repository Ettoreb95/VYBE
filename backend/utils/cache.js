import redisClient from '../config/redis.js';

export const get = async (key) => {
  try {
    const val = await redisClient.get(key);
    return val ? JSON.parse(val) : null;
  } catch {
    return null;
  }
};

export const set = async (key, data, ttlSeconds = 60) => {
  try {
    const payload = JSON.stringify(data);
    await redisClient.setEx(key, ttlSeconds, payload);
  } catch {}
};

export const del = async (key) => {
  try {
    await redisClient.del(key);
  } catch {}
};

export const invalidatePattern = async (pattern) => {
  try {
    // Prefer scanIterator if available (node-redis v4+)
    if (typeof redisClient.scanIterator === 'function') {
      const keys = [];
      for await (const key of redisClient.scanIterator({ MATCH: pattern, COUNT: 100 })) {
        keys.push(key);
        if (keys.length >= 1000) {
          await redisClient.del(keys.splice(0, keys.length));
        }
      }
      if (keys.length > 0) {
        await redisClient.del(keys);
      }
      return;
    }
    // Fallback: manual SCAN loop
    let cursor = '0';
    do {
      // @ts-ignore sendCommand exists on client
      const [nextCursor, found] = await redisClient.sendCommand([
        'SCAN',
        cursor,
        'MATCH',
        pattern,
        'COUNT',
        '100',
      ]);
      cursor = nextCursor;
      if (Array.isArray(found) && found.length) {
        await redisClient.del(found);
      }
    } while (cursor !== '0');
  } catch {
    // Silent fallback if Redis unavailable
  }
};

export default {
  get,
  set,
  del,
  invalidatePattern,
};
