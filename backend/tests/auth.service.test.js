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
import { describe, it, expect } from '@jest/globals';
import authService from '../services/auth.service.js';
import User from '../models/user.model.js';
import { hashSha256Lowercase } from '../utils/crypto.js';
import speakeasy from 'speakeasy';
import RefreshToken from '../models/RefreshToken.js';

describe('AuthService', () => {
  const email = `authsvc_${Date.now()}@test.com`;
  const username = `authsvc_${Date.now()}`;
  const password = 'Password123!';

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
    const res1 = await authService.signin({ email, password: wrong, ip: '127.0.0.1', userAgent: 'jest' });
    expect(res1.statusCode).toBe(400);
    // 2°
    const res2 = await authService.signin({ email, password: wrong, ip: '127.0.0.1', userAgent: 'jest' });
    expect(res2.statusCode).toBe(400);
    // 3° scatena lockout
    const res3 = await authService.signin({ email, password: wrong, ip: '127.0.0.1', userAgent: 'jest' });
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
    expect(res.body.code).toBe('FORBIDDEN');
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
    const secret = speakeasy.generateSecret();
    await User.updateOne(
      { _id: user._id },
      { $set: { twoFactorEnabled: true, twoFactorSecret: secret.base32 } },
    );
    // Senza OTP → richiesta
    const noOtp = await authService.signin({ email, password, ip: '127.0.0.1', userAgent: 'jest' });
    expect(noOtp.statusCode).toBe(401);
    expect(noOtp.body.code).toBe('OTP_REQUIRED');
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
    const goodToken = speakeasy.totp({ secret: secret.base32, encoding: 'base32' });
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
    const secret = speakeasy.generateSecret();
    await User.updateOne(
      { _id: user._id },
      { $set: { twoFactorEnabled: true, twoFactorSecret: secret.base32 } },
    );
    // genera un OTP per un time passato oltre la finestra
    const pastToken = speakeasy.totp({
      secret: secret.base32,
      encoding: 'base32',
      time: Math.floor((Date.now() - 120000) / 1000),
    });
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
    await RefreshToken.updateOne({ token: login.refreshToken }, { $set: { revoked: true, revokedAt: new Date() } });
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
});
