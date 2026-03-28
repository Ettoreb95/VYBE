import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import jwt from 'jsonwebtoken';
import client, { cache } from './config/redis.js';
import logger from './utils/logger.js';
import { wsConnectionsActive } from './middlewares/metrics.js';

const parseCookies = (cookieHeader) => {
  const out = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return out;
  for (const part of cookieHeader.split(';')) {
    const [rawName, ...rest] = part.split('=');
    const name = rawName?.trim();
    if (!name) continue;
    out[name] = rest.join('=').trim();
  }
  return out;
};

export let io;

export async function initSocketServer(httpServer) {
  const corsOrigin = (process.env.CORS_ORIGIN || '').trim() || 'http://localhost:5173';

  io = new Server(httpServer, {
    cors: {
      origin: corsOrigin,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
      credentials: true,
    },
  });

  if (process.env.REDIS_SOCKET_ADAPTER === 'true') {
    let pubClient;
    let subClient;
    try {
      pubClient = client.duplicate();
      subClient = client.duplicate();

      pubClient.on?.('error', (err) => {
        logger.error(`[Socket.IO] Redis pubClient error: ${err?.message || err}`);
      });
      subClient.on?.('error', (err) => {
        logger.error(`[Socket.IO] Redis subClient error: ${err?.message || err}`);
      });

      await pubClient.connect();
      await subClient.connect();
      io.adapter(createAdapter(pubClient, subClient));
      logger.info('[Socket.IO] Redis adapter enabled');

      const shutdown = async () => {
        try {
          await Promise.allSettled([pubClient?.quit?.(), subClient?.quit?.()]);
        } catch {}
      };
      process.on('SIGINT', shutdown);
      process.on('SIGTERM', shutdown);
    } catch (err) {
      logger.warn(`[Socket.IO] Redis adapter unavailable: ${err?.message || err}`);
    }
  }

  io.use(async (socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers?.cookie);
      const token = cookies['access-token'];
      if (!token) return next(new Error('Authentication token missing'));

      const secret = process.env.JWT_ACCESS_SECRET;
      if (!secret) return next(new Error('Server misconfiguration'));

      try {
        const isBlacklisted = await cache.get(`blacklist:${token}`);
        if (isBlacklisted) return next(new Error('Token revoked'));
      } catch {
        logger.warn('[Socket.IO] Redis check failed during auth');
      }

      const decoded = jwt.verify(token, secret);
      if (!decoded?.userId) return next(new Error('Invalid token structure'));
      socket.userId = String(decoded.userId);
      next();
    } catch (err) {
      next(new Error(err?.message || 'Authentication error'));
    }
  });

  io.on('connection', (socket) => {
    wsConnectionsActive.inc();
    socket.on('disconnect', () => {
      wsConnectionsActive.dec();
    });
  });

  return io;
}

export { io as default };
