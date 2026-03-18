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
  const password = 'StrongPass1!';

  beforeAll(async () => {
    process.env.DISABLE_RATE_LIMIT = 'true';
    // Import app after mocking
    ({ app } = await import('../../app.js'));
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
    const agent = request.agent(app);
    const email = `user${Date.now()}@example.com`;
    // create user directly
    const hashed = await bcrypt.hash(password, 12);
    await User.create({
      username: `u_${Date.now()}`,
      email,
      password: hashed,
    });

    // Signin to get cookies
    const signRes = await agent.post('/api/v1/auth/signin').send({ email, password });
    expect(signRes.status).toBe(200);
    const accessToken = getCookie(signRes, 'access-token');
    expect(accessToken).toBeTruthy();

    const csrf = await getCsrf(agent);
    // Setup 2FA
    const res = await agent.post('/api/v1/auth/2fa/setup').set('x-csrf-token', csrf).send({});
    expect(res.status).toBe(200);
    expect(res.body.data.otpauthUrl).toContain('otpauth://totp/');
    expect(res.body.data.qrCodeSvg).toContain('<svg');
    expect(res.body.data.secretBase32).toBeTruthy();
  });

  it('verify2FA con OTP corretto attiva twoFactorEnabled', async () => {
    const agent = request.agent(app);
    const email = `user${Date.now()}@example.com`;
    const hashed = await bcrypt.hash(password, 12);
    const user = await User.create({
      username: `u_${Date.now()}`,
      email,
      password: hashed,
    });

    const signRes = await agent.post('/api/v1/auth/signin').send({ email, password });
    expect(signRes.status).toBe(200);

    const csrf = await getCsrf(agent);
    const setupRes = await agent.post('/api/v1/auth/2fa/setup').set('x-csrf-token', csrf).send({});
    const secretBase32 = setupRes.body.data.secretBase32;
    const otp = generateOtpFromBase32(secretBase32);
    const res = await agent.post('/api/v1/auth/2fa/verify').set('x-csrf-token', csrf).send({ otp });
    expect(res.status).toBe(200);
    const updated = await User.findById(user._id).select('+twoFactorEnabled');
    expect(updated.twoFactorEnabled).toBe(true);
  });

  it('signin con 2FA attivo restituisce requiresOtp: true', async () => {
    const agent = request.agent(app);
    const email = `user${Date.now()}@example.com`;
    const hashed = await bcrypt.hash(password, 12);
    await User.create({
      username: `u_${Date.now()}`,
      email,
      password: hashed,
    });

    const signRes = await agent.post('/api/v1/auth/signin').send({ email, password });
    expect(signRes.status).toBe(200);

    const csrf = await getCsrf(agent);
    const setupRes = await agent.post('/api/v1/auth/2fa/setup').set('x-csrf-token', csrf).send({});
    const secretBase32 = setupRes.body.data.secretBase32;
    const otp = generateOtpFromBase32(secretBase32);
    const verifyRes = await agent
      .post('/api/v1/auth/2fa/verify')
      .set('x-csrf-token', csrf)
      .send({ otp });
    expect(verifyRes.status).toBe(200);

    const res = await agent.post('/api/v1/auth/signin').send({ email, password });
    expect(res.status).toBe(200);
    expect(res.body.requiresOtp).toBe(true);
    expect(res.body.tempToken).toBeTruthy();
  });

  it('confirm con OTP valido restituisce access token', async () => {
    const agent = request.agent(app);
    const email = `user${Date.now()}@example.com`;
    const hashed = await bcrypt.hash(password, 12);
    await User.create({
      username: `u_${Date.now()}`,
      email,
      password: hashed,
    });

    const signRes = await agent.post('/api/v1/auth/signin').send({ email, password });
    expect(signRes.status).toBe(200);

    const csrf = await getCsrf(agent);
    const setupRes = await agent.post('/api/v1/auth/2fa/setup').set('x-csrf-token', csrf).send({});
    const secretBase32 = setupRes.body.data.secretBase32;
    const verifyRes = await agent
      .post('/api/v1/auth/2fa/verify')
      .set('x-csrf-token', csrf)
      .send({ otp: generateOtpFromBase32(secretBase32) });
    expect(verifyRes.status).toBe(200);

    const pendingRes = await agent.post('/api/v1/auth/signin').send({ email, password });
    expect(pendingRes.status).toBe(200);
    expect(pendingRes.body.requiresOtp).toBe(true);
    const tempToken = pendingRes.body.tempToken;
    const otp = generateOtpFromBase32(secretBase32);

    const res = await agent
      .post('/api/v1/auth/2fa/confirm')
      .set('x-csrf-token', csrf)
      .send({ tempToken, otp });
    expect(res.status).toBe(200);
    const at = getCookie(res, 'access-token');
    const rt = getCookie(res, 'refresh-token');
    expect(at).toBeTruthy();
    expect(rt).toBeTruthy();
  });

  it('confirm con OTP non valida restituisce 401', async () => {
    const agent = request.agent(app);
    const email = `user${Date.now()}@example.com`;
    const hashed = await bcrypt.hash(password, 12);
    await User.create({
      username: `u_${Date.now()}`,
      email,
      password: hashed,
    });

    const signRes = await agent.post('/api/v1/auth/signin').send({ email, password });
    expect(signRes.status).toBe(200);

    const csrf = await getCsrf(agent);
    const setupRes = await agent.post('/api/v1/auth/2fa/setup').set('x-csrf-token', csrf).send({});
    const secretBase32 = setupRes.body.data.secretBase32;
    const verifyRes = await agent
      .post('/api/v1/auth/2fa/verify')
      .set('x-csrf-token', csrf)
      .send({ otp: generateOtpFromBase32(secretBase32) });
    expect(verifyRes.status).toBe(200);

    const pendingRes = await agent.post('/api/v1/auth/signin').send({ email, password });
    expect(pendingRes.status).toBe(200);
    const tempToken = pendingRes.body.tempToken;

    const res = await agent
      .post('/api/v1/auth/2fa/confirm')
      .set('x-csrf-token', csrf)
      .send({ tempToken, otp: '000000' });
    expect(res.status).toBe(401);
  });

  it('disable2FA con password errata restituisce 401', async () => {
    const agent = request.agent(app);
    const email = `user${Date.now()}@example.com`;
    const hashed = await bcrypt.hash(password, 12);
    await User.create({
      username: `u_${Date.now()}`,
      email,
      password: hashed,
    });

    const signRes = await agent.post('/api/v1/auth/signin').send({ email, password });
    expect(signRes.status).toBe(200);

    const csrf = await getCsrf(agent);
    const setupRes = await agent.post('/api/v1/auth/2fa/setup').set('x-csrf-token', csrf).send({});
    const secretBase32 = setupRes.body.data.secretBase32;
    const verifyRes = await agent
      .post('/api/v1/auth/2fa/verify')
      .set('x-csrf-token', csrf)
      .send({ otp: generateOtpFromBase32(secretBase32) });
    expect(verifyRes.status).toBe(200);

    const pendingRes = await agent.post('/api/v1/auth/signin').send({ email, password });
    expect(pendingRes.status).toBe(200);
    const tempToken = pendingRes.body.tempToken;

    const confirmRes = await agent
      .post('/api/v1/auth/2fa/confirm')
      .set('x-csrf-token', csrf)
      .send({ tempToken, otp: generateOtpFromBase32(secretBase32) });
    expect(confirmRes.status).toBe(200);

    const res = await agent
      .delete('/api/v1/auth/2fa/disable')
      .set('x-csrf-token', csrf)
      .send({ password: 'WrongPass1!', otp: generateOtpFromBase32(secretBase32) });
    expect(res.status).toBe(401);
  });

  it('token family invalidation su reuse', async () => {
    const agent = request.agent(app);
    const email = `user${Date.now()}@example.com`;
    const hashed = await bcrypt.hash(password, 12);
    await User.create({
      username: `u_${Date.now()}`,
      email,
      password: hashed,
    });

    const signRes = await agent.post('/api/v1/auth/signin').send({ email, password });
    expect(signRes.status).toBe(200);

    const csrf = await getCsrf(agent);
    const setupRes = await agent.post('/api/v1/auth/2fa/setup').set('x-csrf-token', csrf).send({});
    const secretBase32 = setupRes.body.data.secretBase32;
    const verifyRes = await agent
      .post('/api/v1/auth/2fa/verify')
      .set('x-csrf-token', csrf)
      .send({ otp: generateOtpFromBase32(secretBase32) });
    expect(verifyRes.status).toBe(200);

    const pendingRes = await agent.post('/api/v1/auth/signin').send({ email, password });
    expect(pendingRes.status).toBe(200);
    const tempToken = pendingRes.body.tempToken;

    const confirmRes = await agent
      .post('/api/v1/auth/2fa/confirm')
      .set('x-csrf-token', csrf)
      .send({ tempToken, otp: generateOtpFromBase32(secretBase32) });
    expect(confirmRes.status).toBe(200);

    const oldRefresh = getCookie(confirmRes, 'refresh-token');
    expect(oldRefresh).toBeTruthy();

    const first = await agent.post('/api/v1/auth/refresh').send({});
    expect(first.status).toBe(200);
    const newRefresh = getCookie(first, 'refresh-token');
    expect(newRefresh).toBeTruthy();

    const reuse = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `refresh-token=${oldRefresh}`)
      .send({});
    expect(reuse.status).toBe(401);
    expect(reuse.body.success).toBe(false);
  });
});
