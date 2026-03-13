import logger from '../utils/logger.js';
import { userSocketMap, getOnlineFollowers } from './presenceHandler.js';
import { registerMessageHandlers } from './messageHandler.js';
import { registerNotificationHandlers } from './notificationHandler.js';

export const registerConnectionHandlers = (io) => {
  io.on('connection', (socket) => {
    const userId = socket.userId;
    logger.info(`User connected: ${userId} (Socket ID: ${socket.id})`);

    // Track socket for user
    if (!userSocketMap.has(userId)) {
      userSocketMap.set(userId, new Set());
    }
    userSocketMap.get(userId).add(socket.id);

    // Join personal room
    socket.join(userId);

    (async () => {
      try {
        const onlineIds = await getOnlineFollowers(userId);
        socket.emit('getOnlineUsers', onlineIds);
      } catch (e) {
        logger.error('getOnlineUsers emit error', { error: e });
      }
    })();

    // Register feature handlers
    registerMessageHandlers(socket, io, userId);
    registerNotificationHandlers(socket, io, userId);

    socket.on('disconnect', () => {
      logger.info(`User disconnected: ${userId} (Socket ID: ${socket.id})`);
      const userSockets = userSocketMap.get(userId);
      if (userSockets) {
        userSockets.delete(socket.id);
        if (userSockets.size === 0) {
          userSocketMap.delete(userId);
        }
      }
    });
  });
};

