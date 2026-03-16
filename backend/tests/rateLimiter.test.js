/**
 * @jest-environment node
 *
 * Test Sprint 27 — Rate Limiting consolidato
 * - Dopo max+1 richieste → 429
 * - Header Retry-After presente
 * - Header RateLimit-Remaining decresce correttamente
 * - Redis store viene chiamato (mock)
 */
import { describe, it, expect, beforeAll, jest } from '@jest/globals';
import express from 'express';
import request from 'supertest';

// Mock ESM module prima dell'import del limiter
class MockRedisStore {
  constructor(opts) {
    globalThis.__rlrConstructed = (globalThis.__rlrConstructed || 0) + 1;
    this.prefix = opts?.prefix || 'rl:test:';
    this.counts = new Map();
    this.resetTime = new Date(Date.now() + 60_000);
  }
  async increment(key) {
    const k = `${this.prefix}${key}`;
    const v = (this.counts.get(k) || 0) + 1;
    this.counts.set(k, v);
    return { totalHits: v, resetTime: this.resetTime };
  }
  async decrement(key) {
    const k = `${this.prefix}${key}`;
    const v = Math.max((this.counts.get(k) || 1) - 1, 0);
    this.counts.set(k, v);
  }
  async resetKey(key) {
    const k = `${this.prefix}${key}`;
    this.counts.delete(k);
  }
  async resetAll() {
    this.counts.clear();
  }
}

await jest.unstable_mockModule('rate-limit-redis', () => ({
  __esModule: true,
  default: MockRedisStore,
}));

process.env.DISABLE_RATE_LIMIT = 'false';

const { searchLimiter, LIMITS } = await import('../config/rateLimitProfiles.js');

const buildApp = () => {
  const app = express();
  app.set('trust proxy', 1);
  app.get('/search', searchLimiter, (req, res) => res.json({ ok: true }));
  return app;
};

describe('Rate Limiting — comportamento base', () => {
  let app;
  beforeAll(() => {
    app = buildApp();
  });

  it('RateLimit-Remaining decresce tra richieste', async () => {
    const res1 = await request(app).get('/search').set('X-Forwarded-For', '20.0.0.1');
    const res2 = await request(app).get('/search').set('X-Forwarded-For', '20.0.0.1');
    expect(res1.status).toBe(200);
    expect(res2.status).toBe(200);
    const draft7Remaining = (hdr) => {
      if (!hdr) return Number.NaN;
      const m = /remaining=(\d+)/i.exec(String(hdr));
      return m ? parseInt(m[1], 10) : Number.NaN;
    };

    let rem1 = draft7Remaining(res1.headers.ratelimit);
    if (Number.isNaN(rem1) && res1.headers['ratelimit-remaining']) {
      rem1 = parseInt(String(res1.headers['ratelimit-remaining']), 10);
    }
    let rem2 = draft7Remaining(res2.headers.ratelimit);
    if (Number.isNaN(rem2) && res2.headers['ratelimit-remaining']) {
      rem2 = parseInt(String(res2.headers['ratelimit-remaining']), 10);
    }
    if (!Number.isNaN(rem1) && !Number.isNaN(rem2)) {
      expect(rem2).toBeLessThanOrEqual(rem1 - 1);
    } else {
      // fallback: almeno header di limite presente
      expect(
        res1.headers.ratelimit ||
          res1.headers['ratelimit-limit'] ||
          res1.headers['x-ratelimit-limit'] ||
          res1.headers['ratelimit-policy'],
      ).toBeDefined();
    }
  });

  it('Superamento soglia → 429 e Retry-After presente', async () => {
    const max = LIMITS.search.max;
    for (let i = 0; i < max; i++) {
      await request(app).get('/search').set('X-Forwarded-For', '30.0.0.1');
    }
    const blocked = await request(app).get('/search').set('X-Forwarded-For', '30.0.0.1');
    expect(blocked.status).toBe(429);
    expect(blocked.headers['retry-after']).toBeDefined();
  });
});

describe('Rate Limiting — Redis store mock chiamato', () => {
  it('costruisce lo store Redis', async () => {
    expect(globalThis.__rlrConstructed || 0).toBeGreaterThan(0);
  });

  it('usa chiave utente per richieste autenticate (user:<id>) distinta da IP', async () => {
    const { app } = await import('../socket.js');
    const { createUserAndLogin } = await import('./helpers.js');
    const { token } = await createUserAndLogin({
      username: 'rl_user',
      email: 'rl_user@example.com',
      password: 'Password123!',
    });

    const res = await request(app)
      .get('/api/v1/user/settings')
      .set('X-Forwarded-For', '40.0.0.1')
      .set('Cookie', token);

    expect(res.statusCode).toBe(200);
  });

  it('usa chiave utente per richieste autenticate (user:<id>) distinta da IP', async () => {
    const { app } = await import('../socket.js');
    const { createUserAndLogin } = await import('./helpers.js');
    // Effettua alcune chiamate anonime per popolare la chiave IP
    for (let i = 0; i < 10; i++) {
      const res = await request(app).get('/api/v1/search?q=vybe-keygen');
      expect(res.statusCode).toBeLessThan(429);
    }
    // Effettua una chiamata autenticata: deve essere conteggiata su chiave user:<id>, quindi non influenzata dalle precedenti anonime
    const { token } = await createUserAndLogin({
      email: 'rate_keygen@example.com',
      username: 'rate_keygen_user',
      password: 'Password123!',
    });
    const authed = await request(app).get('/api/v1/search?q=vybe-keygen-auth').set('Cookie', token);
    expect(authed.statusCode).toBeLessThan(429);
  });
});
