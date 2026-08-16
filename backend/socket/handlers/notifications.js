export const registerNotificationHandlers = (socket, io, userId) => {
  socket.on('notificationRead', (payload = {}) => {
    try {
      io.to(String(userId)).emit('notificationRead', {
        ...payload,
        userId,
      });
    } catch {}
  });
};
