// Mock socket.io and redis-adapter to avoid real connections during tests
import { jest } from '@jest/globals';
import bcrypt from 'bcrypt';

await jest.unstable_mockModule('socket.io', () => {
  const createServerInstance = () => ({
    use: jest.fn(),
    on: jest.fn(),
    emit: jest.fn(),
    to: jest.fn(() => ({ emit: jest.fn() })),
    in: jest.fn(() => ({ emit: jest.fn() })),
    of: jest.fn(() => ({
      use: jest.fn(),
      on: jest.fn(),
      emit: jest.fn(),
    })),
  });

  const Server = jest.fn(() => createServerInstance());

  return new Proxy(
    {
      Server,
      default: { Server },
    },
    {
      get(target, property) {
        if (property in target) {
          return target[property];
        }
        return jest.fn(() => createServerInstance());
      },
    },
  );
});

await jest.unstable_mockModule('@socket.io/redis-adapter', () => {
  const createAdapter = jest.fn();

  return new Proxy(
    {
      createAdapter,
      default: { createAdapter },
    },
    {
      get(target, property) {
        if (property in target) {
          return target[property];
        }
        return jest.fn();
      },
    },
  );
});

import request from 'supertest';
import crypto from 'crypto';
import User from '../models/user.model.js';
import { ensureMongoTestConnection } from './mongoTestRuntime.js';

let appPromise = null;

function ensureTestEnvDefaults() {
  if (!process.env.NODE_ENV) process.env.NODE_ENV = 'test';
  if (!process.env.JWT_SECRET) process.env.JWT_SECRET = 'test-secret';
  if (!process.env.JWT_ACCESS_SECRET)
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-for-sprint-tests-32chars';
  if (!process.env.JWT_REFRESH_SECRET)
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-for-sprint-tests-32chars';
  if (!process.env.EMAIL_PROVIDER) process.env.EMAIL_PROVIDER = 'smtp';
  if (!process.env.EMAIL_FROM) process.env.EMAIL_FROM = 'VYBE <noreply@vybe.test>';
  if (!process.env.SMTP_HOST) process.env.SMTP_HOST = 'localhost';
  if (!process.env.SMTP_PORT) process.env.SMTP_PORT = '587';
  if (!process.env.SMTP_USER) process.env.SMTP_USER = 'test';
  if (!process.env.SMTP_PASS) process.env.SMTP_PASS = 'test';
}

ensureTestEnvDefaults();

export async function ensureTestDatabaseConnection() {
  ensureTestEnvDefaults();
  return ensureMongoTestConnection();
}

export async function getApp() {
  if (!appPromise) {
    appPromise = ensureTestDatabaseConnection()
      .then(() => import('../app.js'))
      .then((module) => module.default);
  }

  return appPromise;
}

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

const buildUserFixtureData = (customData = {}, options = {}) => {
  const maxUsernameLen = 30;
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

  const merged = { ...defaultData, ...customData };
  const normalizedUsername = String(merged.username || defaultData.username).slice(
    0,
    maxUsernameLen,
  );
  if (!options.uniqueIdentity) {
    return {
      ...merged,
      username: normalizedUsername,
    };
  }

  const suffix = crypto.randomBytes(3).toString('hex');
  const rawUsername = normalizedUsername;
  const usernameSuffix = `_${suffix}`;
  const baseUsername = rawUsername.replace(/_[a-f0-9]{6}$/, '');
  const uniqueUsername = `${baseUsername.slice(0, maxUsernameLen - usernameSuffix.length)}${usernameSuffix}`;
  const [emailLocal, emailDomain = 'example.com'] = String(merged.email || defaultData.email).split(
    '@',
  );

  return {
    ...merged,
    username: uniqueUsername,
    email: `${emailLocal}_${suffix}@${emailDomain}`,
  };
};

export const createSeedUser = async (customData = {}, options = {}) => {
  await ensureTestDatabaseConnection();
  const userData = buildUserFixtureData(customData, options);
  const createdUser = await User.create({
    ...userData,
    password: await bcrypt.hash(userData.password, 12),
    isVerified: userData.isVerified ?? true,
  });

  return {
    userId: createdUser._id.toString(),
    userData,
    username: userData.username,
    email: userData.email,
  };
};

export const createSeedUserAndLogin = async (customData = {}, options = {}) => {
  const target = options.server || (await getApp());
  const user = await createSeedUser(customData, options);
  const loginPayload = {
    email: user.email,
    password: user.userData.password,
  };
  const csrf = await getCsrfToken(target);

  const res = await request(target)
    .post('/api/v1/auth/signin')
    .set('x-csrf-token', csrf)
    .set('Cookie', `csrf-token=${csrf}`)
    .send(loginPayload);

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
      `Login failed [${res.status}] for user "${user.email}": ` + JSON.stringify(res.body),
    );
  }

  return {
    token,
    rawSetCookie: cookies,
    cookies,
    userId: res.body.user._id,
    userData: user.userData,
    csrfToken: csrf,
    username: user.username,
    email: user.email,
  };
};

/**
 * createUserAndLogin
 *
 * Contratto condiviso per la suite completa:
 * - esegue signup HTTP reale;
 * - esegue signin HTTP reale;
 * - preserva username/email richiesti esplicitamente dal chiamante;
 * - rende l'unicita' opt-in con `options.uniqueIdentity`.
 */
export const createUserAndLogin = async (customData = {}, options = {}) => {
  const target = options.server || (await getApp());
  const signupPayload = buildUserFixtureData(customData, options);

  const loginPayload = {
    email: signupPayload.email,
    password: signupPayload.password,
  };

  const csrf = await getCsrfToken(target);

  const signupRes = await request(target)
    .post('/api/v1/auth/signup')
    .set('x-csrf-token', csrf)
    .set('Cookie', `csrf-token=${csrf}`)
    .send(signupPayload);

  if (signupRes.status !== 201) {
    throw new Error(
      `Signup failed [${signupRes.status}] for user "${signupPayload.username}": ` +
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
      `Login failed [${res.status}] for user "${signupPayload.email}": ` + JSON.stringify(res.body),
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
    username: signupPayload.username,
    email: signupPayload.email,
  };
};
