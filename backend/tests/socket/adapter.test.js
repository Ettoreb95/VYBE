import express from 'express';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { createServer } from 'http';

const createMockIoInstance = (clientsCount = 0) => ({
  engine: { clientsCount },
  use: jest.fn(),
  on: jest.fn(),
  adapter: jest.fn(),
  to: jest.fn(() => ({ emit: jest.fn() })),
  in: jest.fn(() => ({ fetchSockets: jest.fn().mockResolvedValue([]) })),
  of: jest.fn(() => ({ sockets: new Map() })),
});

const createMockRedisClient = (connectImpl) => ({
  connect: jest.fn(connectImpl),
  quit: jest.fn().mockResolvedValue(undefined),
  disconnect: jest.fn(),
  on: jest.fn(),
  isOpen: true,
});

describe('Socket adapter integration', () => {
  let originalEnv;

  beforeEach(() => {
    originalEnv = { ...process.env };
    jest.useRealTimers();
    jest.resetModules();
    jest.clearAllMocks();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    jest.useRealTimers();
    jest.resetModules();
    jest.clearAllMocks();
  });

  it('initializes the Redis adapter from REDIS_URL', async () => {
    process.env.REDIS_URL = 'redis://localhost:6379';

    const mockIo = createMockIoInstance(4);
    const adapterImpl = { name: 'redis-adapter' };
    const pubClient = createMockRedisClient(async () => undefined);
    const subClient = createMockRedisClient(async () => undefined);
    const createClient = jest.fn().mockReturnValueOnce(pubClient).mockReturnValueOnce(subClient);

    jest.unstable_mockModule('socket.io', () => ({
      Server: jest.fn().mockImplementation(() => mockIo),
    }));
    jest.unstable_mockModule('@socket.io/redis-adapter', () => ({
      createAdapter: jest.fn(() => adapterImpl),
    }));
    jest.unstable_mockModule('redis', () => ({
      createClient,
    }));
    jest.unstable_mockModule('../config/redis.js', () => ({
      __esModule: true,
      default: {
        duplicate: jest.fn(),
        isOpen: true,
        on: jest.fn(),
      },
      cache: { get: jest.fn(), set: jest.fn(), del: jest.fn() },
      // Richiesti dalla catena di import di socket/index.js (tokenBlacklist).
      execRedis: jest.fn().mockResolvedValue({ ok: false, reason: 'not-ready' }),
      getOrThrow: jest.fn().mockResolvedValue(null),
      RedisUnavailableError: class RedisUnavailableError extends Error {},
    }));
    jest.unstable_mockModule('../middlewares/metrics.js', () => ({
      wsConnectionsActive: { inc: jest.fn(), dec: jest.fn() },
    }));

    const { getSocketHealth, initSocketServer } = await import('../../socket/index.js');
    const httpServer = createServer();

    await initSocketServer(httpServer);

    expect(createClient).toHaveBeenCalledWith({
      url: 'redis://localhost:6379',
      socket: { reconnectStrategy: false },
    });
    expect(mockIo.adapter).toHaveBeenCalledWith(adapterImpl);
    expect(getSocketHealth()).toEqual({
      adapter: expect.objectContaining({
        enabled: true,
        configured: true,
        connected: true,
        status: 'connected',
        attempts: 1,
        lastError: null,
      }),
      clients: {
        connected: 4,
      },
    });
  });

  it('retries adapter connection failures with exponential backoff', async () => {
    jest.useFakeTimers();
    process.env.REDIS_URL = 'redis://localhost:6379';

    const mockIo = createMockIoInstance(0);
    const adapterImpl = { name: 'redis-adapter' };
    const connectFailures = [
      createMockRedisClient(async () => {
        throw new Error('attempt-1-failed');
      }),
      createMockRedisClient(async () => {
        throw new Error('attempt-1-failed');
      }),
      createMockRedisClient(async () => {
        throw new Error('attempt-2-failed');
      }),
      createMockRedisClient(async () => {
        throw new Error('attempt-2-failed');
      }),
      createMockRedisClient(async () => undefined),
      createMockRedisClient(async () => undefined),
    ];
    const createClient = jest.fn(() => connectFailures.shift());
    const setTimeoutSpy = jest.spyOn(global, 'setTimeout');

    jest.unstable_mockModule('socket.io', () => ({
      Server: jest.fn().mockImplementation(() => mockIo),
    }));
    jest.unstable_mockModule('@socket.io/redis-adapter', () => ({
      createAdapter: jest.fn(() => adapterImpl),
    }));
    jest.unstable_mockModule('redis', () => ({
      createClient,
    }));
    jest.unstable_mockModule('../config/redis.js', () => ({
      __esModule: true,
      default: {
        duplicate: jest.fn(),
        isOpen: true,
        on: jest.fn(),
      },
      cache: { get: jest.fn(), set: jest.fn(), del: jest.fn() },
      // Richiesti dalla catena di import di socket/index.js (tokenBlacklist).
      execRedis: jest.fn().mockResolvedValue({ ok: false, reason: 'not-ready' }),
      getOrThrow: jest.fn().mockResolvedValue(null),
      RedisUnavailableError: class RedisUnavailableError extends Error {},
    }));
    jest.unstable_mockModule('../middlewares/metrics.js', () => ({
      wsConnectionsActive: { inc: jest.fn(), dec: jest.fn() },
    }));

    const { getSocketHealth, initSocketServer } = await import('../../socket/index.js');
    const httpServer = createServer();

    await initSocketServer(httpServer);
    expect(getSocketHealth().adapter).toEqual(
      expect.objectContaining({
        status: 'retrying',
        attempts: 1,
        lastError: 'attempt-1-failed',
        nextRetryDelayMs: 1000,
      }),
    );

    await jest.advanceTimersByTimeAsync(1000);
    expect(getSocketHealth().adapter).toEqual(
      expect.objectContaining({
        status: 'retrying',
        attempts: 2,
        lastError: 'attempt-2-failed',
        nextRetryDelayMs: 2000,
      }),
    );

    await jest.advanceTimersByTimeAsync(2000);
    expect(mockIo.adapter).toHaveBeenCalledWith(adapterImpl);
    expect(getSocketHealth().adapter).toEqual(
      expect.objectContaining({
        status: 'connected',
        connected: true,
        attempts: 3,
        lastError: null,
        nextRetryDelayMs: null,
      }),
    );
    expect(setTimeoutSpy).toHaveBeenNthCalledWith(1, expect.any(Function), 1000);
    expect(setTimeoutSpy).toHaveBeenNthCalledWith(2, expect.any(Function), 2000);
  });

  it('reports adapter status and connected client count on /health/socket', async () => {
    process.env.REDIS_URL = 'redis://localhost:6379';

    const mockIo = createMockIoInstance(7);
    const adapterImpl = { name: 'redis-adapter' };
    const pubClient = createMockRedisClient(async () => undefined);
    const subClient = createMockRedisClient(async () => undefined);
    const createClient = jest.fn().mockReturnValueOnce(pubClient).mockReturnValueOnce(subClient);

    jest.unstable_mockModule('socket.io', () => ({
      Server: jest.fn().mockImplementation(() => mockIo),
    }));
    jest.unstable_mockModule('@socket.io/redis-adapter', () => ({
      createAdapter: jest.fn(() => adapterImpl),
    }));
    jest.unstable_mockModule('redis', () => ({
      createClient,
    }));
    jest.unstable_mockModule('../config/redis.js', () => ({
      __esModule: true,
      default: {
        isOpen: true,
        ping: jest.fn().mockResolvedValue('PONG'),
        connect: jest.fn().mockResolvedValue(undefined),
      },
      cache: { get: jest.fn(), set: jest.fn(), del: jest.fn() },
      // Richiesti dalla catena di import di socket/index.js (tokenBlacklist).
      execRedis: jest.fn().mockResolvedValue({ ok: false, reason: 'not-ready' }),
      getOrThrow: jest.fn().mockResolvedValue(null),
      RedisUnavailableError: class RedisUnavailableError extends Error {},
    }));
    jest.unstable_mockModule('../middlewares/metrics.js', () => ({
      wsConnectionsActive: { inc: jest.fn(), dec: jest.fn() },
    }));
    jest.unstable_mockModule('../middlewares/rateLimiter.js', () => ({
      globalLimiter: (req, res, next) => next(),
    }));

    jest.useRealTimers();
    if (typeof globalThis.setTimeout === 'undefined') {
      const timers = await import('node:timers');
      Object.assign(globalThis, {
        setTimeout: timers.setTimeout,
        clearTimeout: timers.clearTimeout,
        setInterval: timers.setInterval,
        clearInterval: timers.clearInterval,
        setImmediate: timers.setImmediate,
        clearImmediate: timers.clearImmediate,
      });
    }

    const { initSocketServer } = await import('../../socket/index.js');
    const { default: healthRoutes } = await import('../../routes/health.routes.js');
    const httpServer = createServer();

    await initSocketServer(httpServer);

    const app = express();
    app.use('/api/v1/health', healthRoutes);

    const response = await request(app).get('/api/v1/health/socket');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      message: 'Socket health retrieved successfully',
      data: {
        adapter: expect.objectContaining({
          enabled: true,
          connected: true,
          status: 'connected',
        }),
        clients: {
          connected: 7,
        },
      },
    });
  });
});
