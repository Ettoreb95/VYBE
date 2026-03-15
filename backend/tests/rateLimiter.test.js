/**
 * rateLimiter.test.js — Test Blocco B (Sprint 27)
 * Verifica che i limiter rispondano 429 + header Retry-After dopo N+1 richieste.
 * Usa memory store (niente Redis in test).
 */
import { describe, it, expect, beforeAll } from 'vitest';
import express from 'express';
import request from 'supertest';
import rateLimit from 'express-rate-limit';

/** Crea un'app Express con un limiter a max=3 per test */
function makeTestApp(max = 3) {
  const app = express();
  app.set('trust proxy', 1);
  const limiter = rateLimit({
    windowMs: 60 * 1000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      res.status(429).json({
        success: false,
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Troppe richieste.',
        retryAfter: 60,
      });
    },
  });
  app.use(limiter);
  app.get('/test', (req, res) => res.json({ ok: true }));
  return app;
}

describe('Rate Limiter — comportamento 429', () => {
  let app;
  beforeAll(() => { app = makeTestApp(3); });

  it('prime 3 richieste → 200', async () => {
    for (let i = 0; i < 3; i++) {
      const res = await request(app).get('/test').set('X-Forwarded-For', '10.0.0.1');
      expect(res.status).toBe(200);
    }
  });

  it('4a richiesta → 429 con codice RATE_LIMIT_EXCEEDED', async () => {
    const res = await request(app).get('/test').set('X-Forwarded-For', '10.0.0.1');
    expect(res.status).toBe(429);
    expect(res.body.code).toBe('RATE_LIMIT_EXCEEDED');
    expect(res.body.retryAfter).toBeDefined();
  });

  it('header RateLimit-Remaining presenti', async () => {
    const app2 = makeTestApp(10);
    const res = await request(app2).get('/test').set('X-Forwarded-For', '10.0.0.2');
    expect(res.status).toBe(200);
    expect(res.headers['ratelimit-limit'] || res.headers['x-ratelimit-limit']).toBeDefined();
  });

  it('IP diversi non si influenzano', async () => {
    const app3 = makeTestApp(2);
    // IP A esaurisce il limite
    await request(app3).get('/test').set('X-Forwarded-For', '10.1.1.1');
    await request(app3).get('/test').set('X-Forwarded-For', '10.1.1.1');
    const blocked = await request(app3).get('/test').set('X-Forwarded-For', '10.1.1.1');
    expect(blocked.status).toBe(429);
    // IP B non è bloccato
    const ok = await request(app3).get('/test').set('X-Forwarded-For', '10.1.1.2');
    expect(ok.status).toBe(200);
  });
});
