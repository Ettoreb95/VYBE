import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { createClient } from 'redis';
import jwt from 'jsonwebtoken';
import { cache } from '../config/redis.js';
import redisClient from '../config/redis.js';
import { isRevoked } from '../services/tokenBlacklist.js';
import logger from '../utils/logger.js';
import { wsConnectionsActive } from '../middlewares/metrics.js';
import { registerPresenceHandlers, setPresenceServer } from './handlers/presence.js';

const DEFAULT_CORS_ORIGIN = 'http://localhost:5173,http://localhost:5174';
const DEFAULT_RETRY_BASE_MS = 1000;
const DEFAULT_RETRY_MAX_MS = 30000;

export let io;

const adapterState = {
  enabled: false,
  configured: false,
  connected: false,
  status: 'disabled',
  attempts: 0,
  nextRetryDelayMs: null,
  nextRetryAt: null,
  lastConnectedAt: null,
  lastError: null,
  redisUrl: null,
};

let pubClient;
let subClient;
let reconnectTimer;
let shutdownHandlersRegistered = false;
let shuttingDown = false;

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

const getAllowedOrigins = () => {
  const corsOriginRaw = (process.env.CORS_ORIGIN || '').trim() || DEFAULT_CORS_ORIGIN;

  return corsOriginRaw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
};

const createSocketServerOptions = () => {
  const allowedOrigins = getAllowedOrigins();

  return {
    cors: {
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (allowedOrigins.includes(origin)) return callback(null, true);
        if (
          process.env.NODE_ENV !== 'production' &&
          (/^https?:\/\/localhost:\d+$/i.test(origin) ||
            /^https?:\/\/127\.0\.0\.1:\d+$/i.test(origin) ||
            /^https?:\/\/0\.0\.0\.0:\d+$/i.test(origin) ||
            /^https?:\/\/10\.\d{1,3}\.\d{1,3}\.\d{1,3}:\d+$/i.test(origin) ||
            /^https?:\/\/192\.168\.\d{1,3}\.\d{1,3}:\d+$/i.test(origin) ||
            /^https?:\/\/172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}:\d+$/i.test(origin))
        ) {
          return callback(null, true);
        }
        if (
          process.env.NODE_ENV !== 'production' &&
          /^https?:\/\/([a-z0-9-]+\.)*onrender\.com$/i.test(origin)
        ) {
          return callback(null, true);
        }
        return callback(new Error('CORS not allowed'), false);
      },
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
      credentials: true,
    },
  };
};

const getRetryBaseMs = () => {
  const parsed = Number(process.env.SOCKET_REDIS_RETRY_BASE_MS || DEFAULT_RETRY_BASE_MS);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_RETRY_BASE_MS;
};

const getRetryMaxMs = () => {
  const parsed = Number(process.env.SOCKET_REDIS_RETRY_MAX_MS || DEFAULT_RETRY_MAX_MS);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_RETRY_MAX_MS;
};

const getRetryDelayMs = (attempt) => {
  const exponent = Math.max(0, attempt - 1);
  return Math.min(getRetryBaseMs() * 2 ** exponent, getRetryMaxMs());
};

const clearReconnectTimer = () => {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = undefined;
  }
};

const updateAdapterState = (patch = {}) => {
  Object.assign(adapterState, patch);
};

const getRedisUrl = () => {
  const redisUrl = String(process.env.REDIS_URL || '').trim();
  return redisUrl || null;
};

const shouldEnableRedisAdapter = () => {
  const redisUrl = getRedisUrl();
  const flag = String(process.env.REDIS_SOCKET_ADAPTER || '');
  if (flag.toLowerCase() === 'true') return true;
  return Boolean(redisUrl) && flag !== 'false';
};

const createRedisAdapterClient = (redisUrl) =>
  createClient({
    url: redisUrl,
    socket: {
      reconnectStrategy: false,
    },
  });

const closeRedisAdapterClients = async () => {
  const clients = [pubClient, subClient].filter(Boolean);
  pubClient = undefined;
  subClient = undefined;

  await Promise.allSettled(
    clients.map(async (clientInstance) => {
      try {
        if (clientInstance.isOpen) {
          await clientInstance.quit();
        }
      } catch {
        try {
          await clientInstance.disconnect?.();
        } catch {}
      }
    }),
  );
};

