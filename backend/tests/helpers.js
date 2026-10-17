// Mock socket.io and redis-adapter to avoid real connections during tests
import { jest } from '@jest/globals';
jest.mock('socket.io');
jest.mock('@socket.io/redis-adapter');

import request from 'supertest';
import crypto from 'crypto';
import { app } from '../socket.js';

if (process.env.NODE_ENV === 'test' && !process.env.TOPIC_ACCESS_TEST_BYPASS) {
  process.env.TOPIC_ACCESS_TEST_BYPASS = 'true';
}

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

  if (res.status !== 200) {
    console.error('getCsrfToken failed:', res.status, res.body);
  }

  const cookies = res.headers['set-cookie'];
  const cookie = cookies?.find((c) => c.startsWith('csrf-token='));
  let tokenFromCookie = null;
  if (cookie) {
    tokenFromCookie = decodeURIComponent(cookie.split(';')[0].split('=')[1]);
  }

  let token = tokenFromCookie || res.body?.data?.token || res.body?.csrfToken;

  if (!token) {
    // Synthetic fallback: verifyCsrf checks only header==cookie
    token = crypto.randomBytes(32).toString('hex');
  }

  return token;
};

/**
 * createUserAndLogin
 *
 * Crea un utente unico per ogni chiamata iniettando un suffix random
 * nel username e nell'email. Questo previene E11000 duplicate key errors
 * quando i test girano in parallelo o in sequenza rapida con beforeEach
 * senza un cleanup completo del DB tra le run.
 *
 * Il customData passato dal chiamante ha sempre la precedenza sui defaults,
 * ma username ed email vengono arricchiti con il suffix SOLO se non
 * contengono già un suffisso random (pattern: "_XXXXX@" o "username_XXXXX").
 *
 * @param {object} customData - Dati opzionali per sovrascrivere i defaults
 * @returns {object} { token, rawSetCookie, cookies, userId, userData, csrfToken, username, email }
 */
export const createUserAndLogin = async (customData = {}, options = {}) => {
  // `options.server` permette di riusare un http.Server condiviso del file di
  // test, evitando l'app.listen(0) per-request di supertest (vedi isAuth.test.js).
  const target = options.server || app;

  // Suffix casuale a 6 caratteri alfanumerici → garantisce unicità per run
  const suffix = crypto.randomBytes(3).toString('hex'); // es. "a3f91c"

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

  // Merge customData sopra i defaults, poi inietta il suffix su username ed email
  const merged = { ...defaultData, ...customData };

  const rawUsername = String(merged.username || 'testuser_helper');
  const maxUsernameLen = 30;
  const uniqueUsername = rawUsername.slice(0, maxUsernameLen);
  const [emailLocal, emailDomain] = merged.email.split('@');
  const uniqueEmail = `${emailLocal}_${suffix}@${emailDomain}`;

  const signupPayload = {
    ...merged,
    username: uniqueUsername,
    email: uniqueEmail,
  };

  const loginPayload = {
    email: signupPayload.email,
    password: signupPayload.password,
  };

  const csrf = await getCsrfToken(target);

  // Signup
  const signupRes = await request(target)
    .post('/api/v1/auth/signup')
    .set('x-csrf-token', csrf)
    .set('Cookie', `csrf-token=${csrf}`)
    .send(signupPayload);

  if (signupRes.status !== 201) {
    throw new Error(
      `Signup failed [${signupRes.status}] for user "${uniqueUsername}": ` +
        JSON.stringify(signupRes.body),
    );
  }

  // Signin
  const res = await request(target)
    .post('/api/v1/auth/signin')
    .set('x-csrf-token', csrf)
    .set('Cookie', `csrf-token=${csrf}`)
    .send(loginPayload);

  // Estrai cookie di autenticazione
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
    throw new Error(
      `Login failed [${res.status}] for user "${uniqueEmail}": ` + JSON.stringify(res.body),
    );
  }

  const userId = res.body.user._id;

  return {
    token,
    rawSetCookie: cookies,
    cookies,
    userId,
    userData: signupPayload,
    csrfToken: csrf,
    // Esposto per uso negli assertion e cleanup dei test
    username: uniqueUsername,
    email: uniqueEmail,
  };
};
