import User from '../models/user.model.js';
import client, { cache } from '../config/redis.js';

// Map<userId, Set<socketId>> to support multi-device presence
const userSocketMap = new Map();

export const getSocketIds = (userId) => {
  const sockets = userSocketMap.get(userId);
  return sockets ? Array.from(sockets) : [];
};

export const getUserSocketIds = async (userId) => {
  if (process.env.REDIS_SOCKET_ADAPTER === 'true') {
    try {
      const ids = await client.sMembers?.(`userSockets:${userId}`);
      if (Array.isArray(ids)) return ids;
    } catch {}
  }
  return getSocketIds(userId);
};

export const getOnlineFollowers = async (userId) => {
  const key = `online_followers:${userId}`;
  try {
    const cached = await cache.get(key);
    if (Array.isArray(cached)) {
      return cached;
    }
  } catch {}

  const me = await User.findById(userId).select('following');
  if (!me || !me.following || me.following.length === 0) return [];

  const visibleFollowing = await User.find({
    _id: { $in: me.following },
    $or: [{ 'privacy.profileVisibility': { $ne: 'private' } }, { followers: userId }],
  }).select('_id');

  const onlineIds = [];
  for (const u of visibleFollowing) {
    const id = u._id.toString();
    if (userSocketMap.has(id)) onlineIds.push(id);
  }
  try {
    await cache.set(key, onlineIds, 30);
  } catch {}
  return onlineIds;
};

export { userSocketMap };
