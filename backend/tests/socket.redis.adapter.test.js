import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { createServer } from 'http';
jest.mock('socket.io');
jest.mock('@socket.io/redis-adapter');

describe('Socket.IO Redis adapter (feature-flagged)', () => {
  let originalEnv;

  beforeEach(() => {
    originalEnv = { ...process.env };
    jest.resetModules();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    jest.resetModules();
    jest.clearAllMocks();
  });

  it('enables redis adapter when REDIS_SOCKET_ADAPTER=true', async () => {
    process.env.REDIS_SOCKET_ADAPTER = 'true';

    const mockAdapterImpl = jest.fn();
    const mockIoInstance = { adapter: jest.fn(), use: jest.fn(), on: jest.fn() };

    jest.unstable_mockModule('socket.io', () => ({
      Server: jest.fn().mockImplementation(() => mockIoInstance),
    }));
    jest.unstable_mockModule('@socket.io/redis-adapter', () => ({
      createAdapter: jest.fn(() => mockAdapterImpl),
    }));
    jest.unstable_mockModule('../config/redis.js', () => {
      const dup = {
        connect: jest.fn().mockResolvedValue(undefined),
        on: jest.fn(),
        quit: jest.fn().mockResolvedValue(undefined),
      };
      return {
        default: {
          duplicate: jest.fn(() => dup),
        },
        cache: {
          get: jest.fn(),
          set: jest.fn(),
          del: jest.fn(),
        },
        // Richiesti dalla catena di import di socketServer/index (tokenBlacklist).
        execRedis: jest.fn().mockResolvedValue({ ok: false, reason: 'not-ready' }),
        getOrThrow: jest.fn().mockResolvedValue(null),
        RedisUnavailableError: class RedisUnavailableError extends Error {},
      };
    });

    const { initSocketServer } = await import('../socketServer.js');
    const httpServer = createServer();
    const io = await initSocketServer(httpServer);
    expect(io).toBeDefined();
    expect(mockIoInstance.adapter).toHaveBeenCalledWith(mockAdapterImpl);
    io.close?.();
    httpServer.close?.();
  });

  it('does not enable redis adapter when REDIS_SOCKET_ADAPTER!=true', async () => {
    delete process.env.REDIS_SOCKET_ADAPTER;

    const mockIoInstance = { adapter: jest.fn(), use: jest.fn(), on: jest.fn() };
    jest.unstable_mockModule('socket.io', () => ({
      Server: jest.fn().mockImplementation(() => mockIoInstance),
    }));
    // Ensure no accidental adapter call
    jest.unstable_mockModule('@socket.io/redis-adapter', () => ({
      createAdapter: jest.fn(() => ({})),
    }));
    jest.unstable_mockModule('../config/redis.js', () => {
      const dup = {
        connect: jest.fn().mockResolvedValue(undefined),
        on: jest.fn(),
        quit: jest.fn().mockResolvedValue(undefined),
      };
      return {
        default: {
          duplicate: jest.fn(() => dup),
        },
        cache: {
          get: jest.fn(),
          set: jest.fn(),
          del: jest.fn(),
        },
        // Richiesti dalla catena di import di socketServer/index (tokenBlacklist).
        execRedis: jest.fn().mockResolvedValue({ ok: false, reason: 'not-ready' }),
        getOrThrow: jest.fn().mockResolvedValue(null),
        RedisUnavailableError: class RedisUnavailableError extends Error {},
      };
    });

    const { initSocketServer } = await import('../socketServer.js');
    const httpServer = createServer();
    const io = await initSocketServer(httpServer);
    expect(io).toBeDefined();
    expect(mockIoInstance.adapter).not.toHaveBeenCalled();
    io.close?.();
    httpServer.close?.();
  });

  it('getUserSocketIds reads from Redis when enabled, else falls back to map', async () => {
    // Enabled branch
    process.env.REDIS_SOCKET_ADAPTER = 'true';
    jest.resetModules();
    const sMembers = jest.fn().mockResolvedValue(['s1', 's2']);
    jest.unstable_mockModule('../config/redis.js', () => ({
      default: { sMembers },
      cache: { get: jest.fn(), set: jest.fn(), del: jest.fn() },
      execRedis: jest.fn().mockResolvedValue({ ok: false, reason: 'not-ready' }),
      getOrThrow: jest.fn().mockResolvedValue(null),
      RedisUnavailableError: class RedisUnavailableError extends Error {},
    }));
    const { getUserSocketIds, userSocketMap } =
      await import('../socketHandlers/presenceHandler.js');
    userSocketMap.set('u1', new Set(['local1']));
    const idsRedis = await getUserSocketIds('u1');
    expect(idsRedis).toEqual(['s1', 's2']);

    // Disabled branch
    process.env.REDIS_SOCKET_ADAPTER = 'false';
    jest.resetModules();
    const { getUserSocketIds: getIds2, userSocketMap: map2 } =
      await import('../socketHandlers/presenceHandler.js');
    map2.set('u2', new Set(['localA', 'localB']));
    const idsLocal = await getIds2('u2');
    expect(idsLocal.sort()).toEqual(['localA', 'localB'].sort());
  });
});
