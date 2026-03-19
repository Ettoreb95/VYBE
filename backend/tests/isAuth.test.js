import { describe, it, expect, jest } from '@jest/globals';
import request from 'supertest';
import { app } from '../app.js';
import jwt from 'jsonwebtoken';
import authService from '../services/auth.service.js';
import { isAuth } from '../middlewares/isAuth.js';
import RefreshToken from '../models/RefreshToken.js';

describe('isAuth middleware', () => {
  const secret = 'test-secret';
  const userId = '507f1f77bcf86cd799439011';

  const makeRes = () => ({
    _status: null,
    _body: null,
    status: function (code) {
      this._status = code;
      const self = this;
      return {
        json: (body) => {
          self._body = body;
        },
      };
    },
  });

  it('restituisce 401 senza cookie', async () => {
    process.env.JWT_ACCESS_SECRET = secret;
    const res = await request(app).get('/api/users/me');
    expect(res.status).toBe(401);
  });

  it('accetta token valido in cookie access-token', async () => {
    const token = jwt.sign({ userId }, secret, { expiresIn: '1h' });
    const res = await request(app).get('/api/users/me').set('Cookie', `access-token=${token}`);
    expect(res.status).not.toBe(401);
  });

  it('rifiuta token expired senza refresh cookie', async () => {
    const token = jwt.sign({ userId }, secret, { expiresIn: '-1s' });
    const res = await request(app).get('/api/users/me').set('Cookie', `access-token=${token}`);
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('SESSION_EXPIRED');
  });

  it('silent refresh con refresh valido ruota refresh token e consente accesso', async () => {
    // crea utente e login per ottenere refresh cookie
    const email = `isauth_${Date.now()}@test.com`;
    const password = 'Password123!';
    await authService.signup({
      username: `isauth${Date.now()}`,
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
    const refreshCookieBefore = setCookies.find((c) => c.startsWith('refresh-token='));
    expect(refreshCookieBefore).toBeDefined();
    const refreshValue = refreshCookieBefore.split(';')[0];
    // Access token scaduto
    const expiredAccess = jwt.sign({ userId: userId }, secret, { expiresIn: '-1s' });
    const res = await request(app)
      .get('/api/users/me')
      .set('Cookie', `access-token=${expiredAccess}; ${refreshValue}`);
    expect(res.status).not.toBe(401);
    // Verifica che il middleware abbia aggiornato il cookie access-token
    const refreshedCookies = res.headers['set-cookie'] || [];
    const newAccessCookie = refreshedCookies.find((c) => c.startsWith('access-token='));
    expect(newAccessCookie).toBeDefined();
    // Ora il silent refresh deve anche ruotare il refresh-token
    const newRefreshCookie = refreshedCookies.find((c) => c.startsWith('refresh-token='));
    expect(newRefreshCookie).toBeDefined();
    expect(newRefreshCookie).not.toBe(refreshCookieBefore);
  });

  it('token in blacklist ritorna 401 "Token revoked"', async () => {
    process.env.JWT_ACCESS_SECRET = secret;
    const { cache } = await import('../config/redis.js');
    if (typeof cache.get?.mockResolvedValue === 'function') {
      cache.get.mockResolvedValue('1');
    } else {
      cache.get = jest.fn().mockResolvedValue('1');
    }
    const token = jwt.sign({ userId }, secret, { expiresIn: '1h' });
    const req = { cookies: { 'access-token': token } };
    const res = makeRes();
    const next = () => {
      throw new Error('should not call next for blacklisted token');
    };
    await isAuth(req, res, next);
    expect(res._status).toBe(401);
    expect(res._body.code).toBe('TOKEN_REVOKED');
    expect(res._body.message).toBe('Token revoked');
    if (typeof cache.get?.mockResolvedValue === 'function') cache.get.mockResolvedValue(null);
  });

  it('ritorna 500 se JWT_ACCESS_SECRET non è configurato', async () => {
    const prev = process.env.JWT_ACCESS_SECRET;
    delete process.env.JWT_ACCESS_SECRET;
    const token = jwt.sign({ userId }, secret, { expiresIn: '1h' });
    const req = { cookies: { 'access-token': token } };
    const res = makeRes();
    const next = () => {
      throw new Error('should not call next on server misconfiguration');
    };
    await isAuth(req, res, next);
    expect(res._status).toBe(500);
    process.env.JWT_ACCESS_SECRET = prev;
  });

  it('rifiuta token con struttura invalida (userId mancante)', async () => {
    process.env.JWT_ACCESS_SECRET = secret;
    const token = jwt.sign({ foo: 'bar' }, secret, { expiresIn: '1h' });
    const req = { cookies: { 'access-token': token } };
    const res = makeRes();
    const next = () => {
      throw new Error('should not call next for invalid token structure');
    };
    await isAuth(req, res, next);
    expect(res._status).toBe(401);
    expect(res._body.message).toBe('Invalid token structure');
  });

  it('rifiuta token invalido (signature)', async () => {
    process.env.JWT_ACCESS_SECRET = secret;
    const req = { cookies: { 'access-token': 'this-is-not-a-jwt-token-but-long-enough' } };
    const res = makeRes();
    const next = () => {
      throw new Error('should not call next for invalid token');
    };
    await isAuth(req, res, next);
    expect(res._status).toBe(401);
    expect(res._body.message).toBe('Invalid token');
  });

  it('token expired + refresh assente in DB ritorna 401 session expired', async () => {
    process.env.JWT_ACCESS_SECRET = secret;
    const spy = jest.spyOn(RefreshToken, 'findOne').mockResolvedValue(null);
    const expiredAccess = jwt.sign({ userId }, secret, { expiresIn: '-1s' });
    const req = { cookies: { 'access-token': expiredAccess, 'refresh-token': 'missing-refresh' } };
    const res = makeRes();
    const next = () => {
      throw new Error('should not call next when refresh token not found');
    };
    await isAuth(req, res, next);
    expect(res._status).toBe(401);
    expect(res._body.code).toBe('SESSION_EXPIRED');
    spy.mockRestore();
  });

  it('token valido popola req.userId e chiama next', async () => {
    process.env.JWT_ACCESS_SECRET = secret;
    const token = jwt.sign({ userId }, secret, { expiresIn: '1h' });
    const req = { cookies: { 'access-token': token } };
    const res = makeRes();
    const next = jest.fn();
    await isAuth(req, res, next);
    expect(req.userId).toBe(userId);
    expect(next).toHaveBeenCalled();
  });

  it('gestisce errori interni (cache redis)', async () => {
    process.env.JWT_ACCESS_SECRET = secret;
    const { cache } = await import('../config/redis.js');
    if (typeof cache.get?.mockRejectedValueOnce === 'function') {
      cache.get.mockRejectedValueOnce(new Error('redis down'));
    } else {
      cache.get = jest.fn().mockRejectedValueOnce(new Error('redis down'));
    }
    const token = jwt.sign({ userId }, secret, { expiresIn: '1h' });
    const req = { cookies: { 'access-token': token } };
    const res = makeRes();
    const next = () => {
      throw new Error('should not call next on internal error');
    };
    await isAuth(req, res, next);
    expect(res._status).toBe(500);
  });

  it('senza cookie né header ritorna 401 "Authentication token missing"', async () => {
    process.env.JWT_ACCESS_SECRET = secret;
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
