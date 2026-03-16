import { Server } from 'socket.io';
import { isAuth } from './middlewares/isAuth.js';
import logger from './utils/logger.js';
import { wsConnectionsActive } from './middlewares/metrics.js';

// Helper to parse cookies from header
const parseCookies = (cookieHeader) => {
  const list = {};
  if (!cookieHeader) return list;
  cookieHeader.split(';').forEach((cookie) => {
    const [rawName, ...rest] = cookie.split('=');
    const name = rawName?.trim();
    if (!name) return;
    const value = rest.join('=').trim();
    if (!value) return;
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
        json: (data) => {
          next(new Error(data?.message || 'Unauthorized'));
        },
      };
      await isAuth(fakeReq, fakeRes, (err) => {
        if (err) return next(err);
        socket.userId = fakeReq.user?._id?.toString();
        next();
      });
    } catch (_) {
      next(new Error('Authentication error'));
    }
  });

export let io;

export async function initSocketServer(httpServer) {
  const corsOrigins = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim())
    : ['http://localhost:5173', 'http://localhost:3000'];

  io = new Server(httpServer, {
    cors: {
      origin: corsOrigins,
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  app.set('io', io);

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
    } catch (err) {
      logger.warn(`[Socket.IO] Redis adapter unavailable: ${err?.message || err}`);
    }
    const shutdown = async () => {
      try {
        await Promise.allSettled([pubClient?.quit?.(), subClient?.quit?.()]);
      } catch (_) {}
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  }

  io.use(async (socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers.cookie);
      const token = cookies.access_token;
      if (!token) {
        return next(new Error('Authentication error: Token missing'));
      }
      const secret = process.env.JWT_ACCESS_SECRET;
      if (!secret) {
        return next(new Error('Authentication error: Server misconfiguration'));
      }
      const decoded = jwt.verify(token, secret);
      if (!decoded || !decoded.userId) {
        return next(new Error('Authentication error: Invalid token'));
      }
      try {
        const { cache } = await import('./config/redis.js');
        const isBlacklisted = await cache.get(`blacklist:${token}`);
        if (isBlacklisted) {
          return next(new Error('Token revoked'));
        }
      } catch (_) {
        logger.warn('[Socket.IO] Redis check failed during auth');
      }
      socket.userId = decoded.userId;
      next();
    } catch (error) {
      logger.error('Socket Auth Error:', error.message);
      next(new Error('Authentication error: Invalid or expired token'));
    }
  });

  return io;
}

export { io as default };
