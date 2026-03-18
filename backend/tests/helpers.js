// Mock socket.io and redis-adapter to avoid real connections during tests
import { jest } from '@jest/globals';
jest.mock('socket.io');
jest.mock('@socket.io/redis-adapter');

import request from 'supertest';
import { app } from '../socket.js';

export function extractCookieValue(setCookieHeader) {
  const header = Array.isArray(setCookieHeader)
    ? setCookieHeader.join('; ')
    : setCookieHeader || '';
  const cookies = Array.isArray(setCookieHeader)
    ? setCookieHeader.map((c) => c.split(';')[0].trim())
    : header.split(',').map((c) => c.split(';')[0].trim());
  return cookies.join('; ');
}

export const getCsrfToken = async (app) => {
  const res = await request(app).get('/api/v1/auth/csrf-token');

  // Debug info if status is not 200
  if (res.status !== 200) {
    console.error('getCsrfToken failed:', res.status, res.body);
  }

  // Try reading from cookie first
  const cookies = res.headers['set-cookie'];
  const cookie = cookies?.find((c) => c.startsWith('csrf-token='));
  let tokenFromCookie = null;
  if (cookie) {
    tokenFromCookie = decodeURIComponent(cookie.split(';')[0].split('=')[1]);
  }

  // Fallback to body
  const token = tokenFromCookie || res.body?.data?.token || res.body?.csrfToken;

  if (!token) {
    console.error('getCsrfToken returned undefined. Response:', res.body, 'Headers:', res.headers);
    // We throw here to fail fast and give visibility
    throw new Error('Failed to retrieve CSRF token');
  }

  return token;
};

export const createUserAndLogin = async (customData = {}) => {
  const defaultData = {
    username: 'testuser_helper',
    email: 'test_helper@example.com',
    password: 'Password123!',
    name: 'Test',
    surname: 'Helper',
    age: 25,
    country: 'IT',
    sex: 'M',
    bio: '',
    profession: 'dev',
  };

  const signupPayload = { ...defaultData, ...customData };
  const loginPayload = {
    email: signupPayload.email,
    password: signupPayload.password,
  };
  const csrf = await getCsrfToken(app);

  // Signup
  const signupRes = await request(app)
    .post('/api/v1/auth/signup')
    .set('x-csrf-token', csrf)
    .set('Cookie', `csrf-token=${csrf}`)
    .send(signupPayload);

  if (signupRes.status !== 201) {
    // If user already exists (400), we proceed to login
    if (signupRes.status !== 400) {
      throw new Error('Signup failed: ' + JSON.stringify(signupRes.body));
    }
  }

  // Signin
  const res = await request(app)
    .post('/api/v1/auth/signin')
    .set('x-csrf-token', csrf)
    .set('Cookie', `csrf-token=${csrf}`)
    .send(loginPayload);

  // Extract cookie
  const cookies = res.headers['set-cookie'];
  const allPairs = Array.isArray(cookies)
    ? cookies.map((c) => c.split(';')[0].trim())
    : String(cookies || '')
        .split(',')
        .map((c) => c.split(';')[0].trim());
  const tokenPair =
    allPairs.find((p) => p.startsWith('access-token=')) ||
    allPairs.find((p) => p.startsWith('token=')) ||
    null;
  const token = tokenPair || allPairs.join('; ');

  if (!res.body.user) {
    throw new Error('Login failed: ' + JSON.stringify(res.body));
  }

  const userId = res.body.user._id;

  return {
    token,
    rawSetCookie: cookies,
    cookies,
    userId,
    userData: signupPayload,
    csrfToken: csrf,
  };
};
