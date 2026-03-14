import { describe, it, expect, jest } from '@jest/globals';
import crypto from 'crypto';
import { getCsrfToken, verifyCsrf, ensureCsrfCookie } from '../middlewares/csrf.js';

describe('csrf middleware', () => {
  const makeRes = () => ({
    _status: null,
    _body: null,
    cookie: jest.fn(),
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

  it('verifyCsrf permette GET senza token', () => {
    const req = { method: 'GET' };
    const res = makeRes();
    const next = jest.fn();
    verifyCsrf(req, res, next);
    expect(next).toHaveBeenCalled();
  });

  it('verifyCsrf permette OPTIONS senza token', () => {
    const req = { method: 'OPTIONS' };
    const res = makeRes();
    const next = jest.fn();
    verifyCsrf(req, res, next);
    expect(next).toHaveBeenCalled();
  });

  it('verifyCsrf permette HEAD senza token', () => {
    const req = { method: 'HEAD' };
    const res = makeRes();
    const next = jest.fn();
    verifyCsrf(req, res, next);
    expect(next).toHaveBeenCalled();
  });

  it('verifyCsrf esenta signin/signup/refresh pubblici', () => {
    const req = {
      method: 'POST',
      baseUrl: '/api/v1/auth',
      path: '/signin',
      cookies: {},
      get: () => null,
    };
    const res = makeRes();
    const next = jest.fn();
    verifyCsrf(req, res, next);
    expect(next).toHaveBeenCalled();
  });

  it('verifyCsrf gestisce baseUrl/path mancanti (fallback \"\" in fullPath)', () => {
    const noBaseUrlReq = {
      method: 'POST',
      path: '/api/v1/auth/signin',
      cookies: {},
      get: () => null,
    };
    const res1 = makeRes();
    const next1 = jest.fn();
    verifyCsrf(noBaseUrlReq, res1, next1);
    expect(next1).toHaveBeenCalled();

    const noPathReq = {
      method: 'POST',
      baseUrl: '/api/v1/user',
      cookies: { 'csrf-token': 't123' },
      get: (h) => (String(h).toLowerCase() === 'x-csrf-token' ? 't123' : null),
    };
    const res2 = makeRes();
    const next2 = jest.fn();
    verifyCsrf(noPathReq, res2, next2);
    expect(next2).toHaveBeenCalled();
  });

  it('verifyCsrf esenta click ads dinamico', () => {
    const req = {
      method: 'POST',
      baseUrl: '/api/v1/ads',
      path: '/abc123/click',
      cookies: {},
      get: () => null,
    };
    const res = makeRes();
    const next = jest.fn();
    verifyCsrf(req, res, next);
    expect(next).toHaveBeenCalled();
  });

  it('verifyCsrf blocca POST protetto senza token', () => {
    const req = {
      method: 'POST',
      baseUrl: '/api/v1/user',
      path: '/settings',
      cookies: {},
      get: () => null,
    };
    const res = makeRes();
    const next = jest.fn();
    verifyCsrf(req, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res._status).toBe(403);
    expect(res._body.code).toBe('FORBIDDEN');
  });

  it('verifyCsrf blocca POST con solo cookie o solo header', () => {
    const cookieOnlyReq = {
      method: 'POST',
      baseUrl: '/api/v1/user',
      path: '/settings',
      cookies: { 'csrf-token': 't123' },
      get: () => null,
    };
    const res1 = makeRes();
    verifyCsrf(cookieOnlyReq, res1, jest.fn());
    expect(res1._status).toBe(403);

    const headerOnlyReq = {
      method: 'POST',
      baseUrl: '/api/v1/user',
      path: '/settings',
      cookies: {},
      get: (h) => (String(h).toLowerCase() === 'x-csrf-token' ? 't123' : null),
    };
    const res2 = makeRes();
    verifyCsrf(headerOnlyReq, res2, jest.fn());
    expect(res2._status).toBe(403);
  });

  it('verifyCsrf permette POST con cookie/header match', () => {
    const req = {
      method: 'POST',
      baseUrl: '/api/v1/user',
      path: '/settings',
      cookies: { 'csrf-token': 't123' },
      get: (h) => (String(h).toLowerCase() === 'x-csrf-token' ? 't123' : null),
    };
    const res = makeRes();
    const next = jest.fn();
    verifyCsrf(req, res, next);
    expect(next).toHaveBeenCalled();
  });

  it('ensureCsrfCookie ritorna token esistente', () => {
    const req = { cookies: { 'csrf-token': 'existing' } };
    const res = makeRes();
    const token = ensureCsrfCookie(req, res);
    expect(token).toBe('existing');
    expect(res.cookie).not.toHaveBeenCalled();
  });

  it('getCsrfToken emette token e setta cookie se assente', async () => {
    const req = { cookies: {} };
    const res = makeRes();
    await getCsrfToken(req, res);
    expect(res._status).toBe(200);
    expect(res._body.success).toBe(true);
    expect(res._body.data.token).toBeTruthy();
    expect(res.cookie).toHaveBeenCalled();
  });

  it('getCsrfToken riusa token già presente in cookie', async () => {
    const req = { cookies: { 'csrf-token': 'existing' } };
    const res = makeRes();
    await getCsrfToken(req, res);
    expect(res._status).toBe(200);
    expect(res._body.data.token).toBe('existing');
    expect(res.cookie).not.toHaveBeenCalled();
  });

  it('getCsrfToken gestisce errori interni', async () => {
    const spy = jest.spyOn(crypto, 'randomBytes').mockImplementation(() => {
      throw new Error('boom');
    });
    const req = { cookies: {} };
    const res = makeRes();
    await getCsrfToken(req, res);
    expect(res._status).toBe(500);
    expect(res._body.code).toBe('INTERNAL_ERROR');
    spy.mockRestore();
  });
});
