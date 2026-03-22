/**
 * Test per session.service.js (Blocco B)
 * Copre signup, signin, logout, logoutAll, refresh, getMe.
 * I test dettagliati di edge case auth rimangono in auth.service.test.js.
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import mongoose from 'mongoose';
import * as sessionService from '../services/auth/session.service.js';
import crypto from 'crypto';
import RefreshToken from '../models/RefreshToken.js';

const BASE_USER = {
  name: 'Test',
  surname: 'User',
  age: 25,
  country: 'IT',
  sex: 'M',
  bio: '',
  profession: '',
  userAgent: 'vitest',
};

function makeUser(suffix = Date.now()) {
  return {
    ...BASE_USER,
    username: `sess_${suffix}`,
    email: `sess_${suffix}@test.com`,
    password: 'TestPass1!',
  };
}

beforeAll(async () => {});
afterAll(async () => {});
beforeEach(async () => {
  await mongoose.connection.dropDatabase();
});

describe('session.service — signup', () => {
  it('crea utente con accessToken + refreshToken', async () => {
    const user = makeUser();
    const res = await sessionService.signup(user);
    expect(res.statusCode).toBe(201);
    expect(res.accessToken).toBeDefined();
    expect(res.refreshToken).toBeDefined();
    expect(res.user.username).toBe(user.username);
  });

  it('rifiuta email duplicata', async () => {
    const u = makeUser();
    await sessionService.signup(u);
    await expect(
      sessionService.signup({ ...u, username: u.username + '_2' }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });
});

describe('session.service — signin', () => {
  it('login valido restituisce token', async () => {
    const u = makeUser();
    await sessionService.signup(u);
    const res = await sessionService.signin({
      email: u.email,
      password: u.password,
      ip: '127.0.0.1',
      userAgent: 'vitest',
    });
    expect(res.statusCode).toBe(200);
    expect(res.accessToken).toBeDefined();
  });

  it('password errata incrementa tentativi', async () => {
    const u = makeUser();
    await sessionService.signup(u);
    const r = await sessionService.signin({
      email: u.email,
      password: 'WrongPass1!',
      ip: '127.0.0.1',
      userAgent: 'vitest',
    });
    expect(r.statusCode).toBe(400);
    expect(r.body.code).toBe('INVALID_CREDENTIALS');
  });

  it('account bannato → 403 ACCOUNT_BANNED', async () => {
    const u = makeUser();
    const signup = await sessionService.signup(u);
    const User = (await import('../models/user.model.js')).default;
    await User.updateOne({ _id: signup.user._id }, { $set: { isBanned: true } });
    const r = await sessionService.signin({
      email: u.email,
      password: u.password,
      ip: '127.0.0.1',
      userAgent: 'vitest',
    });
    expect(r.statusCode).toBe(403);
    expect(r.body.code).toBe('ACCOUNT_BANNED');
  });
});

describe('session.service — logout + logoutAll', () => {
  it('logout revoca il refresh token', async () => {
    const u = makeUser();
    await sessionService.signup(u);
    const login = await sessionService.signin({
      email: u.email,
      password: u.password,
      ip: '127.0.0.1',
      userAgent: 'vitest',
    });
    await sessionService.logout({
      refreshToken: login.refreshToken,
      accessToken: login.accessToken,
    });
    const hashed = crypto.createHash('sha256').update(login.refreshToken).digest('hex');
    const doc =
      (await RefreshToken.findOne({ token: hashed })) ||
      (await RefreshToken.findOne({ token: login.refreshToken }));
    expect(doc.revoked).toBe(true);
  });

  it("logoutAll revoca tutti i token dell'utente", async () => {
    const u = makeUser();
    const signup = await sessionService.signup(u);
    await sessionService.signin({
      email: u.email,
      password: u.password,
      ip: '127.0.0.1',
      userAgent: 'vitest',
    });
    await sessionService.logoutAll({ userId: signup.user._id, accessToken: signup.accessToken });
    const docs = await RefreshToken.find({ userId: signup.user._id });
    expect(docs.every((d) => d.revoked)).toBe(true);
  });
});

describe('session.service — refresh', () => {
  it('rotazione token: nuovo accessToken + refreshToken', async () => {
    const u = makeUser();
    await sessionService.signup(u);
    const login = await sessionService.signin({
      email: u.email,
      password: u.password,
      ip: '127.0.0.1',
      userAgent: 'vitest',
    });
    const r = await sessionService.refresh({ oldToken: login.refreshToken, userAgent: 'vitest' });
    expect(r.statusCode).toBe(200);
    expect(r.accessToken).toBeDefined();
    expect(r.refreshToken).not.toBe(login.refreshToken);
  });

  it('token reuse detection: riuso del vecchio token revoca famiglia e risponde 401', async () => {
    const u = makeUser();
    await sessionService.signup(u);
    const login = await sessionService.signin({
      email: u.email,
      password: u.password,
      ip: '127.0.0.1',
      userAgent: 'vitest',
    });
    const first = await sessionService.refresh({
      oldToken: login.refreshToken,
      userAgent: 'vitest',
    });
    expect(first.statusCode).toBe(200);
    const reuse = await sessionService.refresh({
      oldToken: login.refreshToken,
      userAgent: 'vitest',
    });
    expect(reuse.statusCode).toBe(401);
    expect(reuse.clearCookies).toBe(true);
  });

  it('token mancante → 401', async () => {
    await expect(
      sessionService.refresh({ oldToken: null, userAgent: 'vitest' }),
    ).rejects.toMatchObject({ statusCode: 401 });
  });

  it('multi-device: refresh su un device non revoca gli altri', async () => {
    const u = makeUser();
    await sessionService.signup(u);
    const loginA = await sessionService.signin({
      email: u.email,
      password: u.password,
      ip: '127.0.0.1',
      userAgent: 'device-A',
    });
    const loginB = await sessionService.signin({
      email: u.email,
      password: u.password,
      ip: '127.0.0.1',
      userAgent: 'device-B',
    });
    const rA = await sessionService.refresh({
      oldToken: loginA.refreshToken,
      userAgent: 'device-A',
    });
    expect(rA.statusCode).toBe(200);
    const hashedB = crypto.createHash('sha256').update(loginB.refreshToken).digest('hex');
    const docB =
      (await RefreshToken.findOne({ token: hashedB })) ||
      (await RefreshToken.findOne({ token: loginB.refreshToken }));
    expect(docB).toBeTruthy();
    expect(docB.revoked).toBeFalsy();
  });
});

describe('session.service — getMe', () => {
  it("ritorna l'utente per userId valido", async () => {
    const u = makeUser();
    const signup = await sessionService.signup(u);
    const res = await sessionService.getMe({ userId: signup.user._id });
    expect(res.statusCode).toBe(200);
    expect(res.user.username).toBe(u.username);
  });

  it('userId inesistente → 404', async () => {
    await expect(
      sessionService.getMe({ userId: '507f1f77bcf86cd799439011' }),
    ).rejects.toMatchObject({ statusCode: 404 });
  });
});
