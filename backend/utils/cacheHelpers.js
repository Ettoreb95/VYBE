import { cache, execRedis } from '../config/redis.js';

export const invalidateUserFeedCache = async (userId) => {
  const setKey = `feed_keys:${userId}`;
  // Invalidazione best-effort: se Redis non è disponibile viene saltata e le
  // voci restano stale fino alla scadenza del TTL.
  await execRedis(
    async (c) => {
      const keys = await c.sMembers(setKey);
      if (Array.isArray(keys) && keys.length > 0) {
        await c.del(keys);
      }
      await c.del(setKey);
    },
    { label: 'feedKeys.invalidate' },
  );
};

export const invalidatePostCache = async (postId) => {
  try {
    await cache.del(`post:${postId}`);
    await cache.del(`post:${postId}:likes`);
  } catch {}
};

export const invalidateProfileCache = async (username) => {
  try {
    await cache.del(`profile:${username}`);
  } catch {}
};
