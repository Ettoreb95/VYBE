/**
 * @jest-environment node
 */
import request from 'supertest';
import { app } from '../socket.js';
import { getCsrfToken, createUserAndLogin } from './helpers.js';

describe('Auth HTTP Integration', () => {
  it('signup + signin restituiscono status e payload attesi', async () => {
    const csrf = await getCsrfToken(app);
    const unique = Date.now();
    const signupRes = await request(app)
      .post('/api/v1/auth/signup')
      .set('x-csrf-token', csrf)
      .set('Cookie', `csrf-token=${csrf}`)
      .send({
        username: `user_${unique}`,
        email: `user_${unique}@example.com`,
        password: 'Password123!',
        name: 'Test',
        surname: 'User',
        age: 25,
        country: 'IT',
        sex: 'M',
        bio: '',
        profession: 'dev',
      });

    expect([201, 400]).toContain(signupRes.statusCode);
    const apiVersion = signupRes.headers['x-api-version'];
    if (apiVersion !== undefined) {
      expect(String(apiVersion).toLowerCase()).toMatch(/^v?1/);
    }

    const signinRes = await request(app)
      .post('/api/v1/auth/signin')
      .set('x-csrf-token', csrf)
      .set('Cookie', `csrf-token=${csrf}`)
      .send({ email: `user_${unique}@example.com`, password: 'Password123!' });

    expect(signinRes.statusCode).toBe(200);
    expect(signinRes.body?.user).toBeDefined();
    const setCookie = signinRes.headers['set-cookie'] || [];
    const cookieStr = Array.isArray(setCookie) ? setCookie.join('; ') : String(setCookie || '');
    expect(cookieStr).toMatch(/(access-token|token)=/);
    const apiVersion2 = signinRes.headers['x-api-version'];
    if (apiVersion2 !== undefined) {
      expect(String(apiVersion2).toLowerCase()).toMatch(/^v?1/);
    }
  });

  it('accesso endpoint protetto dopo login (notifications)', async () => {
    const { token, csrfToken } = await createUserAndLogin();
    const res = await request(app)
      .get('/api/v1/notifications')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body?.success).toBe(true);
    expect(res.body?.data).toBeDefined();
    const apiVersion = res.headers['x-api-version'];
    if (apiVersion !== undefined) {
      expect(String(apiVersion).toLowerCase()).toMatch(/^v?1/);
    }
  });
});
