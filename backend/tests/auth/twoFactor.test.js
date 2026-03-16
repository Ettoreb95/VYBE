import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import User from '../../models/user.model.js';
import { TOTP, Secret } from 'otpauth';

function getCookie(res, name) {
  const cookies = res.headers['set-cookie'] || [];
  const found = cookies.find((c) => c.startsWith(`${name}=`));
  return found ? found.split(';')[0].split('=')[1] : null;
}

function generateOtpFromBase32(secretBase32) {
  const totp = new TOTP({
    secret: Secret.fromBase32(secretBase32),
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
  });
  return totp.generate();
}

describe('2FA TOTP Flow', () => {
  let app;
  let agent;
  const email = `user${Date.now()}@example.com`;
  const password = 'StrongPass1!';
  let accessToken; // cookie value
  let refreshToken; // cookie value

  beforeAll(async () => {
    process.env.DISABLE_RATE_LIMIT = 'true';
    // Import app after mocking
    ({ app } = await import('../../app.js'));
    agent = request.agent(app);
    // Ensure DB connection is available from test setup
    if (mongoose.connection.readyState === 0) {
      throw new Error('Mongo not connected in tests');
    }
  });

  afterAll(async () => {
    // No explicit close; test setup handles disconnect
  });

  async function getCsrf(agent) {
    const r = await agent.get('/api/v1/auth/csrf-token');
    const token = r.body?.data?.token;
    return token;
  }

  it('setup2FA restituisce otpauth:// URI valido', async () => {
    // create user directly
    const hashed = await bcrypt.hash(password, 12);
    await User.create({
      username: `u_${Date.now()}`,
      email,
      emailHash: `hash_${Date.now()}`,
      password: hashed,
    });

    // Signin to get cookies
    const signRes = await agent.post('/api/v1/auth/signin').send({ email, password });
    expect(signRes.status).toBe(200);
    accessToken = getCookie(signRes, 'access_token');
    expect(accessToken).toBeTruthy();

    const csrf = await getCsrf(agent);
    // Setup 2FA
    const res = await agent
      .post('/api/v1/auth/2fa/setup')
      .set('Cookie', [`access_token=${accessToken}`])
      .set('x-csrf-token', csrf)
      .send({});
    expect(res.status).toBe(200);
    expect(res.body.data.otpauthUrl).toContain('otpauth://totp/');
    expect(res.body.data.qrCodeSvg).toContain('<svg');
    expect(res.body.data.secretBase32).toBeTruthy();
  });

  it('verify2FA con OTP corretto attiva twoFactorEnabled', async () => {
    // Assume user existing from previous test has secret set; fetch it
    const user = await User.findOne({ email: { $exists: true } }).select('+twoFactorSecret');
    expect(user).toBeTruthy();
    const csrf = await getCsrf(agent);
    const setupRes = await agent
      .post('/api/v1/auth/2fa/setup')
      .set('Cookie', [`access_token=${accessToken}`])
      .set('x-csrf-token', csrf)
      .send({});
    const secretBase32 = setupRes.body.data.secretBase32;
    const otp = generateOtpFromBase32(secretBase32);
    const res = await agent
      .post('/api/v1/auth/2fa/verify')
      .set('Cookie', [`access_token=${accessToken}`])
      .set('x-csrf-token', csrf)
      .send({ otp });
    expect(res.status).toBe(200);
    const updated = await User.findOne({ emailHash: user.emailHash }).select('+twoFactorEnabled');
    expect(updated.twoFactorEnabled).toBe(true);
  });

  it('signin con 2FA attivo restituisce requiresOtp: true', async () => {
    const res = await agent.post('/api/v1/auth/signin').send({ email, password });
    expect(res.status).toBe(200);
    expect(res.body.requiresOtp).toBe(true);
    expect(res.body.tempToken).toBeTruthy();
    // clear any existing cookies since 2FA flow didn’t set them
    accessToken = null;
    refreshToken = null;
    // store tempToken for next test
    global.__tempToken = res.body.tempToken;
  });

  it('confirm con OTP valido restituisce access token', async () => {
    // Need the secret to generate an OTP
    const u = await User.findOne({ email: { $exists: true } }).select('+twoFactorSecret');
    const secretEnc = u.twoFactorSecret;
    // twoFactorSecret is stored encrypted in tests via mocked encryptField -> "iv:base64"
    const base32 = Buffer.from(secretEnc.split(':')[1], 'base64').toString();
    const otp = generateOtpFromBase32(base32);
    const csrf = await getCsrf(agent);
    const res = await agent
      .post('/api/v1/auth/2fa/confirm')
      .set('x-csrf-token', csrf)
      .send({ tempToken: global.__tempToken, otp });
    expect(res.status).toBe(200);
    const at = getCookie(res, 'access_token');
    const rt = getCookie(res, 'refresh_token');
    expect(at).toBeTruthy();
    expect(rt).toBeTruthy();
    accessToken = at;
    refreshToken = rt;
  });

  it('confirm con OTP non valida restituisce 401', async () => {
    const csrf = await getCsrf(agent);
    const res = await agent
      .post('/api/v1/auth/2fa/confirm')
      .set('x-csrf-token', csrf)
      .send({ tempToken: global.__tempToken, otp: '000000' });
    expect(res.status).toBe(401);
  });

  it('disable2FA con password errata restituisce 401', async () => {
    const csrf = await getCsrf(agent);
    const res = await agent
      .delete('/api/v1/auth/2fa/disable')
      .set('Cookie', [`access_token=${accessToken}`])
      .set('x-csrf-token', csrf)
      .send({ password: 'WrongPass1!', otp: '000000' });
    expect(res.status).toBe(401);
  });

  it('token family invalidation su reuse', async () => {
    // First refresh to rotate
    const first = await agent
      .post('/api/v1/auth/refresh')
      .set('Cookie', [`refresh_token=${refreshToken}`])
      .send({});
    expect(first.status).toBe(200);
    const newRefresh = getCookie(first, 'refresh_token');
    expect(newRefresh).toBeTruthy();
    const oldRefresh = refreshToken;
    refreshToken = newRefresh;

    // Reuse old refresh token should 401 and revoke family
    const reuse = await agent
      .post('/api/v1/auth/refresh')
      .set('Cookie', [`refresh_token=${oldRefresh}`])
      .send({});
    expect(reuse.status).toBe(401);
    expect(reuse.body.success).toBe(false);
  });
});
