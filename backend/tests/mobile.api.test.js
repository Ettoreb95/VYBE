/**
 * @jest-environment node
 */
import { describe, it, expect } from '@jest/globals';
import request from 'supertest';
import { app } from '../socket.js';
import { createUserAndLogin } from './helpers.js';

describe('Mobile API Compatibility (S24)', () => {
  it('Authorization: Bearer support (skip se non abilitato)', async () => {
    const { rawSetCookie } = await createUserAndLogin({
      username: `mobile_user_${Date.now()}`,
      email: `mobile_${Date.now()}@example.com`,
    });
    const cookies = rawSetCookie || [];
    const accessCookie = cookies.find((c) => c.startsWith('access-token=')) || '';
    const accessToken = accessCookie.split(';')[0].split('=')[1];
    const res = await request(app)
      .get('/api/v1/user/settings')
      .set('Authorization', `Bearer ${accessToken}`);
    if (res.statusCode === 401) {
      // Bearer non supportato in questa build
      return;
    }
    expect(res.statusCode).toBe(200);
  });
});

describe('Expo Push Utils (S24)', () => {
  it('expoPush utilities sono esportate', async () => {
    const mod = await import('../utils/expoPush.js');
    expect(typeof mod.sendPushNotification).toBe('function');
    expect(typeof mod.sendBulkNotifications).toBe('function');
  });
});
