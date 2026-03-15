// CommonJS setup for Jest that works with or without vm-modules
const path = require('path');
const dotenv = require('dotenv');

const envPath = path.resolve(process.cwd(), 'backend', '.env.test');
dotenv.config({ path: envPath });

process.env.NODE_ENV = process.env.NODE_ENV || 'test';

const j = global.jest || require('@jest/globals').jest;

// Early mocks (caricati PRIMA dei test e dell'ambiente)
// Prom-client: evita import di moduli nativi e teardown race
j.mock(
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

// Nodemailer: mock anticipato per evitare caricamento di __mocks__ ESM prima dell'env
j.mock(
  'nodemailer',
  () => {
    const sendMail = j.fn().mockResolvedValue({ messageId: 'mock-id' });
    const createTransport = j.fn(() => ({
      sendMail,
      verify: j.fn().mockResolvedValue(true),
    }));
    return {
      __esModule: true,
      default: { createTransport },
      createTransport,
    };
  },
  { virtual: true },
);

// Redis client app-level
j.mock('../config/redis.js', () => {
  const sendCommand = j.fn((args) => {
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
    connect: j.fn().mockResolvedValue(),
    quit: j.fn().mockResolvedValue(),
    isOpen: true,
    on: j.fn(),
    ping: j.fn().mockResolvedValue('PONG'),
    info: j.fn().mockResolvedValue('keyspace_hits:0\nkeyspace_misses:0'),
    zRangeWithScores: j.fn().mockResolvedValue([]),
    zIncrBy: j.fn().mockResolvedValue('1'),
    expire: j.fn().mockResolvedValue(1),
  };
  return {
    __esModule: true,
    default: fn,
    cache: {
      get: j.fn().mockResolvedValue(null),
      set: j.fn().mockResolvedValue(),
      del: j.fn().mockResolvedValue(),
    },
  };
});

// Flag opzionale per disabilitare rate limit durante sprint smoke
if (!process.env.DISABLE_RATE_LIMIT) process.env.DISABLE_RATE_LIMIT = 'true';
