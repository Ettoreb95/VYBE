import client, { cache } from '../config/redis.js';

export const invalidateUserFeedCache = async (userId) => {
  try {
    const setKey = `feed_keys:${userId}`;
    const keys = await client.sMembers(setKey);
    if (Array.isArray(keys) && keys.length > 0) {
      await client.del(keys);
    }
    await client.del(setKey);
  } catch {}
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

