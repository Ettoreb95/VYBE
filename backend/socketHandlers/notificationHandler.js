import { getSocketIds } from './presenceHandler.js';

export const registerNotificationHandlers = (socket, io, userId) => {
  socket.on('notificationRead', (payload = {}) => {
    try {
      const myTargets = getSocketIds(userId);
      for (const sid of myTargets) {
        io.to(sid).emit('notificationRead', {
          ...payload,
          userId,
        });
      }
    } catch (_) {}
  });
};