const scheduleRedisAdapterReconnect = (ioInstance, reason) => {
  if (!adapterState.enabled || shuttingDown || reconnectTimer) return;

  const delay = getRetryDelayMs(adapterState.attempts || 1);
  const nextRetryAt = new Date(Date.now() + delay).toISOString();

  updateAdapterState({
    connected: false,
    status: 'retrying',
    nextRetryDelayMs: delay,
    nextRetryAt,
  });

  logger.warn(
    `[Socket.IO] Redis adapter reconnect scheduled in ${delay}ms (${reason || 'unknown reason'})`,
  );

  reconnectTimer = setTimeout(() => {
    reconnectTimer = undefined;
    connectRedisAdapter(ioInstance).catch((err) => {
      logger.warn(`[Socket.IO] Redis adapter reconnect failed: ${err?.message || err}`);
    });
  }, delay);
};

const bindRedisAdapterClientEvents = (ioInstance, clientInstance, role) => {
  clientInstance.on?.('error', (err) => {
    updateAdapterState({
      connected: false,
      status: adapterState.enabled ? 'degraded' : adapterState.status,
      lastError: err?.message || String(err),
    });
    logger.warn(`[Socket.IO] Redis ${role} client error: ${err?.message || err}`);
  });

  clientInstance.on?.('end', () => {
    updateAdapterState({
      connected: false,
      status: adapterState.enabled ? 'degraded' : adapterState.status,
    });
    logger.warn(`[Socket.IO] Redis ${role} client disconnected`);
    scheduleRedisAdapterReconnect(ioInstance, `${role} client disconnected`);
  });
};

async function connectRedisAdapter(ioInstance) {
  if (!adapterState.enabled || shuttingDown) return;

  clearReconnectTimer();
  await closeRedisAdapterClients();

  const redisUrl = adapterState.redisUrl || getRedisUrl();

  updateAdapterState({
    status: 'connecting',
    connected: false,
    redisUrl,
    attempts: adapterState.attempts + 1,
    nextRetryDelayMs: null,
    nextRetryAt: null,
  });

  if (redisUrl) {
    pubClient = createRedisAdapterClient(redisUrl);
    subClient = createRedisAdapterClient(redisUrl);
  } else if (redisClient && typeof redisClient.duplicate === 'function') {
    pubClient = redisClient.duplicate();
    subClient = redisClient.duplicate();
  } else {
    updateAdapterState({
      connected: false,
      status: 'disabled',
      lastError: 'No REDIS_URL and no duplicate-capable redis client available',
    });
    logger.warn('[Socket.IO] Redis adapter could not be initialized: no Redis client available');
    return;
  }

  bindRedisAdapterClientEvents(ioInstance, pubClient, 'pub');
  bindRedisAdapterClientEvents(ioInstance, subClient, 'sub');

  try {
    await Promise.all([
      typeof pubClient.connect === 'function' ? pubClient.connect() : Promise.resolve(),
      typeof subClient.connect === 'function' ? subClient.connect() : Promise.resolve(),
    ]);
    ioInstance.adapter(createAdapter(pubClient, subClient));

    updateAdapterState({
      connected: true,
      status: 'connected',
      lastConnectedAt: new Date().toISOString(),
      lastError: null,
      nextRetryDelayMs: null,
      nextRetryAt: null,
    });

    logger.info('[Socket.IO] Redis adapter enabled');
  } catch (err) {
    updateAdapterState({
      connected: false,
      status: 'retrying',
      lastError: err?.message || String(err),
    });
    logger.warn(`[Socket.IO] Redis adapter unavailable: ${err?.message || err}`);
    await closeRedisAdapterClients();
    scheduleRedisAdapterReconnect(ioInstance, err?.message || 'initial connection failed');
  }
}

