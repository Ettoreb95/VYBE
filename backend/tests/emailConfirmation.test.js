/**
 * @jest-environment node
 */
import request from 'supertest';
import { describe, it, expect } from '@jest/globals';
import { app } from '../socket.js';
import { getCsrfToken } from './helpers.js';
import EmailToken from '../models/emailToken.model.js';
import User from '../models/user.model.js';
import { hashSha256Lowercase } from '../utils/crypto.js';

describe('Email confirmation (token link)', () => {
  it('GET /api/v1/auth/confirm conferma account e fa redirect a /welcome', async () => {
    const csrf = await getCsrfToken(app);
    const userData = {
      username: `confirm_user_${Date.now()}`,
      email: `confirm_${Date.now()}@example.com`,
      password: 'Password123!',
      name: 'Test',
      surname: 'User',
      age: 25,
      country: 'IT',
      sex: 'M',
    };

    const signup = await request(app)
      .post('/api/v1/auth/signup')
      .set('x-csrf-token', csrf)
      .set('Cookie', `csrf-token=${csrf}`)
      .send(userData);
    expect(signup.statusCode).toBe(201);

    const u = await User.findOne({ emailHash: hashSha256Lowercase(userData.email) });
    const tokenDoc = await EmailToken.findOne({ userId: u._id, used: false });
    expect(tokenDoc).toBeTruthy();

    const res = await request(app).get(`/api/v1/auth/confirm?token=${tokenDoc.token}`);
    expect(res.statusCode).toBe(302);
    expect(res.headers.location).toContain('/welcome');

    const updated = await User.findById(u._id).select('+isVerified');
    expect(updated.isVerified).toBe(true);

    const updatedToken = await EmailToken.findById(tokenDoc._id);
    expect(updatedToken.used).toBe(true);
  });

  it('GET /api/v1/auth/confirm con token scaduto fa redirect a /confirm-expired', async () => {
    const csrf = await getCsrfToken(app);
    const userData = {
      username: `confirm_exp_${Date.now()}`,
      email: `confirm_exp_${Date.now()}@example.com`,
      password: 'Password123!',
      name: 'Test',
      surname: 'User',
      age: 25,
      country: 'IT',
      sex: 'M',
    };

    const signup = await request(app)
      .post('/api/v1/auth/signup')
      .set('x-csrf-token', csrf)
      .set('Cookie', `csrf-token=${csrf}`)
      .send(userData);
    expect(signup.statusCode).toBe(201);

    const u = await User.findOne({ emailHash: hashSha256Lowercase(userData.email) });
    const tokenDoc = await EmailToken.findOne({ userId: u._id, used: false });
    tokenDoc.expiresAt = new Date(Date.now() - 1000);
    await tokenDoc.save();

    const res = await request(app).get(`/api/v1/auth/confirm?token=${tokenDoc.token}`);
    expect(res.statusCode).toBe(302);
    expect(res.headers.location).toContain('/confirm-expired');
  });

  it('GET /api/v1/auth/confirm con token già usato fa redirect a /login', async () => {
    const csrf = await getCsrfToken(app);
    const userData = {
      username: `confirm_used_${Date.now()}`,
      email: `confirm_used_${Date.now()}@example.com`,
      password: 'Password123!',
      name: 'Test',
      surname: 'User',
      age: 25,
      country: 'IT',
      sex: 'M',
    };

    const signup = await request(app)
      .post('/api/v1/auth/signup')
      .set('x-csrf-token', csrf)
      .set('Cookie', `csrf-token=${csrf}`)
      .send(userData);
    expect(signup.statusCode).toBe(201);

    const u = await User.findOne({ emailHash: hashSha256Lowercase(userData.email) });
    const tokenDoc = await EmailToken.findOne({ userId: u._id, used: false });
    tokenDoc.used = true;
    tokenDoc.usedAt = new Date();
    await tokenDoc.save();

    const res = await request(app).get(`/api/v1/auth/confirm?token=${tokenDoc.token}`);
    expect(res.statusCode).toBe(302);
    expect(res.headers.location).toContain('/login');
  });

  it('GET /api/v1/auth/confirm con token inesistente fa redirect a /confirm-invalid', async () => {
    const res = await request(app).get('/api/v1/auth/confirm?token=missing');
    expect(res.statusCode).toBe(302);
    expect(res.headers.location).toContain('/confirm-invalid');
  });
});
