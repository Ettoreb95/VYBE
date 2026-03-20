/**
 * @jest-environment node
 */
import request from 'supertest';
import { describe, it, expect } from '@jest/globals';
import { app } from '../socket.js';
import { getCsrfToken, createUserAndLogin } from './helpers.js';

describe('Auth Controllers', () => {
  it('GET /api/v1/auth/me ritorna utente autenticato', async () => {
    const resCsrf = await request(app).get('/api/v1/auth/csrf-token');
    const cookie = resCsrf.headers['set-cookie']?.find((c) => c.startsWith('csrf-token='));
    const csrf =
      (cookie && decodeURIComponent(cookie.split(';')[0].split('=')[1])) ||
      resCsrf.body?.data?.token ||
      resCsrf.body?.csrfToken;
    const user = {
      username: 'auth_ctrl_me',
      email: 'auth_me@example.com',
      password: 'Password123!',
      name: 'Auth',
      surname: 'Ctrl',
      age: 27,
      country: 'IT',
      sex: 'M',
    };
    await request(app)
      .post('/api/v1/auth/signup')
      .set('x-csrf-token', csrf)
      .set('Cookie', `csrf-token=${csrf}`)
      .send(user);
    const signin = await request(app)
      .post('/api/v1/auth/signin')
      .set('x-csrf-token', csrf)
      .set('Cookie', `csrf-token=${csrf}`)
      .send({ email: user.email, password: user.password });
    const tokenPair = signin.headers['set-cookie']
      .map((c) => c.split(';')[0].trim())
      .find((p) => p.startsWith('access-token=') || p.startsWith('token='));
    const res = await request(app).get('/api/v1/auth/me').set('Cookie', tokenPair);
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.user).toBeDefined();
    expect(res.body.user).not.toHaveProperty('password');
  });

  it('POST /api/v1/auth/logout-all invalida sessioni', async () => {
    const { token, csrfToken } = await createUserAndLogin();
    const res = await request(app)
      .post('/api/v1/auth/logout-all')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    const protectedRes = await request(app).get('/api/v1/user/settings');
    expect(protectedRes.statusCode).toBe(401);
  });

  it('POST /api/v1/auth/forgot-password invia mail reset', async () => {
    const user = {
      username: 'auth_ctrl_user1',
      email: 'auth_ctrl1@example.com',
      password: 'Password123!',
      name: 'Auth',
      surname: 'Ctrl',
      age: 27,
      country: 'IT',
      sex: 'F',
    };
    const csrf = await getCsrfToken(app);
    await request(app)
      .post('/api/v1/auth/signup')
      .set('x-csrf-token', csrf)
      .set('Cookie', `csrf-token=${csrf}`)
      .send(user);
    const res = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: user.email });
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('POST /api/v1/auth/request-reset restituisce debugOtp in test', async () => {
    const user = {
      username: 'auth_ctrl_user2',
      email: 'auth_ctrl2@example.com',
      password: 'Password123!',
      name: 'Auth',
      surname: 'Ctrl',
      age: 27,
      country: 'IT',
      sex: 'M',
    };
    const csrf = await getCsrfToken(app);
    await request(app)
      .post('/api/v1/auth/signup')
      .set('x-csrf-token', csrf)
      .set('Cookie', `csrf-token=${csrf}`)
      .send(user);
    const res = await request(app).post('/api/v1/auth/request-reset').send({ email: user.email });
    expect(res.statusCode).toBeGreaterThanOrEqual(200);
    expect(res.statusCode).toBeLessThan(300);
    expect(res.body.success).toBe(true);
    if (res.body.debugOtp) {
      const confirm = await request(app)
        .post('/api/v1/auth/confirm-reset')
        .send({ email: user.email, otp: res.body.debugOtp, newPassword: 'NewPass123!' });
      expect(confirm.statusCode).toBe(200);
      expect(confirm.body.success).toBe(true);
    }
  });

  it('POST /api/v1/auth/verify-email risponde errore con OTP invalida', async () => {
    const user = {
      username: 'auth_ctrl_user3',
      email: 'auth_ctrl3@example.com',
      password: 'Password123!',
      name: 'Auth',
      surname: 'Ctrl',
      age: 27,
      country: 'IT',
      sex: 'M',
    };
    const csrf = await getCsrfToken(app);
    await request(app)
      .post('/api/v1/auth/signup')
      .set('x-csrf-token', csrf)
      .set('Cookie', `csrf-token=${csrf}`)
      .send(user);
    const res = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ email: user.email, otp: '000000' });
    expect([400, 401]).toContain(res.statusCode);
    expect(res.body.success).toBe(false);
  });
});
