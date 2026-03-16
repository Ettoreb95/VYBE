import { jest, describe, it, expect, beforeEach } from '@jest/globals';

const { verifyCsrf, generateCsrfToken } = await import('../../middlewares/csrf.js');

const mockRes = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  res.cookie = jest.fn().mockReturnValue(res);
  return res;
};

describe('csrf middleware', () => {
  beforeEach(() => jest.clearAllMocks());

  it('genera token CSRF valido (string non vuota)', () => {
    const token = generateCsrfToken();
    expect(typeof token).toBe('string');
    expect(token.length).toBeGreaterThan(16);
  });

  it('passa next() se token header === token cookie', async () => {
    const token = 'valid-csrf-token-abc123';
    const req = {
      method: 'POST',
      baseUrl: '',
      path: '/api/v1/posts',
      cookies: { 'csrf-token': token },
      headers: { 'x-csrf-token': token },
      get: (name) => {
        const key = String(name).toLowerCase();
        return req.headers[key];
      },
    };
    const res = mockRes();
    const next = jest.fn();

    await verifyCsrf(req, res, next);

    expect(next).toHaveBeenCalledWith();
  });

  it('bypassa verifica per metodi safe (GET, HEAD, OPTIONS)', async () => {
    for (const method of ['GET', 'HEAD', 'OPTIONS']) {
      const req = {
        method,
        baseUrl: '',
        path: '/api/v1/posts',
        cookies: {},
        headers: {},
        get: () => undefined,
      };
      const res = mockRes();
      const next = jest.fn();

      await verifyCsrf(req, res, next);

      expect(next).toHaveBeenCalledWith();
    }
  });

  it('restituisce 403 se header CSRF mancante', async () => {
    const req = {
      method: 'POST',
      baseUrl: '',
      path: '/api/v1/posts',
      cookies: { 'csrf-token': 'token-abc' },
      headers: {},
      get: () => undefined,
    };
    const res = mockRes();
    const next = jest.fn();

    await verifyCsrf(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('restituisce 403 se token non corrisponde', async () => {
    const req = {
      method: 'DELETE',
      baseUrl: '',
      path: '/api/v1/posts/123',
      cookies: { 'csrf-token': 'token-reale' },
      headers: { 'x-csrf-token': 'token-falso' },
      get: (name) => {
        const key = String(name).toLowerCase();
        return req.headers[key];
      },
    };
    const res = mockRes();
    const next = jest.fn();

    await verifyCsrf(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });
});
