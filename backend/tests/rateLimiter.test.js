/**
 * @jest-environment node
 */
import request from 'supertest';
import { jest, describe, it, expect } from '@jest/globals';

// Ensure prom-client is mocked before importing the app (which requires metrics)
jest.mock('prom-client', () => {
  class Registry {
    constructor() {
      this._m = [];
    }
    registerMetric(m) {
      this._m.push(m);
    }
    async metrics() {
      return this._m.map((m) => `# ${m.name || 'metric'}`).join('\n');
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
    default: { Registry, collectDefaultMetrics: () => {}, Histogram, Counter, Gauge },
  };
});

describe('Advanced Rate Limiter (Redis sliding window)', () => {
  it('should include standard rate limit headers on allowed request', async () => {
    const { app } = await import('../socket.js');
    const res = await request(app).get('/api/v1/search?q=ratelimit-header');
    const hdrRateLimit = res.headers['ratelimit'];
    const hdrLimit = res.headers['ratelimit-limit'];
    const hdrRemaining = res.headers['ratelimit-remaining'];
    expect(res.statusCode).toBeLessThan(429);
    expect(Boolean(hdrRateLimit || (hdrLimit && hdrRemaining))).toBe(true);
  });

  it('should return 429 after exceeding max=3 on isolated limiter', async () => {
    const { default: express } = await import('express');
    const mod = await import('express-rate-limit');
    const rateLimit = mod.default || mod.rateLimit;
    const appIso = express();
    appIso.use(
      rateLimit({
        windowMs: 60 * 1000,
        max: 3,
        standardHeaders: 'draft-7',
        legacyHeaders: false,
      }),
    );
    appIso.get('/limited', (req, res) => res.status(200).json({ ok: true }));
    for (let i = 0; i < 3; i++) {
      const r = await request(appIso).get('/limited');
      expect(r.statusCode).toBeLessThan(429);
    }
    const blocked = await request(appIso).get('/limited');
    expect(blocked.statusCode).toBe(429);
  });

  it('should respond 200 on health endpoint', async () => {
    const { app } = await import('../socket.js');
    // Anche dopo molte chiamate non deve andare in 429
    for (let i = 0; i < 5; i++) {
      const res = await request(app).get('/api/v1/health');
      expect(res.statusCode).toBe(200);
    }
  });
});
