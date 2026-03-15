import request from 'supertest';
import { app } from '../socket.js';
import { createUserAndLogin, getCsrfToken } from './helpers.js';

export const getAuthSession = async (customData = {}) => {
  const defaults = {
    name: 'Test',
    surname: 'Sprint',
    age: 25,
    country: 'IT',
    sex: 'M',
    username: `sprintuser_${Date.now()}`,
    email: `sprint_${Date.now()}@test.com`,
    password: 'TestPassword123!',
  };
  const session = await createUserAndLogin({ ...defaults, ...customData });
  const csrf = session.csrfToken || (await getCsrfToken(app));

  let cookieArr = [];
  if (Array.isArray(session.token)) {
    cookieArr = session.token.filter(Boolean);
  } else if (session.token) {
    cookieArr = [session.token];
  }

  const hasAuthCookie =
    cookieArr.some((c) => c?.startsWith('access_token=')) ||
    cookieArr.some((c) => c?.startsWith('token='));

  if (!hasAuthCookie) {
    const res = await request(app)
      .post('/api/v1/auth/signin')
      .set('x-csrf-token', csrf)
      .set('Cookie', `csrf-token=${csrf}`)
      .send({ email: session.userData.email, password: session.userData.password });
    const setCookies = res.headers['set-cookie'] || [];
    cookieArr = Array.isArray(setCookies) ? setCookies : [setCookies].filter(Boolean);
  }

  return {
    cookies: cookieArr,
    userId: session.userId || session._id,
    csrf,
    userData: session.userData,
    cookieHeader: cookieArr.join('; '),
  };
};

export const createUserWithPlan = async (plan = 'free', emailPrefix = 'plan') => {
  const email = `${emailPrefix}_${Date.now()}@test.com`;
  const session = await getAuthSession({
    email,
    username: `${emailPrefix}${Date.now()}`,
  });
  if (plan !== 'free') {
    try {
      const User = (await import('../models/user.model.js')).default;
      await User.findByIdAndUpdate(session.userId, { subscriptionPlan: plan });
    } catch {}
  }
  return { ...session, plan };
};

export const authedRequest = (method, url, session) => {
  return request(app)
    [method](url)
    .set('Cookie', session.cookieHeader)
    .set('x-csrf-token', session.csrf);
};

export const seedActiveAd = async () => {
  try {
    const Ad = (await import('../models/ad.model.js')).default;
    return await Ad.create({
      title: 'Test Ad VYBE',
      body: 'Promozione test per suite',
      targetInterests: ['tech', 'music'],
      targetCountries: ['IT'],
      budget: 100,
      cpc: 0.05,
      status: 'active',
      startDate: new Date(Date.now() - 3600000),
      endDate: new Date(Date.now() + 86400000),
      clicks: 0,
      impressions: 0,
    });
  } catch {
    return null;
  }
};

export const seedOffensiveTerms = async () => {
  try {
    const OffensiveTerm = (await import('../models/offensiveTerm.model.js')).default;
    await OffensiveTerm.deleteMany({ term: { $in: ['__test_hate__', '__test_irony__'] } });
    await OffensiveTerm.insertMany([
      { term: '__test_hate__', language: 'it', severity: 8, isActive: true, safeContexts: [] },
      {
        term: '__test_irony__',
        language: 'it',
        severity: 6,
        isActive: true,
        safeContexts: ['irony'],
      },
    ]);
    return { hate: '__test_hate__', irony: '__test_irony__' };
  } catch {
    return null;
  }
};

export { getCsrfToken, createUserAndLogin };
