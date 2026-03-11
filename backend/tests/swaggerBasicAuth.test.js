/**
 * @jest-environment node
 */
import { describe, it, expect, jest } from '@jest/globals';
import bcrypt from 'bcryptjs';
import swaggerBasicAuth from '../middlewares/swaggerBasicAuth.js';

const makeRes = () => {
  const res = {};
  res.setHeader = jest.fn();
  res.status = jest.fn().mockReturnThis();
  res.json = jest.fn().mockReturnThis();
  return res;
};

describe('swaggerBasicAuth middleware', () => {
  it('allows request with correct basic auth', async () => {
    const user = 'tester';
    const pass = 'secret';
    const hash = await bcrypt.hash(pass, 4);
    const mw = swaggerBasicAuth(user, hash);
    const token = Buffer.from(`${user}:${pass}`).toString('base64');
    const req = { headers: { authorization: `Basic ${token}` } };
    const res = makeRes();
    const next = jest.fn();

    await mw(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });

  it('rejects request with invalid basic auth', async () => {
    const user = 'tester';
    const pass = 'secret';
    const hash = await bcrypt.hash(pass, 4);
    const mw = swaggerBasicAuth(user, hash);
    const badToken = Buffer.from(`${user}:wrong`).toString('base64');
    const req = { headers: { authorization: `Basic ${badToken}` } };
    const res = makeRes();
    const next = jest.fn();

    await mw(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.setHeader).toHaveBeenCalledWith('WWW-Authenticate', 'Basic realm="API Docs"');
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalled();
  });
});

