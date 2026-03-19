/**
 * @jest-environment node
 */
import request from 'supertest';
import { app } from '../socket.js';
import express from 'express';
import { rateLimit } from 'express-rate-limit';

describe('Rate Limiting (non-blocking in test)', () => {
  it('non deve bloccare prima della soglia di test su /api/v1/auth/signin', async () => {
    const payload = { email: 'rate-limit-test@example.com', password: 'Password1!' };
    for (let i = 0; i < 20; i++) {
      const res = await request(app).post('/api/v1/auth/signin').send(payload);
      expect(res.status).not.toBe(429);
    }
  }, 30000);
});

describe('VULN-RL-1 keying and isolation', () => {
  const buildAppWithKeyGen = (max) => {
    const a = express();
    const limiter = rateLimit({
      windowMs: 60_000,
      max,
      standardHeaders: true,
      legacyHeaders: false,
      keyGenerator: (req) => (req.user?.id ? `rl:user:${req.user.id}` : `rl:ip:${req.ip}`),
    });
    a.get('/public', limiter, (_req, res) => res.json({ ok: true }));
    a.get(
      '/private',
      (req, _res, next) => {
        req.user = { id: req.headers['x-user-id'] || 'u1' };
        next();
      },
      limiter,
      (_req, res) => res.json({ ok: true }),
    );
    return a;
  };

  it('req.user presente → usa chiave user:id; assente → chiave ip:ip (comportamento funzionale)', async () => {
    const a = buildAppWithKeyGen(3);
    for (let i = 0; i < 3; i++) {
      const res = await request(a).get('/public');
      expect(res.status).toBe(200);
    }
    const blocked = await request(a).get('/public');
    expect(blocked.status).toBe(429);

    const b1 = await request(a).get('/private').set('x-user-id', 'userA');
    const b2 = await request(a).get('/private').set('x-user-id', 'userA');
    const b3 = await request(a).get('/private').set('x-user-id', 'userA');
    expect(b1.status).toBe(200);
    expect(b2.status).toBe(200);
    expect(b3.status).toBe(200);
    const b4 = await request(a).get('/private').set('x-user-id', 'userA');
    expect(b4.status).toBe(429);
  });

  it('dopo fix: 100+ richieste da utente autenticato → 429', async () => {
    const a = buildAppWithKeyGen(100);
    for (let i = 0; i < 100; i++) {
      const res = await request(a).get('/private').set('x-user-id', 'U100');
      expect(res.status).toBe(200);
    }
    const blocked = await request(a).get('/private').set('x-user-id', 'U100');
    expect(blocked.status).toBe(429);
  });

  it('utenti diversi non si bloccano a vicenda', async () => {
    const a = buildAppWithKeyGen(3);
    for (let i = 0; i < 3; i++) {
      const rA = await request(a).get('/private').set('x-user-id', 'userA');
      const rB = await request(a).get('/private').set('x-user-id', 'userB');
      expect(rA.status).toBe(200);
      expect(rB.status).toBe(200);
    }
    const nextA = await request(a).get('/private').set('x-user-id', 'userA');
    const nextB = await request(a).get('/private').set('x-user-id', 'userB');
    expect(nextA.status).toBe(429);
    expect(nextB.status).toBe(429);
  });
});
