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

  it('should return 429 after exceeding the limit on /api/v1/search', async () => {
    const { app } = await import('../socket.js');
    const ip = '127.0.0.88';
    let blocked = false;
    for (let i = 0; i < 50; i++) {
      const res = await request(app).get('/api/v1/search?q=exceed').set('X-Forwarded-For', ip);
      if (res.statusCode === 429) {
        blocked = true;
        break;
      }
    }
    expect(blocked).toBe(true);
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
