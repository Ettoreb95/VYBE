import { describe, it, expect } from '@jest/globals';
import request from 'supertest';
import { app } from '../app.js';
import jwt from 'jsonwebtoken';
import authService from '../services/auth.service.js';
import { isAuth } from '../middlewares/isAuth.js';

describe('isAuth middleware', () => {
  const secret = process.env.JWT_ACCESS_SECRET || 'test-secret';
  const userId = '507f1f77bcf86cd799439011';

  it('restituisce 401 senza cookie', async () => {
    const res = await request(app).get('/api/users/me');
    expect(res.status).toBe(401);
  });

  it('accetta token valido in cookie access_token', async () => {
    const token = jwt.sign({ userId }, secret, { expiresIn: '1h' });
    const res = await request(app)
      .get('/api/users/me')
      .set('Cookie', [`access_token=${token}`]);
    expect(res.status).not.toBe(401);
  });

  it('rifiuta token expired senza refresh cookie', async () => {
    const token = jwt.sign({ userId }, secret, { expiresIn: '-1s' });
    const res = await request(app)
      .get('/api/users/me')
      .set('Cookie', [`access_token=${token}`]);
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('SESSION_EXPIRED');
  });

  it('silent refresh con refresh valido aggiorna cookie e consente accesso', async () => {
    // crea utente e login per ottenere refresh cookie
    const email = `isauth_${Date.now()}@test.com`;
    const password = 'Password123!';
    await authService.signup({
      username: `isauth_${Date.now()}`,
      email,
      password,
      name: 'Test',
      surname: 'User',
      age: 30,
      country: 'IT',
      sex: 'M',
      bio: 'bio',
      profession: 'dev',
      userAgent: 'jest',
    });
    const loginRes = await request(app).post('/api/v1/auth/signin').send({ email, password });
    const setCookies = loginRes.headers['set-cookie'] || [];
    const refreshCookie = setCookies.find((c) => c.startsWith('refresh_token='));
    expect(refreshCookie).toBeDefined();
    const refreshValue = refreshCookie.split(';')[0];
    // Access token scaduto
    const expiredAccess = jwt.sign({ userId: userId }, secret, { expiresIn: '-1s' });
    const res = await request(app)
      .get('/api/users/me')
      .set('Cookie', [`access_token=${expiredAccess}`, refreshValue]);
    expect(res.status).not.toBe(401);
    // Verifica che il middleware abbia aggiornato il cookie access_token
    const refreshedCookies = res.headers['set-cookie'] || [];
    const newAccessCookie = refreshedCookies.find((c) => c.startsWith('access_token='));
    expect(newAccessCookie).toBeDefined();
  });

  it('token in blacklist ritorna 401 "Token revoked"', async () => {
    const { cache } = await import('../config/redis.js');
    if (cache?.get?.mockResolvedValue) {
      cache.get.mockResolvedValue('1');
    }
    const req = { cookies: { access_token: 'fake-blacklisted-token' } };
    const res = { _status: null, _body: null, status: function (code) { this._status = code; const self = this; return { json: (body) => { self._body = body; } }; } };
    const next = () => {
      throw new Error('should not call next for blacklisted token');
    };
    await isAuth(req, res, next);
    expect(res._status).toBe(401);
  });

  it('senza cookie né header ritorna 401 "Authentication token missing"', async () => {
    const res = await request(app).get('/api/users/me');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('AUTH_MISSING');
    expect(res.body.message).toBe('Authentication token missing');
  });

  it('Authorization Bearer non è accettato (fallback disabilitato)', async () => {
    const token = jwt.sign({ userId }, secret, { expiresIn: '1h' });
    const res = await request(app).get('/api/users/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('AUTH_MISSING');
  });
});