const registerRedisAdapterShutdown = () => {
  if (shutdownHandlersRegistered) return;
  shutdownHandlersRegistered = true;

  const shutdown = async () => {
    shuttingDown = true;
    clearReconnectTimer();
    await closeRedisAdapterClients();
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
};

const setupRedisAdapter = async (ioInstance) => {
  const redisUrl = getRedisUrl();
  const enabled = shouldEnableRedisAdapter();

  updateAdapterState({
    enabled,
    configured: Boolean(redisUrl),
    connected: false,
    status: enabled ? 'connecting' : redisUrl ? 'disabled' : 'not_configured',
    attempts: 0,
    nextRetryDelayMs: null,
    nextRetryAt: null,
    lastConnectedAt: null,
    lastError: null,
    redisUrl,
  });

  if (!enabled) {
    if (redisUrl) {
      logger.info('[Socket.IO] Redis adapter explicitly disabled');
    } else {
      logger.info('[Socket.IO] Redis adapter disabled: REDIS_URL not configured');
    }
    return;
  }

  registerRedisAdapterShutdown();
  await connectRedisAdapter(ioInstance);
};

const registerSocketAuth = (ioInstance) => {
  ioInstance.use(async (socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers?.cookie);
      const token = cookies.token || cookies['access-token'];
      if (!token) return next(new Error('Token missing'));

      const secret = process.env.JWT_ACCESS_SECRET;
      if (!secret) return next(new Error('Server misconfiguration'));

      let decoded;
      try {
        decoded = jwt.verify(token, secret);
      } catch (err) {
        return next(
          new Error(err?.name === 'TokenExpiredError' ? 'Token expired' : 'Invalid token'),
        );
      }
      if (!decoded?.userId) return next(new Error('Invalid token structure'));

      // Revoca: chiave JTI (allineata a tokenBlacklist) con fallback legacy per-token.
      let revoked = false;
      try {
        revoked = await isRevoked(decoded.jti);
        if (!revoked) {
          const legacyRevoked = await cache.get(`blacklist:${token}`);
          revoked = Boolean(legacyRevoked);
        }
      } catch {
        logger.warn('[Socket.IO] Redis check failed during auth');
      }
      if (revoked) return next(new Error('Token revoked'));

      socket.userId = String(decoded.userId);
      next();
    } catch (err) {
      next(new Error(err?.message || 'Authentication error'));
    }
  });
};

const registerMetricsHandlers = (ioInstance) => {
  ioInstance.on('connection', (socket) => {
    wsConnectionsActive.inc();
    socket.on('disconnect', () => {
      wsConnectionsActive.dec();
    });
  });
};

const getConnectedClientsCount = (ioInstance = io) => {
  if (!ioInstance) return 0;
  if (typeof ioInstance.engine?.clientsCount === 'number') return ioInstance.engine.clientsCount;
  if (ioInstance.of?.('/').sockets instanceof Map) return ioInstance.of('/').sockets.size;
  return 0;
};

export const getSocketHealth = () => ({
  adapter: {
    enabled: adapterState.enabled,
    configured: adapterState.configured,
    connected: adapterState.connected,
    status: adapterState.status,
    attempts: adapterState.attempts,
    nextRetryDelayMs: adapterState.nextRetryDelayMs,
    nextRetryAt: adapterState.nextRetryAt,
    lastConnectedAt: adapterState.lastConnectedAt,
    lastError: adapterState.lastError,
  },
  clients: {
    connected: getConnectedClientsCount(),
  },
});

export async function initSocketServer(httpServer) {
  shuttingDown = false;
  io = new Server(httpServer, createSocketServerOptions());

  registerSocketAuth(io);
  registerMetricsHandlers(io);
  registerPresenceHandlers(io);
  await setupRedisAdapter(io);

  return io;
}

/**
 * Emitter standalone per processi che NON ospitano client Socket.IO
 * (es. il worker BullMQ delle notifiche).
 *
 * Crea un'istanza Socket.IO senza server HTTP e vi applica lo stesso adapter
 * Redis usato dal processo API. In questo modo `io.to(room).emit(...)` pubblica
 * sul canale Redis dell'adapter e vengono i nodi che ospitano realmente i
 * socket (il processo API) a consegnare l'evento ai browser connessi.
 * `getUserSocketIds` funziona cross-process grazie al meccanismo di
 * request/response dell'adapter.
 *
 * Nota: `Server#close()` non è utilizzabile senza server HTTP (dereferenzia
 * `this.engine`); la chiusura passa da `closeSocketEmitter`.
 */
export async function initSocketEmitter() {
  shuttingDown = false;
  io = new Server({ serveClient: false });
  setPresenceServer(io);
  await setupRedisAdapter(io);
  return io;
}

/** Chiude l'emitter standalone e le connessioni pub/sub dell'adapter. */
export async function closeSocketEmitter() {
  shuttingDown = true;
  clearReconnectTimer();

  const instance = io;
  io = undefined;

  if (instance) {
    try {
      // Chiude solo la subscription dell'adapter: `instance.close()` richiede
      // un server HTTP e solleverebbe TypeError su un emitter standalone.
      instance.of('/').adapter.close();
    } catch {}
    try {
      instance.removeAllListeners();
    } catch {}
  }

  await closeRedisAdapterClients();
}

export { io as default };
