import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { jest } from '@jest/globals';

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
    redisConnection: {},
  };
});

await jest.unstable_mockModule('../services/auth/emailProvider.js', () => ({
  __esModule: true,
  createEmailProvider: jest.fn(() => ({
    send: jest.fn().mockResolvedValue(undefined),
  })),
  detectEmailProvider: jest.fn(() => 'smtp'),
}));

await jest.unstable_mockModule('../services/auth/email.service.js', () => ({
  __esModule: true,
  sendConfirmationEmail: jest.fn().mockResolvedValue(undefined),
  sendVerificationEmail: jest.fn().mockResolvedValue(undefined),
  sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
  sendPasswordReset: jest.fn().mockResolvedValue(undefined),
  sendPasswordChangedNotify: jest.fn().mockResolvedValue(undefined),
  sendOtp: jest.fn().mockResolvedValue(undefined),
  handleEmailWebhook: jest.fn().mockResolvedValue(undefined),
}));

beforeAll(async () => {
  // Use an external Mongo only when explicitly requested.
  // `CI=true` is not enough because the default test environment relies on
  // mongodb-memory-server and `.env.test` may contain placeholder URIs.
  const useRealMongo = process.env.FORCE_REAL_MONGO === 'true';

  if (useRealMongo && process.env.MONGO_URI) {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI);
    }
  } else {
    const state = (globalThis.__mongoMemoryServerState ||= { server: null, refs: 0 });
    state.refs += 1;
    // Local testing with MongoMemoryServer
    // We need to unset MONGO_URI if it was loaded from .env to avoid confusion
    // But we can just ignore it and use the memory server URI
    if (!state.server) {
      state.server = await MongoMemoryServer.create({
        instance: { port: 0, launchTimeout: 30000 },
      });
    }
    const uri = state.server.getUri();
    // Override the process.env.MONGO_URI with the memory server URI for the application to use
    process.env.MONGO_URI = uri;
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(uri);
    }
  }
});

afterAll(async () => {
  const state = globalThis.__mongoMemoryServerState;
  if (!state?.server) return;
  state.refs -= 1;
  if (state.refs > 0) return;
  try {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  } catch (_) {}
  try {
    await state.server.stop();
  } catch (_) {}
  delete process.env.MONGO_URI;
  globalThis.__mongoMemoryServerState = { server: null, refs: 0 };
});

afterEach(async () => {
  if (mongoose.connection.readyState !== 0) {
    const collections = mongoose.connection.collections;
    for (const key in collections) {
      await collections[key].deleteMany({});
    }
  }
});

// Reset rate-limit stores between tests to avoid shared state (Supertest IP default)
afterEach(async () => {
  try {
    const key = '::ffff:127.0.0.1';
    const cfg = await import('../config/rateLimiter.js');
    const mid = await import('../middlewares/rateLimiter.js');
    const all = [
      cfg.signInLimiter,
      cfg.signUpLimiter,
      cfg.apiLimiter,
      cfg.uploadLimiter,
      cfg.searchLimiter,
      mid.globalLimiter,
      mid.authLimiter,
      mid.signinLimiter,
      mid.passwordResetLimiter,
      mid.uploadLimiter,
      mid.searchLimiter,
    ].filter(Boolean);
    for (const lim of all) {
      if (typeof lim?.resetKey === 'function') {
        lim.resetKey(key);
      }
    }
  } catch (_) {
    // ignore reset errors in setup
  }
});

if (!process.env.JWT_SECRET) process.env.JWT_SECRET = 'test-secret';
if (!process.env.NODE_ENV) process.env.NODE_ENV = 'test';
if (!process.env.JWT_ACCESS_SECRET) process.env.JWT_ACCESS_SECRET = 'test-access-secret';
if (!process.env.JWT_REFRESH_SECRET) process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
if (!process.env.EMAIL_PROVIDER) process.env.EMAIL_PROVIDER = 'smtp';
if (!process.env.EMAIL_FROM) process.env.EMAIL_FROM = 'VYBE <noreply@vybe.test>';
if (!process.env.SMTP_HOST) process.env.SMTP_HOST = 'localhost';
if (!process.env.SMTP_PORT) process.env.SMTP_PORT = '587';
if (!process.env.SMTP_USER) process.env.SMTP_USER = 'test';
if (!process.env.SMTP_PASS) process.env.SMTP_PASS = 'test';

