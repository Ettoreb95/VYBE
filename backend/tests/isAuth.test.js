import { describe, it, expect, jest, beforeAll, afterAll } from '@jest/globals';
import request from 'supertest';
import { app } from '../app.js';
import jwt from 'jsonwebtoken';
import authService from '../services/auth.service.js';
import { isAuth } from '../middlewares/isAuth.js';
import RefreshToken from '../models/RefreshToken.js';

describe('isAuth middleware', () => {
  const secret = 'test-secret';
  const userId = '507f1f77bcf86cd799439011';

  // Server HTTP condiviso per l'intero file: evita il bind effimero per ogni
  // richiesta (app.listen(0) chiamato da supertest a ogni request), riducendo il
  // riuso non deterministico delle porte che può generare errori di parsing HTTP
  // nelle run lunghe della suite completa. Chiusura deterministica in afterAll.
  let httpServer;

  beforeAll((done) => {
    httpServer = app.listen(0, '127.0.0.1', done);
  });

  afterAll(async () => {
    await new Promise((resolve) => {
      httpServer.close(resolve);
      httpServer.closeAllConnections?.();
    });
  });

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
    const res = await request(httpServer).get('/api/users/me');
    expect(res.status).toBe(401);
  });

  it('accetta token valido in cookie access-token', async () => {
    const token = jwt.sign({ userId }, secret, { expiresIn: '1h', jwtid: 'route-jti-1' });
    const res = await request(httpServer)
      .get('/api/users/me')
      .set('Cookie', `access-token=${token}`);
    expect(res.status).not.toBe(401);
  });

  it('rifiuta token expired senza refresh cookie', async () => {
    const token = jwt.sign({ userId }, secret, { expiresIn: '-1s' });
    const res = await request(httpServer)
      .get('/api/users/me')
      .set('Cookie', `access-token=${token}`);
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
    const loginRes = await request(httpServer)
      .post('/api/v1/auth/signin')
      .send({ email, password });
    const setCookies = loginRes.headers['set-cookie'] || [];
    const refreshCookieBefore = setCookies.find((c) => c.startsWith('refresh-token='));
    expect(refreshCookieBefore).toBeDefined();
    const refreshValue = refreshCookieBefore.split(';')[0];
    // Access token scaduto
    const expiredAccess = jwt.sign({ userId: userId }, secret, { expiresIn: '-1s' });
    const res = await request(httpServer)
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

  it('token valido popola req.auth con jti ed exp', async () => {
    process.env.JWT_ACCESS_SECRET = secret;
    const token = jwt.sign({ userId }, secret, { expiresIn: '1h', jwtid: 'jwt-123' });
    const req = { cookies: { 'access-token': token } };
    const res = makeRes();
    const next = jest.fn();
    await isAuth(req, res, next);
    expect(next).toHaveBeenCalled();
    expect(req.auth).toBeDefined();
    expect(req.auth.jti).toBe('jwt-123');
    expect(Number.isFinite(req.auth.exp)).toBe(true);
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

  it('token valido senza jti resta autenticato', async () => {
    process.env.JWT_ACCESS_SECRET = secret;
    const token = jwt.sign({ userId }, secret, { expiresIn: '1h' });
    const req = { cookies: { 'access-token': token } };
    const res = makeRes();
    const next = jest.fn();
    await isAuth(req, res, next);
    expect(next).toHaveBeenCalled();
    expect(req.auth?.jti).toBeNull();
  });

  it('senza cookie né header ritorna 401 "Authentication token missing"', async () => {
    process.env.JWT_ACCESS_SECRET = secret;
    const res = await request(httpServer).get('/api/users/me');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('AUTH_MISSING');
    expect(res.body.message).toBe('Authentication token missing');
  });

  it('Authorization Bearer non è accettato (fallback disabilitato)', async () => {
    const token = jwt.sign({ userId }, secret, { expiresIn: '1h' });
    const res = await request(httpServer)
      .get('/api/users/me')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('AUTH_MISSING');
  });
});
