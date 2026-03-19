/**
 * @jest-environment node
 */
import request from 'supertest';
import { app } from '../socket.js';
import { createUserAndLogin } from './helpers.js';

describe('Notifications HTTP Integration', () => {
  it('GET /api/v1/notifications risponde con payload base valido', async () => {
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

  it('GET /api/v1/notifications/unread-count ritorna count numerico', async () => {
    const { token, csrfToken } = await createUserAndLogin();
    const res = await request(app)
      .get('/api/v1/notifications/unread-count')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body?.success).toBe(true);
    expect(typeof res.body?.data?.count).toBe('number');
  });
});
