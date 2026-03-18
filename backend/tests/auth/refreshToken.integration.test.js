/**
 * @jest-environment node
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import request from 'supertest';
import mongoose from 'mongoose';
import crypto from 'crypto';
import { app } from '../../socket.js';
import { createUserAndLogin, getCsrfToken } from '../helpers.js';
import RefreshToken from '../../models/RefreshToken.js';

beforeAll(async () => {});
afterAll(async () => {});

beforeEach(async () => {
  await RefreshToken.deleteMany({});
});

describe('Refresh Token — Integration', () => {
  it('signin emette refresh-token cookie httpOnly', async () => {
    const unique = `refreshtest1_${Date.now()}`;
    const { cookies } = await createUserAndLogin({
      username: unique,
      email: `${unique}@example.com`,
    });
    const hasRefreshCookie =
      Array.isArray(cookies) &&
      cookies.some((c) => c.includes('refresh-token=')) &&
      cookies.some((c) => c.toLowerCase().includes('httponly'));
    expect(hasRefreshCookie).toBe(true);
  });

  it('POST /api/v1/auth/refresh-token ruota il token', async () => {
    const unique = `refreshtest2_${Date.now()}`;
    const { cookies } = await createUserAndLogin({
      username: unique,
      email: `${unique}@example.com`,
    });
    const refreshCookie = cookies.find((c) => c.includes('refresh-token='));
    const csrf = await getCsrfToken(app);
    const res = await request(app)
      .post('/api/v1/auth/refresh-token')
      .set('Cookie', `${refreshCookie}; csrf-token=${csrf}`)
      .set('x-csrf-token', csrf);
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeDefined();
    const newRefreshCookie = res.headers['set-cookie']?.find((c) => c.includes('refresh-token='));
    expect(newRefreshCookie).toBeDefined();
    expect(newRefreshCookie).not.toBe(refreshCookie);
  });

  it('POST /api/v1/auth/logout-all-devices revoca tutti i token', async () => {
    const unique = `refreshtest3_${Date.now()}`;
    const { token, cookies } = await createUserAndLogin({
      username: unique,
      email: `${unique}@example.com`,
    });
    const csrf = await getCsrfToken(app);
    const res = await request(app)
      .post('/api/v1/auth/logout-all-devices')
      .set('Authorization', `Bearer ${token}`)
      .set('Cookie', `${cookies.join('; ')}; csrf-token=${csrf}`)
      .set('x-csrf-token', csrf);
    expect(res.status).toBe(200);
    const active = await RefreshToken.find({ revokedAt: null });
    expect(active.length).toBe(0);
  });

  it('token riusato → 401 TOKEN_REUSE_DETECTED', async () => {
    const unique = `refreshtest4_${Date.now()}`;
    const { cookies } = await createUserAndLogin({
      username: unique,
      email: `${unique}@example.com`,
    });
    const refreshCookie = cookies.find((c) => c.includes('refresh-token='));
    const csrf = await getCsrfToken(app);
    await request(app)
      .post('/api/v1/auth/refresh-token')
      .set('Cookie', `${refreshCookie}; csrf-token=${csrf}`)
      .set('x-csrf-token', csrf);
    const res = await request(app)
      .post('/api/v1/auth/refresh-token')
      .set('Cookie', `${refreshCookie}; csrf-token=${csrf}`)
      .set('x-csrf-token', csrf);
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('TOKEN_REUSE_DETECTED');
  });

  it('refresh token scaduto → 401 REFRESH_TOKEN_EXPIRED', async () => {
    const unique = `refreshtest5_${Date.now()}`;
    const { cookies } = await createUserAndLogin({
      username: unique,
      email: `${unique}@example.com`,
    });
    const refreshCookie = cookies.find((c) => c.includes('refresh-token='));
    const rawToken = refreshCookie.split('=')[1].split(';')[0];
    const hashed = crypto.createHash('sha256').update(rawToken).digest('hex');
    await RefreshToken.updateOne({ token: hashed }, { expiresAt: new Date(Date.now() - 1000) });
    const csrf = await getCsrfToken(app);
    const res = await request(app)
      .post('/api/v1/auth/refresh-token')
      .set('Cookie', `${refreshCookie}; csrf-token=${csrf}`)
      .set('x-csrf-token', csrf);
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('REFRESH_TOKEN_EXPIRED');
  });
});
