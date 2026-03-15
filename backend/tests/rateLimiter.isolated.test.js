/**
 * Test rate limiting ISOLATO: zero DB, zero BullMQ, zero Socket.
 * Usa un'app Express minimale con endpoint dummy.
 */
import express from 'express';
import request from 'supertest';
import { rateLimit } from 'express-rate-limit';

const buildApp = (max, windowMs = 60_000) => {
  const app = express();
  const limiter = rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    // MemoryStore isolata per ogni istanza → no stato condiviso
    skip: () => false,
  });
  app.get('/ping', limiter, (req, res) => res.json({ pong: true }));
  return app;
};

const buildAppWithUserKey = (max, windowMs = 60_000) => {
  const app = express();
  // Test-only middleware per simulare autenticazione: se presente header, setta req.userId
  app.use((req, _res, next) => {
    const uid = req.header('x-user-id');
    if (uid) req.userId = uid;
    next();
  });
  const limiter = rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => (req.userId ? `rl:test:user:${req.userId}` : `rl:test:ip:${req.ip}`),
  });
  app.get('/ping', limiter, (req, res) => res.json({ pong: true }));
  return app;
};

describe('Rate Limiter - non-blocking', () => {
  it('risponde 200 sotto la soglia', async () => {
    const app = buildApp(10);
    for (let i = 0; i < 9; i++) {
      const res = await request(app).get('/ping');
      expect(res.status).toBe(200);
    }
  });
});

describe('Rate Limiter - blocking', () => {
  it('restituisce 429 al superamento soglia', async () => {
    const app = buildApp(3);
    for (let i = 0; i < 3; i++) await request(app).get('/ping');
    const res = await request(app).get('/ping');
    expect(res.status).toBe(429);
  });

  it('header RateLimit-Remaining presente', async () => {
    const app = buildApp(5);
    const res = await request(app).get('/ping');
    expect(res.headers['ratelimit-remaining']).toBeDefined();
  });

  it('HF-1: usa chiave user:<id> se autenticato, altrimenti ip:<ip>', async () => {
    const app = buildAppWithUserKey(1, 60_000);
    // Prima richiesta anonima → 200
    const anon1 = await request(app).get('/ping');
    expect(anon1.status).toBe(200);
    // Seconda anonima → 429 (limite 1 per chiave IP)
    const anon2 = await request(app).get('/ping');
    expect(anon2.status).toBe(429);
    // Richiesta autenticata con userId distinto → 200 (chiave diversa da IP)
    const authed1 = await request(app).get('/ping').set('x-user-id', 'user-123');
    expect(authed1.status).toBe(200);
    // Seconda autenticata stesso user → 429 (stessa chiave user)
    const authed2 = await request(app).get('/ping').set('x-user-id', 'user-123');
    expect(authed2.status).toBe(429);
  });
});
