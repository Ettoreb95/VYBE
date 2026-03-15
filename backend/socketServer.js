/**
 * socketServer.js — Sprint 27: aggiunto tracking wsConnectionsActive gauge
 */
import { Server } from 'socket.io';
import { isAuth } from './middlewares/isAuth.js';
import logger from './utils/logger.js';
import { wsConnectionsActive } from './middlewares/metrics.js';

let io;

export function initSocketServer(httpServer) {
  const corsOrigins = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim())
    : ['http://localhost:5173', 'http://localhost:3000'];

  io = new Server(httpServer, {
    cors: { origin: corsOrigins, credentials: true },
    transports: ['websocket', 'polling'],
  });

  io.use(async (socket, next) => {
    try {
      const fakeReq = {
        cookies: socket.handshake.headers.cookie
          ? Object.fromEntries(
              socket.handshake.headers.cookie.split(';').map((c) => {
                const [k, ...v] = c.trim().split('=');
                return [k, v.join('=')];
              }),
            )
          : {},
        headers: socket.handshake.headers,
      };
      const fakeRes = {
        status: () => fakeRes,
        json: (data) => { next(new Error(data?.message || 'Unauthorized')); },
      };
      await isAuth(fakeReq, fakeRes, (err) => {
        if (err) return next(err);
        socket.userId = fakeReq.user?._id?.toString();
        next();
      });
    } catch (err) {
      next(new Error('Authentication error'));
    }
  });

  io.on('connection', (socket) => {
    // A3 — Incrementa gauge WebSocket
    wsConnectionsActive.inc();
    logger.info(`[WS] connect userId=${socket.userId} socketId=${socket.id}`);

    socket.on('join_room', (roomId) => {
      socket.join(roomId);
    });

    socket.on('leave_room', (roomId) => {
      socket.leave(roomId);
    });

    socket.on('disconnect', () => {
      // A3 — Decrementa gauge
      wsConnectionsActive.dec();
      logger.info(`[WS] disconnect userId=${socket.userId} socketId=${socket.id}`);
    });
  });

  return io;
}

export function getIO() {
  if (!io) throw new Error('Socket.IO not initialized');
  return io;
}

export default { initSocketServer, getIO };
