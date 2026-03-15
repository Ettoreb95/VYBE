/**
 * Test per password.service.js (Blocco B)
 * Copre forgotPassword, requestReset, confirmReset, verifyEmail.
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import bcrypt from 'bcrypt';
import * as passwordService from '../services/auth/password.service.js';
import * as sessionService from '../services/auth/session.service.js';
import UserRepository from '../repositories/user.repository.js';
import { hashSha256Lowercase } from '../utils/crypto.js';

let mongod;
const BASE_USER = {
  name: 'T',
  surname: 'U',
  age: 25,
  country: 'IT',
  sex: 'M',
  userAgent: 'vitest',
};
function makeUser(s = Date.now()) {
  return { ...BASE_USER, username: `pw_${s}`, email: `pw_${s}@test.com`, password: 'TestPass1!' };
}

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
});
afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});
beforeEach(async () => {
  await mongoose.connection.dropDatabase();
});

describe('password.service — requestReset + confirmReset', () => {
  it('genera OTP (devMode) e reimposta la password', async () => {
    const u = makeUser();
    await sessionService.signup(u);
    const req = await passwordService.requestReset({ email: u.email });
    expect(req.statusCode).toBe(200);
    expect(req.debugOtp).toBeDefined();

    const conf = await passwordService.confirmReset({
      email: u.email,
      otp: req.debugOtp,
      newPassword: 'NewPass99!',
    });
    expect(conf.statusCode).toBe(200);

    // Login con nuova password
    const login = await sessionService.signin({
      email: u.email,
      password: 'NewPass99!',
      ip: '127.0.0.1',
      userAgent: 'vitest',
    });
    expect(login.statusCode).toBe(200);
  });

  it('OTP errata → INVALID_OTP', async () => {
    const u = makeUser();
    await sessionService.signup(u);
    await passwordService.requestReset({ email: u.email });
    await expect(
      passwordService.confirmReset({ email: u.email, otp: '000000', newPassword: 'NewPass99!' }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it('email inesistente → 200 anonimo (no leak)', async () => {
    const res = await passwordService.requestReset({ email: `missing_${Date.now()}@test.com` });
    expect(res.statusCode).toBe(200);
    expect(res.debugOtp).toBeUndefined();
  });
});

describe('password.service — forgotPassword', () => {
  it('email inesistente → 200 anonimo', async () => {
    const res = await passwordService.forgotPassword({ email: `none_${Date.now()}@test.com` });
    expect(res.statusCode).toBe(200);
  });

  it('senza email → VALIDATION_ERROR', async () => {
    await expect(passwordService.forgotPassword({ email: null })).rejects.toMatchObject({
      statusCode: 400,
    });
  });
});

describe('password.service — verifyEmail', () => {
  it('verifica OTP valida e marca utente come verificato', async () => {
    const u = makeUser();
    await sessionService.signup(u);
    const user = await UserRepository.findOneWithSelect(
      { emailHash: hashSha256Lowercase(u.email) },
      '+verifyOtp +verifyOtpExpires',
    );
    const otp = '654321';
    user.verifyOtp = await bcrypt.hash(otp, 10);
    user.verifyOtpExpires = Date.now() + 60_000;
    user.isVerified = false;
    await UserRepository.save(user);

    const res = await passwordService.verifyEmail({ email: u.email, otp });
    expect(res.statusCode).toBe(200);
  });

  it('OTP scaduta → EXPIRED_OTP', async () => {
    const u = makeUser();
    await sessionService.signup(u);
    const user = await UserRepository.findOneWithSelect(
      { emailHash: hashSha256Lowercase(u.email) },
      '+verifyOtp +verifyOtpExpires',
    );
    user.verifyOtp = await bcrypt.hash('111111', 10);
    user.verifyOtpExpires = Date.now() - 1;
    user.isVerified = false;
    await UserRepository.save(user);
    await expect(
      passwordService.verifyEmail({ email: u.email, otp: '111111' }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });
});
