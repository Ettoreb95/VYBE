import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { beforeAll, afterAll, afterEach, jest } from '@jest/globals';

// Mock prom-client to avoid native deps issues in CI/local
jest.mock(
  'prom-client',
  () => {
    class Registry {
      constructor() {
        this._metrics = [];
      }
      registerMetric(m) {
        this._metrics.push(m);
      }
      async metrics() {
        return this._metrics.map((m) => `# ${m.name || 'metric'}`).join('\n');
      }
    }
    class Histogram {
      constructor(opts) {
        this.name = opts?.name || 'histogram';
      }
      observe() {}
    }
    class Counter {
      constructor(opts) {
        this.name = opts?.name || 'counter';
      }
      inc() {}
    }
    class Gauge {
      constructor(opts) {
        this.name = opts?.name || 'gauge';
      }
      inc() {}
      dec() {}
    }
    return {
      __esModule: true,
      default: {
        Registry,
        collectDefaultMetrics: () => {},
        Histogram,
        Counter,
        Gauge,
      },
    };
  },
  { virtual: true },
);

// Mock Redis globally
jest.mock('../config/redis.js', () => {
  const sendCommand = jest.fn((args) => {
    try {
      const [cmd, sub] = args || [];
      const CMD = String(cmd || '').toUpperCase();
      const SUB = String(sub || '').toUpperCase();
      if (CMD === 'SCRIPT' && SUB === 'LOAD') return Promise.resolve('mocksha');
      if (CMD === 'EVALSHA') return Promise.resolve('OK');
      if (CMD === 'SET' || CMD === 'GET' || CMD === 'PTTL') return Promise.resolve('OK');
    } catch {}
    return Promise.resolve('OK');
  });
  const fn = {
    sendCommand,
    connect: jest.fn().mockResolvedValue(),
    quit: jest.fn().mockResolvedValue(),
    isOpen: true,
    on: jest.fn(),
    ping: jest.fn().mockResolvedValue('PONG'),
    info: jest.fn().mockResolvedValue('keyspace_hits:0\nkeyspace_misses:0'),
    zRangeWithScores: jest.fn().mockResolvedValue([]),
    zIncrBy: jest.fn().mockResolvedValue('1'),
    expire: jest.fn().mockResolvedValue(1),
  };
  return {
    __esModule: true,
    default: fn,
    cache: {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(),
      del: jest.fn().mockResolvedValue(),
    },
  };
});

let mongoServer;

beforeAll(async () => {
  // Only use external MONGO_URI if explicitly in CI environment or forced
  // This prevents local .env file from breaking tests when local Mongo is not running
  const useRealMongo = process.env.CI === 'true' || process.env.FORCE_REAL_MONGO === 'true';

  if (useRealMongo && process.env.MONGO_URI) {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI);
    }
  } else {
    // Local testing with MongoMemoryServer
    // We need to unset MONGO_URI if it was loaded from .env to avoid confusion
    // But we can just ignore it and use the memory server URI
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();
    // Override the process.env.MONGO_URI with the memory server URI for the application to use
    process.env.MONGO_URI = uri;
    await mongoose.connect(uri);
  }
});

afterAll(async () => {
  try {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  } catch (_) {
    // ignore teardown errors
  }
  if (mongoServer) {
    try {
      await mongoServer.stop();
    } catch (_) {}
    delete process.env.MONGO_URI;
  }
});

afterEach(async () => {
  if (mongoose.connection.readyState !== 0) {
    const collections = mongoose.connection.collections;
    for (const key in collections) {
      await collections[key].deleteMany({});
    }
  }
});

if (!process.env.JWT_SECRET) process.env.JWT_SECRET = 'test-secret';
if (!process.env.NODE_ENV) process.env.NODE_ENV = 'test';

export {};
