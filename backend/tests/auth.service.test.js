/**
 * @jest-environment node
 */
// TODO AuthService Flussi & Test Coverage Map:
// - signup: implementato, test positivo coperto
// - signin (senza 2FA): implementato, test positivo/negativo da ampliare (lockout/loginAttempts)
// - signin (con 2FA): implementato in AuthService (otp), test success/fail/expired da aggiungere
// - refresh token: rotazione + revoca famiglia in caso di reuse, test positivi/negativi da ampliare
// - logout/logout-all: blacklist access + revoca refresh, test di revoca/assert 401 su token blacklisted
// - reset password (forgot/request/confirm): implementato, test unit da aggiungere
// - banned/blocked user: impedire login se isBanned=true, test negativo da aggiungere
import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import authService from '../services/auth.service.js';
import User from '../models/user.model.js';
import { hashSha256Lowercase } from '../utils/crypto.js';
import { authenticator, totp } from 'otplib';
import RefreshToken from '../models/RefreshToken.js';
import bcrypt from 'bcrypt';
import nodemailer from 'nodemailer';

describe('AuthService', () => {
  let email;
  let username;
  const password = 'Password123!';

  beforeEach(() => {
    const ts = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
    email = `authsvc${ts}@test.com`;
    username = `authsvc${ts}`;
  });

  it('signup crea utente e token', async () => {
    const res = await authService.signup({
      username,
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
    expect(res.statusCode).toBe(201);
    expect(res.user).toBeDefined();
    expect(res.accessToken).toBeDefined();
    expect(res.refreshToken).toBeDefined();
  });

  it("signup fallisce se l'email di conferma non parte e rimuove l'utente creato", async () => {
    const originalNodeEnv = process.env.NODE_ENV;
    process.env.EMAIL_PROVIDER = 'smtp';
    process.env.EMAIL_FROM = 'Edithia Bot <edithia.bot@gmail.com>';
    process.env.BREVO_SMTP_HOST = 'smtp-relay.brevo.com';
    process.env.BREVO_SMTP_PORT = '587';
    process.env.BREVO_SMTP_USER = 'apikey';
    process.env.BREVO_SMTP_KEY = 'brevo-secret';
    process.env.NODE_ENV = 'production';
    nodemailer.createTransport.mockImplementation(() => ({
      sendMail: jest.fn().mockRejectedValue(new Error('smtp down')),
    }));

    try {
      await expect(
        authService.signup({
          username,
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
        }),
      ).rejects.toMatchObject({
        statusCode: 503,
        code: 'EMAIL_DELIVERY_FAILED',
      });

      const user = await User.findOne({ emailHash: hashSha256Lowercase(email) });
      expect(user).toBeNull();
    } finally {
      process.env.NODE_ENV = originalNodeEnv;
    }
  });

  it('signup valida username/email/password e dati personali', async () => {
    try {
      await authService.signup({
        username: 'ab',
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
      throw new Error('Expected validation error');
    } catch (err) {
      expect(err.statusCode).toBe(400);
      expect(err.code).toBe('VALIDATION_ERROR');
      expect(err.field).toBe('username');
    }

    try {
      await authService.signup({
        username,
        email: 'bad',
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
      throw new Error('Expected validation error');
    } catch (err) {
      expect(err.statusCode).toBe(400);
      expect(err.code).toBe('VALIDATION_ERROR');
      expect(err.field).toBe('email');
    }

    try {
      await authService.signup({
        username,
        email,
        password: 'weak',
        name: 'Test',
        surname: 'User',
        age: 30,
        country: 'IT',
        sex: 'M',
        bio: 'bio',
        profession: 'dev',
        userAgent: 'jest',
      });
      throw new Error('Expected validation error');
    } catch (err) {
      expect(err.statusCode).toBe(400);
      expect(err.code).toBe('VALIDATION_ERROR');
      expect(err.field).toBe('password');
    }

    try {
      await authService.signup({
        username,
        email,
        password,
        name: 'Test',
        surname: 'User',
        age: 12,
        country: 'IT',
        sex: 'M',
        bio: 'bio',
        profession: 'dev',
        userAgent: 'jest',
      });
      throw new Error('Expected validation error');
    } catch (err) {
      expect(err.statusCode).toBe(400);
      expect(err.code).toBe('VALIDATION_ERROR');
    }
  });

  it('signup gestisce collisioni emailHash con case diversa', async () => {
    await authService.signup({
      username: 'caseuser',
      email: 'Case@Test.com',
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

    try {
      await authService.signup({
        username: 'caseuser',
        email: 'case@test.com',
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
      throw new Error('Expected validation error');
    } catch (err) {
      expect(err.statusCode).toBe(400);
      expect(err.code).toBe('VALIDATION_ERROR');
      expect(err.field).toBe('username');
    }

    try {
      await authService.signup({
        username: 'caseuser2',
        email: 'case@test.com',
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
      throw new Error('Expected USER_EXISTS');
    } catch (err) {
      expect(err.statusCode).toBe(400);
      expect(err.code).toBe('USER_EXISTS');
    }
  });

  it('signin con credenziali valide', async () => {
    await authService.signup({
      username,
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
    const res = await authService.signin({
      email,
      password,
      ip: '127.0.0.1',
      userAgent: 'jest',
    });
    expect(res.statusCode).toBe(200);
    expect(res.user).toBeDefined();
    expect(res.accessToken).toBeDefined();
    expect(res.refreshToken).toBeDefined();
  });

  it('refresh ruota i token e revoca il precedente', async () => {
    await authService.signup({
      username,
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
    const login = await authService.signin({
      email,
      password,
      ip: '127.0.0.1',
      userAgent: 'jest',
    });
    const res = await authService.refresh({
      oldToken: login.refreshToken,
      userAgent: 'jest',
    });
    expect(res.statusCode).toBe(200);
    expect(res.accessToken).toBeDefined();
    expect(res.refreshToken).toBeDefined();
  });

  it('logout singolo e logout-all non errorano', async () => {
    await authService.signup({
      username,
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
    const login = await authService.signin({
      email,
      password,
      ip: '127.0.0.1',
      userAgent: 'jest',
    });
    const out1 = await authService.logout({
      userId: login.user._id,
      accessToken: login.accessToken,
      refreshToken: login.refreshToken,
    });
    expect(out1.statusCode).toBe(200);
    const outAll = await authService.logoutAll({
      userId: login.user._id,
      accessToken: login.accessToken,
    });
    expect(outAll.statusCode).toBe(200);
  });

  it('incrementa loginAttempts e blocca dopo 3 tentativi falliti', async () => {
    await authService.signup({
      username,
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
    const wrong = 'Password123!WRONG';
    // 1° tentativo
    const res1 = await authService.signin({
      email,
      password: wrong,
      ip: '127.0.0.1',
      userAgent: 'jest',
    });
    expect(res1.statusCode).toBe(400);
    // 2°
    const res2 = await authService.signin({
      email,
      password: wrong,
      ip: '127.0.0.1',
      userAgent: 'jest',
    });
    expect(res2.statusCode).toBe(400);
    // 3° scatena lockout
    const res3 = await authService.signin({
      email,
      password: wrong,
      ip: '127.0.0.1',
      userAgent: 'jest',
    });
    expect(res3.statusCode).toBe(400);
    // account ora bloccato
    const res4 = await authService.signin({ email, password, ip: '127.0.0.1', userAgent: 'jest' });
    expect(res4.statusCode).toBe(429);
    expect(res4.body.code).toBe('ACCOUNT_LOCKED');
  });

  it('resetta loginAttempts e loginLockedUntil dopo login riuscito', async () => {
    await authService.signup({
      username,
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
    const res = await authService.signin({ email, password, ip: '127.0.0.1', userAgent: 'jest' });
    expect(res.statusCode).toBe(200);
    const user = await User.findOne({ emailHash: hashSha256Lowercase(email) });
    expect(user.loginAttempts).toBe(0);
    expect(user.loginLockedUntil).toBeNull();
  });

  it('impedisce login se utente è bannato', async () => {
    await authService.signup({
      username,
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
    const user = await User.findOne({ emailHash: hashSha256Lowercase(email) });
    await User.updateOne({ _id: user._id }, { $set: { isBanned: true } });
    const res = await authService.signin({ email, password, ip: '127.0.0.1', userAgent: 'jest' });
    expect(res.statusCode).toBe(403);
    expect(res.body.code).toBe('ACCOUNT_BANNED');
    // ripristina per i test successivi
    await User.updateOne({ _id: user._id }, { $set: { isBanned: false } });
  });

  it('signin con 2FA attivo: richiede OTP, accetta OTP valida, rifiuta errata', async () => {
    await authService.signup({
      username,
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
    const user = await User.findOne({ emailHash: hashSha256Lowercase(email) });
    const secret = authenticator.generateSecret();
    await User.updateOne(
      { _id: user._id },
      { $set: { twoFactorEnabled: true, twoFactorSecret: secret } },
    );
    // Senza OTP → richiesta
    const noOtp = await authService.signin({ email, password, ip: '127.0.0.1', userAgent: 'jest' });
    expect(noOtp.statusCode).toBe(200);
    expect(noOtp.body.code).toBe('OTP_REQUIRED');
    expect(noOtp.body.requiresOtp).toBe(true);
    expect(noOtp.body.tempToken).toBeTruthy();
    // OTP errata
    const badOtp = await authService.signin({
      email,
      password,
      ip: '127.0.0.1',
      userAgent: 'jest',
      otp: '000000',
    });
    expect(badOtp.statusCode).toBe(401);
    expect(badOtp.body.code).toBe('INVALID_OTP');
    // OTP valida
    const goodToken = totp.generate(secret);
    const ok = await authService.signin({
      email,
      password,
      ip: '127.0.0.1',
      userAgent: 'jest',
      otp: String(goodToken),
    });
    expect(ok.statusCode).toBe(200);
    expect(ok.accessToken).toBeDefined();
    // cleanup
    await User.updateOne(
      { _id: user._id },
      { $set: { twoFactorEnabled: false, twoFactorSecret: null } },
    );
  });

  it('signin fallisce con email inesistente', async () => {
    try {
      await authService.signin({
        email: `missing_${Date.now()}@nowhere.com`,
        password: 'Password123!',
        ip: '127.0.0.1',
        userAgent: 'jest',
      });
      throw new Error('Expected INVALID_CREDENTIALS error');
    } catch (err) {
      expect(err.statusCode).toBe(400);
      expect(err.code).toBe('INVALID_CREDENTIALS');
    }
  });

  it('signin blocca la email non verificata quando REQUIRE_EMAIL_VERIFICATION=true', async () => {
    await authService.signup({
      username,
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
    const user = await User.findOne({ emailHash: hashSha256Lowercase(email) });
    user.isVerified = false;
    await user.save();

    const prev = process.env.REQUIRE_EMAIL_VERIFICATION;
    process.env.REQUIRE_EMAIL_VERIFICATION = 'true';
    try {
      const res = await authService.signin({
        email,
        password,
        ip: '127.0.0.1',
        userAgent: 'jest',
      });
      expect(res.statusCode).toBe(403);
      expect(res.body.code).toBe('EMAIL_NOT_VERIFIED');
    } finally {
      if (prev === undefined) delete process.env.REQUIRE_EMAIL_VERIFICATION;
      else process.env.REQUIRE_EMAIL_VERIFICATION = prev;
    }
  });

  it('signin consente la email non verificata quando REQUIRE_EMAIL_VERIFICATION=false', async () => {
    await authService.signup({
      username,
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
    const user = await User.findOne({ emailHash: hashSha256Lowercase(email) });
    user.isVerified = false;
    await user.save();

    const prev = process.env.REQUIRE_EMAIL_VERIFICATION;
    process.env.REQUIRE_EMAIL_VERIFICATION = 'false';
    try {
      const res = await authService.signin({
        email,
        password,
        ip: '127.0.0.1',
        userAgent: 'jest',
      });
      expect(res.statusCode).toBe(200);
    } finally {
      if (prev === undefined) delete process.env.REQUIRE_EMAIL_VERIFICATION;
      else process.env.REQUIRE_EMAIL_VERIFICATION = prev;
    }
  });

  it('signin con 2FA attivo: OTP scaduta viene rifiutata', async () => {
    await authService.signup({
      username,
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
    const user = await User.findOne({ emailHash: hashSha256Lowercase(email) });
    const secret = authenticator.generateSecret();
    await User.updateOne(
      { _id: user._id },
      { $set: { twoFactorEnabled: true, twoFactorSecret: secret } },
    );
    // genera un OTP per un time passato oltre la finestra
    const pastToken = totp.generate(secret, { epoch: Date.now() - 120000 });
    const res = await authService.signin({
      email,
      password,
      ip: '127.0.0.1',
      userAgent: 'jest',
      otp: String(pastToken),
    });
    expect(res.statusCode).toBe(401);
    expect(res.body.code).toBe('INVALID_OTP');
    await User.updateOne(
      { _id: user._id },
      { $set: { twoFactorEnabled: false, twoFactorSecret: null } },
    );
  });

  it('refresh con token revocato o scaduto ritorna 401 e clearCookies', async () => {
    await authService.signup({
      username,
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
    const login = await authService.signin({ email, password, ip: '127.0.0.1', userAgent: 'jest' });
    // Revoca manuale del refresh token
    await RefreshToken.updateOne(
      { token: login.refreshToken },
      { $set: { revoked: true, revokedAt: new Date() } },
    );
    const res = await authService.refresh({ oldToken: login.refreshToken, userAgent: 'jest' });
    expect(res.statusCode).toBe(401);
    expect(res.clearCookies).toBe(true);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('refresh con token scaduto ritorna 401 e clearCookies', async () => {
    await authService.signup({
      username,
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
    const login = await authService.signin({ email, password, ip: '127.0.0.1', userAgent: 'jest' });
    await RefreshToken.updateOne(
      { token: login.refreshToken },
      { $set: { expiresAt: new Date(Date.now() - 1000) } },
    );
    const res = await authService.refresh({ oldToken: login.refreshToken, userAgent: 'jest' });
    expect(res.statusCode).toBe(401);
    expect(res.clearCookies).toBe(true);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('reset password: requestReset genera OTP e confirmReset aggiorna password', async () => {
    await authService.signup({
      username,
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
    const req = await authService.requestReset({ email });
    expect(req.statusCode).toBe(200);
    expect(req.message).toBeDefined();
    const debugOtp = req.debugOtp; // disponibile in NODE_ENV !== production
    expect(debugOtp).toBeDefined();
    const conf = await authService.confirmReset({
      email,
      otp: debugOtp,
      newPassword: 'Password456!',
    });
    expect(conf.statusCode).toBe(200);
    // login con nuova password
    const loginNew = await authService.signin({
      email,
      password: 'Password456!',
      ip: '127.0.0.1',
      userAgent: 'jest',
    });
    expect(loginNew.statusCode).toBe(200);
  });

  it('reset password: OTP errata viene rifiutata', async () => {
    await authService.signup({
      username,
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
    const req = await authService.requestReset({ email });
    expect(req.statusCode).toBe(200);
    try {
      await authService.confirmReset({
        email,
        otp: '000000',
        newPassword: 'Password789!',
      });
      throw new Error('Expected INVALID_OTP error');
    } catch (err) {
      expect(err.statusCode).toBe(400);
      expect(err.code).toBe('INVALID_OTP');
    }
  });

  it('silent refresh ruota il refresh token e mantiene la stessa family', async () => {
    // Signup + Signin per ottenere refresh token iniziale
    await authService.signup({
      username,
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
    const login = await authService.signin({ email, password, ip: '127.0.0.1', userAgent: 'jest' });
    const original = await RefreshToken.findOne({ token: login.refreshToken });
    expect(original).toBeTruthy();
    const family = original.family;
    // Esegui refresh silente (stessa logica usata dal middleware)
    const refreshed = await authService.refresh({
      oldToken: login.refreshToken,
      userAgent: 'jest',
    });
    expect(refreshed.statusCode).toBe(200);
    expect(refreshed.refreshToken).toBeDefined();
    // Vecchio revocato
    const oldDoc = await RefreshToken.findOne({ token: login.refreshToken });
    expect(oldDoc.revoked).toBe(true);
    expect(oldDoc.revokedAt).toBeTruthy();
    // Nuovo con stessa family
    const newDoc = await RefreshToken.findOne({ token: refreshed.refreshToken });
    expect(newDoc).toBeTruthy();
    expect(String(newDoc.family)).toBe(String(family));
  });

  it('logout revoca refresh token fornito', async () => {
    await authService.signup({
      username,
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
    const login = await authService.signin({ email, password, ip: '127.0.0.1', userAgent: 'jest' });
    const out = await authService.logout({
      userId: login.user._id,
      accessToken: login.accessToken,
      refreshToken: login.refreshToken,
    });
    expect(out.statusCode).toBe(200);
    const rt = await RefreshToken.findOne({ token: login.refreshToken });
    expect(rt.revoked).toBe(true);
    expect(rt.revokedAt).toBeTruthy();
  });

  it('signup fallisce se email già registrata', async () => {
    await authService.signup({
      username,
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
    try {
      await authService.signup({
        username: `${username}2`,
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
      throw new Error('Expected validation error');
    } catch (err) {
      expect(err.statusCode).toBe(400);
      expect(err.code).toBe('VALIDATION_ERROR');
      expect(err.field).toBe('email');
    }
  });

  it('signin fallisce su email non valida e password non valida', async () => {
    try {
      await authService.signin({ email: 'bad', password, ip: '127.0.0.1', userAgent: 'jest' });
      throw new Error('Expected validation error');
    } catch (err) {
      expect(err.statusCode).toBe(400);
      expect(err.code).toBe('VALIDATION_ERROR');
      expect(err.field).toBe('email');
    }
    try {
      await authService.signin({
        email,
        password: 'short',
        ip: '127.0.0.1',
        userAgent: 'jest',
      });
      throw new Error('Expected validation error');
    } catch (err) {
      expect(err.statusCode).toBe(400);
      expect(err.code).toBe('VALIDATION_ERROR');
      expect(err.field).toBe('password');
    }
  });

  it('signin aggiorna hash password se costo bcrypt < 12', async () => {
    await authService.signup({
      username,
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
    const user = await User.findOne({ emailHash: hashSha256Lowercase(email) });
    user.password = await bcrypt.hash(password, 10);
    await user.save();
    const res = await authService.signin({ email, password, ip: '127.0.0.1', userAgent: 'jest' });
    expect(res.statusCode).toBe(200);
    const updated = await User.findById(user._id);
    expect(String(updated.password).startsWith('$2b$12$')).toBe(true);
  });

  it('refresh fallisce se token mancante o sconosciuto', async () => {
    try {
      await authService.refresh({ oldToken: null, userAgent: 'jest' });
      throw new Error('Expected UNAUTHORIZED');
    } catch (err) {
      expect(err.statusCode).toBe(401);
      expect(err.code).toBe('UNAUTHORIZED');
    }
    try {
      await authService.refresh({ oldToken: 'missing-token', userAgent: 'jest' });
      throw new Error('Expected UNAUTHORIZED');
    } catch (err) {
      expect(err.statusCode).toBe(401);
      expect(err.code).toBe('UNAUTHORIZED');
    }
  });

  it('refresh rileva reuse (secondo uso dello stesso refresh) e richiede clearCookies', async () => {
    await authService.signup({
      username,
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
    const login = await authService.signin({ email, password, ip: '127.0.0.1', userAgent: 'jest' });
    const first = await authService.refresh({ oldToken: login.refreshToken, userAgent: 'jest' });
    expect(first.statusCode).toBe(200);
    const second = await authService.refresh({ oldToken: login.refreshToken, userAgent: 'jest' });
    expect(second.statusCode).toBe(401);
    expect(second.clearCookies).toBe(true);
    expect(second.body.code).toBe('UNAUTHORIZED');
  });

  it('getMe ritorna 404 se userId non esiste', async () => {
    try {
      await authService.getMe({ userId: '507f1f77bcf86cd799439011' });
      throw new Error('Expected NOT_FOUND');
    } catch (err) {
      expect(err.statusCode).toBe(404);
      expect(err.code).toBe('NOT_FOUND');
    }
  });

  it('verifyEmail verifica OTP valida e marca utente verificato', async () => {
    await authService.signup({
      username,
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
    const user = await User.findOne({ emailHash: hashSha256Lowercase(email) });
    const otp = '123456';
    user.verifyOtp = await bcrypt.hash(otp, 10);
    user.verifyOtpExpires = Date.now() + 60_000;
    user.isVerified = false;
    await user.save();
    const res = await authService.verifyEmail({ email, otp });
    expect(res.statusCode).toBe(200);
    const updated = await User.findById(user._id).select('+verifyOtp');
    expect(updated.isVerified).toBe(true);
    expect(updated.verifyOtp).toBeNull();
  });

  it('verifyEmail rifiuta OTP scaduta o errata', async () => {
    await authService.signup({
      username,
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
    const user = await User.findOne({ emailHash: hashSha256Lowercase(email) });
    user.verifyOtp = await bcrypt.hash('111111', 10);
    user.verifyOtpExpires = Date.now() - 1;
    user.isVerified = false;
    await user.save();
    try {
      await authService.verifyEmail({ email, otp: '111111' });
      throw new Error('Expected EXPIRED_OTP');
    } catch (err) {
      expect(err.statusCode).toBe(400);
      expect(err.code).toBe('EXPIRED_OTP');
    }

    user.verifyOtp = await bcrypt.hash('222222', 10);
    user.verifyOtpExpires = Date.now() + 60_000;
    await user.save();
    try {
      await authService.verifyEmail({ email, otp: '000000' });
      throw new Error('Expected INVALID_OTP');
    } catch (err) {
      expect(err.statusCode).toBe(400);
      expect(err.code).toBe('INVALID_OTP');
    }
  });

  it('verifyEmail fallisce se parametri mancanti o utente inesistente', async () => {
    try {
      await authService.verifyEmail({ email: null, otp: null });
      throw new Error('Expected VALIDATION_ERROR');
    } catch (err) {
      expect(err.statusCode).toBe(400);
      expect(err.code).toBe('VALIDATION_ERROR');
    }

    try {
      await authService.verifyEmail({ email: `missing_${Date.now()}@test.com`, otp: '123456' });
      throw new Error('Expected NOT_FOUND');
    } catch (err) {
      expect(err.statusCode).toBe(404);
      expect(err.code).toBe('NOT_FOUND');
    }
  });

  it('requestReset valida email e non espone debugOtp in produzione', async () => {
    try {
      await authService.requestReset({ email: 'bad' });
      throw new Error('Expected VALIDATION_ERROR');
    } catch (err) {
      expect(err.statusCode).toBe(400);
      expect(err.code).toBe('VALIDATION_ERROR');
    }

    const resMissing = await authService.requestReset({ email: `missing_${Date.now()}@test.com` });
    expect(resMissing.statusCode).toBe(200);
    expect(resMissing.message).toBeDefined();

    await authService.signup({
      username,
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
    const prevEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    const resProd = await authService.requestReset({ email });
    expect(resProd.statusCode).toBe(200);
    expect(resProd.debugOtp).toBeUndefined();
    process.env.NODE_ENV = prevEnv;
  });

  it('confirmReset fallisce su campi mancanti e password non valida', async () => {
    try {
      await authService.confirmReset({ email: null, otp: null, newPassword: null });
      throw new Error('Expected VALIDATION_ERROR');
    } catch (err) {
      expect(err.statusCode).toBe(400);
      expect(err.code).toBe('VALIDATION_ERROR');
    }

    await authService.signup({
      username,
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
    const user = await User.findOne({ emailHash: hashSha256Lowercase(email) });
    user.resetOtp = await bcrypt.hash('123456', 10);
    user.resetOtpExpires = Date.now() + 60_000;
    await user.save();

    try {
      await authService.confirmReset({ email, otp: '123456', newPassword: 'short' });
      throw new Error('Expected VALIDATION_ERROR');
    } catch (err) {
      expect(err.statusCode).toBe(400);
      expect(err.code).toBe('VALIDATION_ERROR');
      expect(err.field).toBe('password');
    }
  });

  it('logoutAll fallisce senza userId e supporta accessToken opzionale', async () => {
    try {
      await authService.logoutAll({ userId: null, accessToken: null });
      throw new Error('Expected UNAUTHORIZED');
    } catch (err) {
      expect(err.statusCode).toBe(401);
      expect(err.code).toBe('UNAUTHORIZED');
    }

    await authService.signup({
      username,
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
    const user = await User.findOne({ emailHash: hashSha256Lowercase(email) });
    const res = await authService.logoutAll({ userId: user._id, accessToken: null });
    expect(res.statusCode).toBe(200);
  });

  it('refresh reuse senza family non revoca famiglia', async () => {
    await authService.signup({
      username,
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
    const login = await authService.signin({ email, password, ip: '127.0.0.1', userAgent: 'jest' });
    await RefreshToken.updateOne(
      { token: login.refreshToken },
      { $set: { revoked: true, revokedAt: new Date(), family: '' } },
    );
    const res = await authService.refresh({ oldToken: login.refreshToken, userAgent: 'jest' });
    expect(res.statusCode).toBe(401);
    expect(res.clearCookies).toBe(true);
  });

  it('forgotPassword ritorna 200 se utente non esiste', async () => {
    const res = await authService.forgotPassword({ email: `missing_${Date.now()}@test.com` });
    expect(res.statusCode).toBe(200);
    expect(res.message).toBeDefined();
  });

  it('forgotPassword invia email (mock) e salva resetPasswordToken', async () => {
    process.env.FRONTEND_URL = 'http://localhost:5173';
    process.env.SMTP_HOST = 'smtp.test';
    process.env.SMTP_PORT = '2525';
    process.env.SMTP_USER = 'user@test';
    process.env.SMTP_PASS = 'pass';
    nodemailer.createTransport.mockImplementation(() => ({
      sendMail: jest.fn().mockResolvedValue(true),
    }));
    await authService.signup({
      username,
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
    const res = await authService.forgotPassword({ email });
    expect(res.statusCode).toBe(200);
    expect(nodemailer.createTransport).toHaveBeenCalled();
    const user = await User.findOne({ emailHash: hashSha256Lowercase(email) }).select(
      '+resetPasswordToken +resetPasswordExpires',
    );
    expect(user.resetPasswordToken).toBeTruthy();
    expect(user.resetPasswordExpires).toBeTruthy();
  });

  it('forgotPassword gestisce fallimento invio email e ripulisce campi', async () => {
    process.env.FRONTEND_URL = 'http://localhost:5173';
    process.env.SMTP_HOST = 'smtp.test';
    process.env.SMTP_PORT = '2525';
    process.env.SMTP_USER = 'user@test';
    process.env.SMTP_PASS = 'pass';
    nodemailer.createTransport.mockImplementation(() => ({
      sendMail: jest.fn().mockRejectedValue(new Error('fail')),
    }));
    await authService.signup({
      username,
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
    try {
      await authService.forgotPassword({ email });
      throw new Error('Expected INTERNAL_ERROR');
    } catch (err) {
      expect(err.statusCode).toBe(500);
      expect(err.code).toBe('INTERNAL_ERROR');
    }
    const user = await User.findOne({ emailHash: hashSha256Lowercase(email) }).select(
      '+resetPasswordToken +resetPasswordExpires',
    );
    expect(user.resetPasswordToken).toBeUndefined();
    expect(user.resetPasswordExpires).toBeUndefined();
  });
});
