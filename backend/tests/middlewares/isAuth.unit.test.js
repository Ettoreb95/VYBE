import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import jwt from 'jsonwebtoken';
import { cache } from '../../config/redis.js';
import RefreshToken from '../../models/RefreshToken.js';
import { isAuth } from '../../middlewares/isAuth.js';

const mockRes = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  res.clearCookie = jest.fn().mockReturnValue(res);
  res.cookie = jest.fn().mockReturnValue(res);
  return res;
};

const mockNext = () => jest.fn();

describe('isAuth middleware', () => {
  const OLD_ENV = { ...process.env };

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = { ...OLD_ENV, JWT_ACCESS_SECRET: 'testsecret' };
  });

  afterEach(() => {
    process.env = { ...OLD_ENV };
  });

  it('passa al next() con token valido in cookie', async () => {
    const req = { cookies: { access_token: 'valid.jwt.token' } };
    const res = mockRes();
    const next = mockNext();

    jest.spyOn(jwt, 'verify').mockReturnValue({ userId: 'user-123' });
    jest.spyOn(cache, 'get').mockResolvedValue(null);

    await isAuth(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.userId).toBe('user-123');
  });

  it('restituisce 401 se nessun token nei cookie', async () => {
    const req = { cookies: {} };
    const res = mockRes();
    const next = mockNext();

    await isAuth(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('restituisce 500 se JWT_ACCESS_SECRET mancante', async () => {
    process.env.JWT_ACCESS_SECRET = '';
    const req = { cookies: { access_token: 'x'.repeat(12) } };
    const res = mockRes();
    const next = mockNext();

    await isAuth(req, res, next);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(next).not.toHaveBeenCalled();
  });

  it('restituisce 401 se token è in blacklist', async () => {
    const req = { cookies: { access_token: 'revoked.token' } };
    const res = mockRes();
    const next = mockNext();

    jest.spyOn(cache, 'get').mockResolvedValue('1');
    await isAuth(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('restituisce 401 se payload non contiene userId', async () => {
    const req = { cookies: { access_token: 'valid.jwt' } };
    const res = mockRes();
    const next = mockNext();

    jest.spyOn(jwt, 'verify').mockReturnValue({});
    await isAuth(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
  });

  it('restituisce 401 se token malformato (JsonWebTokenError)', async () => {
    const req = { cookies: { access_token: 'malformed' } };
    const res = mockRes();
    const next = mockNext();

    const badTokenError = new Error('invalid signature');
    badTokenError.name = 'JsonWebTokenError';
    jest.spyOn(jwt, 'verify').mockImplementation(() => {
      throw badTokenError;
    });

    await isAuth(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('restituisce 401 se token scaduto e refresh token assente', async () => {
    const req = { cookies: { access_token: 'expiredtoken000' } };
    const res = mockRes();
    const next = mockNext();

    const expiredError = new Error('jwt expired');
    expiredError.name = 'TokenExpiredError';
    jest.spyOn(jwt, 'verify').mockImplementation(() => {
      throw expiredError;
    });

    await isAuth(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('restituisce 401 se token scaduto ma refresh non trovato in DB', async () => {
    const req = { cookies: { access_token: 'expiredtoken000', refresh_token: 'rt.1' } };
    const res = mockRes();
    const next = mockNext();

    const expiredError = new Error('jwt expired');
    expiredError.name = 'TokenExpiredError';
    jest.spyOn(jwt, 'verify').mockImplementation(() => {
      throw expiredError;
    });
    jest.spyOn(RefreshToken, 'findOne').mockResolvedValue(null);

    await isAuth(req, res, next);

    expect(RefreshToken.findOne).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('rigenera access token e chiama next() se refresh valido', async () => {
    const req = { cookies: { access_token: 'expiredtoken000', refresh_token: 'rt.valid' } };
    const res = mockRes();
    const next = mockNext();

    const expiredError = new Error('jwt expired');
    expiredError.name = 'TokenExpiredError';
    jest.spyOn(jwt, 'verify').mockImplementation(() => {
      throw expiredError;
    });
    jest.spyOn(RefreshToken, 'findOne').mockResolvedValue({ userId: 'user-999' });
    await isAuth(req, res, next);

    expect(res.cookie).toHaveBeenCalled();
    const cookieCalls = res.cookie.mock.calls.map((c) => c[0]);
    expect(cookieCalls).toContain('access_token');
    expect(req.userId).toBe('user-999');
    expect(next).toHaveBeenCalled();
  });

  it('gestisce errore inatteso restituendo 500', async () => {
    const req = { cookies: { access_token: 'validtoken000' } };
    const res = mockRes();
    const next = mockNext();

    jest.spyOn(cache, 'get').mockRejectedValue(new Error('redis down'));

    await isAuth(req, res, next);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(next).not.toHaveBeenCalled();
  });
});