export {};

// ── Sprint 13-24 env defaults (non sovrascrivono valori già presenti) ──
if (!process.env.JWT_ACCESS_SECRET)
  process.env.JWT_ACCESS_SECRET = 'test-access-secret-for-sprint-tests-32chars';
if (!process.env.JWT_REFRESH_SECRET)
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-for-sprint-tests-32chars';
if (!process.env.MASTER_ENCRYPTION_KEY) process.env.MASTER_ENCRYPTION_KEY = 'a'.repeat(64);
if (!process.env.LOG_IP_SALT) process.env.LOG_IP_SALT = 'test-ip-salt';
if (!process.env.ENCRYPTION_KEY_VERSION) process.env.ENCRYPTION_KEY_VERSION = '1';

// Mock per moduli S13-24 non ancora implementati
// (evita crash import se file non ancora creato)
jest.mock(
  '../services/aiDetector.js',
  () => ({
    detectAIContent: jest.fn().mockResolvedValue({ score: 0, isAI: false, label: null }),
  }),
  { virtual: true },
);

jest.mock(
  '../services/engagementScore.js',
  () => ({
    getUserTier: jest.fn(() => 'newbie'),
    calculateInteractionScore: jest.fn().mockResolvedValue(1),
    buildAntiCartelFeed: jest.fn().mockResolvedValue([]),
  }),
  { virtual: true },
);

jest.mock(
  '../services/contentModerator.js',
  () => ({
    normalizeLeetSpeak: jest.fn((t) => t),
    moderateContent: jest.fn().mockResolvedValue({ action: 'allow', requiresReview: false }),
    reportTerm: jest.fn().mockResolvedValue(null),
    markFalsePositive: jest.fn().mockResolvedValue(null),
  }),
  { virtual: true },
);

jest.mock(
  '../utils/crypto.js',
  () => ({
    encryptMessage: jest.fn((text) => ({
      ciphertext: Buffer.from(text).toString('base64'),
      iv: 'testiv',
      authTag: 'testag',
    })),
    decryptMessage: jest.fn((cipher, _iv, _tag, _key) => Buffer.from(cipher, 'base64').toString()),
    decryptConversationKey: jest.fn((encryptedKey) => {
      const ciphertext = encryptedKey?.ciphertext;
      if (!ciphertext) return null;
      return Buffer.from(ciphertext, 'base64').toString();
    }),
    generateConversationKey: jest.fn(() => 'test-key-256bit-placeholder'),
    hashSha256Lowercase: jest.requireActual('../utils/crypto.js').hashSha256Lowercase,
  }),
  { virtual: true },
);

jest.mock(
  '../utils/fieldEncryption.js',
  () => ({
    encryptField: jest.fn((v) => `iv:${Buffer.from(v).toString('base64')}`),
    decryptField: jest.fn((v) => Buffer.from(v.split(':')[1], 'base64').toString()),
  }),
  { virtual: true },
);

jest.mock(
  '../utils/expoPush.js',
  () => ({
    sendPushNotification: jest.fn().mockResolvedValue({ success: true }),
  }),
  { virtual: true },
);

// Mock nodemailer globally to avoid real SMTP connections
// nodemailer mock configured in jest.env.setup.cjs

// NOTA: i mock virtual: true non crashano se il file non esiste.
// Quando il file REALE viene implementato, il mock viene AUTOMATICAMENTE
// sostituito dal modulo reale (jest usa il file reale se esiste).
// Per testare il modulo reale in isolamento, usa jest.unmock() nel test specifico.
