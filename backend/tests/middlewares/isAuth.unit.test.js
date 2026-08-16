import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';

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
    jest.resetModules();
    jest.clearAllMocks();
    process.env = { ...OLD_ENV, JWT_ACCESS_SECRET: 'testsecret' };
  });

  afterEach(() => {
    process.env = { ...OLD_ENV };
  });

  it('passa al next() con token valido in cookie', async () => {
    const { isAuth } = await import('../../middlewares/isAuth.js');
    const jwt = (await import('jsonwebtoken')).default;
    const { cache } = await import('../../config/redis.js');
    const req = { cookies: { 'access-token': 'valid.jwt.token' } };
    const res = mockRes();
    const next = mockNext();

    jest.spyOn(jwt, 'verify').mockReturnValue({ userId: 'user-123' });
    jest.spyOn(cache, 'get').mockResolvedValue(null);

    await isAuth(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.userId).toBe('user-123');
  });

  it('restituisce 401 se nessun token nei cookie', async () => {
    const { isAuth } = await import('../../middlewares/isAuth.js');
    const req = { cookies: {} };
    const res = mockRes();
    const next = mockNext();

    await isAuth(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('restituisce 500 se JWT_ACCESS_SECRET mancante', async () => {
    const { isAuth } = await import('../../middlewares/isAuth.js');
    process.env.JWT_ACCESS_SECRET = '';
    const req = { cookies: { 'access-token': 'x'.repeat(12) } };
    const res = mockRes();
    const next = mockNext();

    await isAuth(req, res, next);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(next).not.toHaveBeenCalled();
  });

  it('restituisce 401 se token è in blacklist', async () => {
    const { isAuth } = await import('../../middlewares/isAuth.js');
    const jwt = (await import('jsonwebtoken')).default;
    const { cache } = await import('../../config/redis.js');
    const req = { cookies: { 'access-token': 'revoked.token' } };
    const res = mockRes();
    const next = mockNext();

    jest.spyOn(jwt, 'verify').mockReturnValue({ userId: 'user-123' });
    jest.spyOn(cache, 'get').mockResolvedValue('1');
    await isAuth(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('restituisce 401 se payload non contiene userId', async () => {
    const { isAuth } = await import('../../middlewares/isAuth.js');
    const jwt = (await import('jsonwebtoken')).default;
    const { cache } = await import('../../config/redis.js');
    const req = { cookies: { 'access-token': 'valid.jwt' } };
    const res = mockRes();
    const next = mockNext();

    jest.spyOn(cache, 'get').mockResolvedValue(null);
    jest.spyOn(jwt, 'verify').mockReturnValue({});
    await isAuth(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('restituisce 401 se token malformato (JsonWebTokenError)', async () => {
    const { isAuth } = await import('../../middlewares/isAuth.js');
    const jwt = (await import('jsonwebtoken')).default;
    const { cache } = await import('../../config/redis.js');
    const req = { cookies: { 'access-token': 'malformed' } };
    const res = mockRes();
    const next = mockNext();

    jest.spyOn(cache, 'get').mockResolvedValue(null);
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
    const { isAuth } = await import('../../middlewares/isAuth.js');
    const jwt = (await import('jsonwebtoken')).default;
    const { cache } = await import('../../config/redis.js');
    const req = { cookies: { 'access-token': 'expiredtoken000' } };
    const res = mockRes();
    const next = mockNext();

    jest.spyOn(cache, 'get').mockResolvedValue(null);
    const expiredError = new Error('jwt expired');
    expiredError.name = 'TokenExpiredError';
    jest.spyOn(jwt, 'verify').mockImplementation(() => {
      throw expiredError;
    });

    await isAuth(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('rigenera access token e chiama next() se refresh valido', async () => {
    const refresh = jest.fn().mockResolvedValue({
      statusCode: 200,
      accessToken: 'new.access.token',
      refreshToken: 'new.refresh.token',
    });

    const { isAuth } = await import('../../middlewares/isAuth.js');
    const jwt = (await import('jsonwebtoken')).default;
    const { cache } = await import('../../config/redis.js');
    const authService = (await import('../../services/auth.service.js')).default;
    const req = { cookies: { 'access-token': 'expiredtoken000', 'refresh-token': 'rt.valid' } };
    const res = mockRes();
    const next = mockNext();

    jest.spyOn(authService, 'refresh').mockImplementation(refresh);
    jest.spyOn(cache, 'get').mockResolvedValue(null);
    const expiredError = new Error('jwt expired');
    expiredError.name = 'TokenExpiredError';
    const verifySpy = jest.spyOn(jwt, 'verify');
    verifySpy.mockImplementationOnce(() => {
      throw expiredError;
    });
    verifySpy.mockReturnValueOnce({ userId: 'user-999' });

    await isAuth(req, res, next);

    expect(refresh).toHaveBeenCalled();
    expect(res.cookie).toHaveBeenCalled();
    const cookieCalls = res.cookie.mock.calls.map((c) => c[0]);
    expect(cookieCalls).toContain('access-token');
    expect(req.userId).toBe('user-999');
    expect(next).toHaveBeenCalled();
  });

  it('se cache blacklist non è disponibile prosegue e chiama next()', async () => {
    const { isAuth } = await import('../../middlewares/isAuth.js');
    const jwt = (await import('jsonwebtoken')).default;
    const { cache } = await import('../../config/redis.js');
    const req = { cookies: { 'access-token': 'validtoken000' } };
    const res = mockRes();
    const next = mockNext();

    jest.spyOn(jwt, 'verify').mockReturnValue({ userId: 'user-123' });
    jest.spyOn(cache, 'get').mockRejectedValue(new Error('redis down'));
    await isAuth(req, res, next);

    expect(res.status).not.toHaveBeenCalled();
    expect(req.userId).toBe('user-123');
    expect(next).toHaveBeenCalled();
  });
});
