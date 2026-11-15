import User from '../../models/user.model.js';
import { cache } from '../../config/redis.js';
import redisClient from '../../config/redis.js';
import logger from '../../utils/logger.js';
import { registerChatHandlers } from './chat.js';
import { registerNotificationHandlers } from './notifications.js';

const userSocketMap = new Map();

let io;

/**
 * Registra l'istanza Socket.IO usata da `getUserSocketIds`.
 * Serve ai processi che emettono senza ospitare client (es. worker BullMQ),
 * dove `registerPresenceHandlers` non viene chiamato.
 */
export const setPresenceServer = (ioInstance) => {
  io = ioInstance;
};

export const getSocketIds = (userId) => {
  const sockets = userSocketMap.get(String(userId));
  return sockets ? Array.from(sockets) : [];
};

const isRedisAdapterEnabled = () =>
  String(process.env.REDIS_SOCKET_ADAPTER || '').toLowerCase() === 'true';

export const getUserSocketIds = async (userId) => {
  const uid = String(userId);
  if (isRedisAdapterEnabled() && redisClient && typeof redisClient.sMembers === 'function') {
    try {
      const ids = await redisClient.sMembers(`user:${uid}:socket_ids`);
      if (Array.isArray(ids) && ids.length > 0) return ids;
    } catch {
      logger.warn(`[Presence] Redis sMembers failed for user ${uid}, falling back to local`);
    }
  }

  if (!io?.in) return getSocketIds(uid);

  try {
    const sockets = await io.in(uid).fetchSockets();
    return sockets.map((socket) => socket.id);
  } catch {
    return getSocketIds(uid);
  }
};

export const emitToUserRoom = (ioInstance, userId, eventName, payload) => {
  if (!ioInstance || !userId) return;
  ioInstance.to(String(userId)).emit(eventName, payload);
};

export const getOnlineFollowers = async (userId) => {
  const cacheKey = `online_followers:${userId}`;

  try {
    const cached = await cache.get(cacheKey);
    if (Array.isArray(cached)) {
      return cached;
    }
  } catch {}

  const me = await User.findById(userId).select('following');
  if (!me?.following?.length) return [];

  const visibleFollowing = await User.find({
    _id: { $in: me.following },
    $or: [{ 'privacy.profileVisibility': { $ne: 'private' } }, { followers: userId }],
  }).select('_id');

  const onlineIds = [];
  for (const followedUser of visibleFollowing) {
    const followedUserId = followedUser._id.toString();
    const socketIds = await getUserSocketIds(followedUserId);
    if (socketIds.length > 0) {
      onlineIds.push(followedUserId);
    }
  }

  try {
    await cache.set(cacheKey, onlineIds, 30);
  } catch {}

  return onlineIds;
};

export const registerPresenceHandlers = (ioInstance) => {
  io = ioInstance;

  io.on('connection', (socket) => {
    const userId = String(socket.userId);

    logger.info(`User connected: ${userId} (Socket ID: ${socket.id})`);

    if (!userSocketMap.has(userId)) {
      userSocketMap.set(userId, new Set());
    }
    userSocketMap.get(userId).add(socket.id);

    socket.join(userId);

    void (async () => {
      try {
        const onlineIds = await getOnlineFollowers(userId);
        socket.emit('getOnlineUsers', onlineIds);
      } catch (err) {
        logger.error('getOnlineUsers emit error', { error: err });
      }
    })();

    registerChatHandlers(socket, io, userId);
    registerNotificationHandlers(socket, io, userId);

    socket.on('disconnect', () => {
      logger.info(`User disconnected: ${userId} (Socket ID: ${socket.id})`);

      const userSockets = userSocketMap.get(userId);
      if (!userSockets) return;

      userSockets.delete(socket.id);
      if (userSockets.size === 0) {
        userSocketMap.delete(userId);
      }
    });
  });
};

export { userSocketMap };
