import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import bcrypt from 'bcrypt';
import UserRepository from '../repositories/user.repository.js';
import {
  setup2FAService,
  verify2FAService,
  disable2FAService,
  confirmOtpLoginService,
} from '../services/auth/twoFactor.service.js';
import { TOTP, Secret } from 'otpauth';

let mongod;
let testUserId;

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
  const hashedPw = await bcrypt.hash('TestPass1!', 12);
  const user = await UserRepository.create({
    username: `user_${Date.now()}`,
    email: `test${Date.now()}@example.com`,
    emailHash: `hash${Date.now()}`,
    password: hashedPw,
  });
  testUserId = user._id.toString();
});

// Helper: genera un OTP valido dato un secret base32
function generateValidOtp(secretBase32) {
  const totp = new TOTP({
    secret: Secret.fromBase32(secretBase32),
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
  });
  return totp.generate();
}

describe('2FA — Setup', () => {
  it('genera secret + QR code e salva secret cifrato', async () => {
    const res = await setup2FAService({ userId: testUserId });
    expect(res.statusCode).toBe(200);
    expect(res.body.data.otpauthUrl).toContain('otpauth://totp/');
    expect(res.body.data.qrCodeSvg).toContain('<svg');
    // twoFactorEnabled deve essere ancora false
    const user = await UserRepository.findByIdWithSelect(
      testUserId,
      '+twoFactorEnabled +twoFactorSecret',
    );
    expect(user.twoFactorEnabled).toBe(false);
    expect(user.twoFactorSecret).toBeTruthy();
  });

  it('fallisce se 2FA già attivo', async () => {
    await UserRepository.updateOne({ _id: testUserId }, { $set: { twoFactorEnabled: true } });
    await expect(setup2FAService({ userId: testUserId })).rejects.toThrow('2FA già attivo');
  });
});

describe('2FA — Verify (attivazione)', () => {
  it('attiva 2FA con OTP valida e restituisce backup codes', async () => {
    const setup = await setup2FAService({ userId: testUserId });
    const secretBase32 = setup.body.data.secretBase32;
    const otp = generateValidOtp(secretBase32);

    const res = await verify2FAService({ userId: testUserId, otp });
    expect(res.statusCode).toBe(200);
    expect(res.body.data.backupCodes).toHaveLength(10);

    const user = await UserRepository.findByIdWithSelect(testUserId, '+twoFactorEnabled');
    expect(user.twoFactorEnabled).toBe(true);
  });

  it('rifiuta OTP errata', async () => {
    await setup2FAService({ userId: testUserId });
    await expect(verify2FAService({ userId: testUserId, otp: '000000' })).rejects.toThrow(
      'OTP non valida',
    );
  });

  it('fallisce se setup non eseguito', async () => {
    await expect(verify2FAService({ userId: testUserId, otp: '123456' })).rejects.toThrow(
      'setup 2FA',
    );
  });
});

describe('2FA — Disable', () => {
  it('disabilita 2FA con password + OTP corrette', async () => {
    const setup = await setup2FAService({ userId: testUserId });
    const secretBase32 = setup.body.data.secretBase32;
    await verify2FAService({ userId: testUserId, otp: generateValidOtp(secretBase32) });

    const otp2 = generateValidOtp(secretBase32);
    const res = await disable2FAService({ userId: testUserId, password: 'TestPass1!', otp: otp2 });
    expect(res.statusCode).toBe(200);

    const user = await UserRepository.findByIdWithSelect(
      testUserId,
      '+twoFactorEnabled +twoFactorSecret',
    );
    expect(user.twoFactorEnabled).toBe(false);
    expect(user.twoFactorSecret).toBeFalsy();
  });

  it('rifiuta password errata', async () => {
    const setup = await setup2FAService({ userId: testUserId });
    const otp = generateValidOtp(setup.body.data.secretBase32);
    await verify2FAService({
      userId: testUserId,
      otp: generateValidOtp(setup.body.data.secretBase32),
    });
    await expect(
      disable2FAService({ userId: testUserId, password: 'WrongPass!', otp }),
    ).rejects.toThrow('Password non corretta');
  });
});

describe('2FA — confirmOtpLogin', () => {
  it('valida OTP corretta nel flow login', async () => {
    const setup = await setup2FAService({ userId: testUserId });
    const secretBase32 = setup.body.data.secretBase32;
    await verify2FAService({ userId: testUserId, otp: generateValidOtp(secretBase32) });

    const otp = generateValidOtp(secretBase32);
    const res = await confirmOtpLoginService({ userId: testUserId, otp });
    expect(res.statusCode).toBe(200);
    expect(res.valid).toBe(true);
  });

  it('accetta backup code valido e lo consuma', async () => {
    const setup = await setup2FAService({ userId: testUserId });
    const secretBase32 = setup.body.data.secretBase32;
    const verifyRes = await verify2FAService({
      userId: testUserId,
      otp: generateValidOtp(secretBase32),
    });
    const backupCode = verifyRes.body.data.backupCodes[0];

    const res = await confirmOtpLoginService({ userId: testUserId, otp: backupCode });
    expect(res.statusCode).toBe(200);

    // Verifica che il backup code sia stato consumato
    const user = await UserRepository.findByIdWithSelect(testUserId, '+twoFactorBackupCodes');
    expect(user.twoFactorBackupCodes).toHaveLength(9);
  });

  it('rifiuta OTP invalida e backup code errato', async () => {
    const setup = await setup2FAService({ userId: testUserId });
    await verify2FAService({
      userId: testUserId,
      otp: generateValidOtp(setup.body.data.secretBase32),
    });
    await expect(confirmOtpLoginService({ userId: testUserId, otp: 'XXXXXXXXXX' })).rejects.toThrow(
      'OTP non valida',
    );
  });
});
