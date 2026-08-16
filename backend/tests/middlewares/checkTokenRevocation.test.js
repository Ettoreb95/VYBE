import { describe, it, expect, jest, afterEach } from '@jest/globals';
import { checkTokenRevocation } from '../../middlewares/checkTokenRevocation.js';
import redisClient from '../../config/redis.js';

const makeRes = () => ({
  _status: null,
  _body: null,
  status(code) {
    this._status = code;
    return {
      json: (body) => {
        this._body = body;
      },
    };
  },
});

describe('checkTokenRevocation middleware', () => {
  const originalGet = redisClient.get;

  afterEach(() => {
    redisClient.get = originalGet;
  });

  it('blocks revoked tokens', async () => {
    const req = { auth: { jti: 'revoked-jti' } };
    const res = makeRes();
    const next = jest.fn();

    redisClient.get = jest.fn().mockResolvedValue('1');

    await checkTokenRevocation(req, res, next);

    expect(res._status).toBe(401);
    expect(res._body.code).toBe('TOKEN_REVOKED');
    expect(next).not.toHaveBeenCalled();
  });

  it('allows non-revoked tokens', async () => {
    const req = { auth: { jti: 'active-jti' } };
    const res = makeRes();
    const next = jest.fn();

    redisClient.get = jest.fn().mockResolvedValue(null);

    await checkTokenRevocation(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(res._status).toBeNull();
  });
});
