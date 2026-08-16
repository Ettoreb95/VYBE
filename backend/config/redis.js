import { createClient } from 'redis';
import logger from '../utils/logger.js';

const useTls = String(process.env.REDIS_TLS || '').toLowerCase() === 'true';
const redisPassword = process.env.REDIS_PASSWORD || undefined;

if (process.env.NODE_ENV === 'production' && !redisPassword) {
  logger.error('[Redis] REDIS_PASSWORD non definita in production');
  throw new Error('REDIS_PASSWORD must be set in production');
}

const shouldMock =
  process.env.NODE_ENV === 'test' || String(process.env.REDIS_DISABLED).toLowerCase() === 'true';

let client;

if (shouldMock) {
  client = {
    // Minimal interface used by our code and rate-limit-redis
    get: async () => null,
    set: async () => 'OK',
    setEx: async () => 'OK',
    del: async () => 1,
    connect: async () => {},
    on: () => {},
    scanIterator: async function* () {},
    sendCommand: async (args = []) => {
      const cmd = String(args?.[0] || '').toUpperCase();
      const sub = String(args?.[1] || '').toUpperCase();
      if (cmd === 'SCAN') return ['0', []];
      if (cmd === 'SCRIPT' && sub === 'LOAD') return 'mocksha';
      if (cmd === 'EVALSHA') return [1, 15 * 60 * 1000];
      return 'OK';
    },
    isOpen: true,
    isReady: true,
  };
  logger.warn('[Redis] Mock client attivo (TEST/REDIS_DISABLED)');
} else if (process.env.REDIS_SENTINEL_HOSTS) {
  const endpoints = process.env.REDIS_SENTINEL_HOSTS.split(',')
    .map((h) => h.trim())
    .filter(Boolean)
    .map((h) => {
      const [host, portStr] = h.split(':');
      return { host, port: parseInt(portStr || '26379', 10) };
    });
  const name = process.env.REDIS_SENTINEL_NAME || 'mymaster';
  client = createClient({
    sentinel: {
      endpoints,
      name,
    },
    password: redisPassword,
  });
  logger.info(`[Redis] configurato per Sentinel (${name}) con ${endpoints.length} endpoint`);
} else {
  client = createClient({
    socket: {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379', 10),
      tls: useTls ? {} : undefined,
    },
    password: redisPassword,
  });
}

client.on?.('error', (err) => {
  logger.warn(`[Redis] connection error: ${err.message}`);
});

client.on?.('connect', () => {
  logger.info('[Redis] connected');
});

// Connessione lazy — non blocca il boot se Redis non è disponibile
if (!shouldMock) {
  client.connect().catch((err) => {
    logger.warn(`[Redis] failed to connect at startup: ${err.message}`);
  });
}

export const cache = {
  get: async (key) => {
    try {
      if (!client?.isReady) return null;
      const val = await client.get(key);
      return val ? JSON.parse(val) : null;
    } catch {
      return null;
    }
  },
  set: async (key, value, ttlSeconds = 60) => {
    try {
      if (!client?.isReady) return;
      await client.setEx(key, ttlSeconds, JSON.stringify(value));
    } catch {
      // Redis non disponibile: fail silently
    }
  },
  del: async (key) => {
    try {
      if (!client?.isReady) return;
      await client.del(key);
    } catch {}
  },
};

// Helper a basso livello (fail-open) per usi che non richiedono JSON
export async function get(key) {
  try {
    if (!client?.isReady) return null;
    return await client.get(key);
  } catch {
    return null;
  }
}

export async function setex(key, ttlSeconds, value) {
  try {
    if (!client?.isReady) return;
    await client.setEx(key, ttlSeconds, value);
  } catch {
    // ignore
  }
}

export async function del(key) {
  try {
    if (!client?.isReady) return;
    await client.del(key);
  } catch {
    // ignore
  }
}

export default client;
export const redisConnection = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379', 10),
  password: redisPassword,
  tls: useTls ? {} : undefined,
};
