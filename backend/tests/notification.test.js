/**
 * @jest-environment node
 */
import request from 'supertest';
import { app } from '../socket.js';
import { createUserAndLogin, getCsrfToken } from './helpers.js';
import { describe, it, expect, beforeEach, afterAll } from '@jest/globals';

describe('Notification Endpoints', () => {
  let userA;
  let userB;
  let csrfToken;

  // La creazione della notifica è fire-and-forget nel controller dei like:
  // attendiamo che sia persistita invece di assumere che sia già pronta.
  const waitForNotifications = async (cookie, { attempts = 25, delayMs = 60 } = {}) => {
    for (let i = 0; i < attempts; i += 1) {
      const res = await request(app).get('/api/v1/notifications').set('Cookie', cookie);
      const notifications = res.body?.data?.notifications || [];
      if (notifications.length > 0) return { res, notifications };
      await new Promise((r) => setTimeout(r, delayMs));
    }
    const res = await request(app).get('/api/v1/notifications').set('Cookie', cookie);
    return { res, notifications: res.body?.data?.notifications || [] };
  };

  beforeEach(async () => {
    csrfToken = await getCsrfToken(app);
    userA = await createUserAndLogin({
      username: 'noti_user_a',
      email: 'noti_a@example.com',
    });
    userB = await createUserAndLogin({
      username: 'noti_user_b',
      email: 'noti_b@example.com',
    });
  });

  it('create notification on like and fetch list', async () => {
    const postRes = await request(app)
      .post('/api/v1/posts/create')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${userB.token}; csrf-token=${csrfToken}`)
      .send({ content: 'B post' });
    const postId = postRes.body.post._id;
    const likeRes = await request(app)
      .put(`/api/v1/posts/${postId}/like`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${userA.token}; csrf-token=${csrfToken}`);
    expect(likeRes.statusCode).toBe(200);
    const { res: listRes, notifications } = await waitForNotifications(userB.token);
    expect(listRes.statusCode).toBe(200);
    expect(Array.isArray(notifications)).toBe(true);
    expect(notifications[0].type).toBe('like');
  });

  it('mark notification as read and check unread count', async () => {
    const postRes = await request(app)
      .post('/api/v1/posts/create')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${userB.token}; csrf-token=${csrfToken}`)
      .send({ content: 'B post 2' });
    const postId = postRes.body.post._id;
    await request(app)
      .put(`/api/v1/posts/${postId}/like`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${userA.token}; csrf-token=${csrfToken}`);
    const { notifications } = await waitForNotifications(userB.token);
    const notifId = notifications[0]._id;
    const markRes = await request(app)
      .patch(`/api/v1/notifications/${notifId}/read`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${userB.token}; csrf-token=${csrfToken}`);
    expect(markRes.statusCode).toBe(200);
    expect(markRes.body.data.notification.read).toBe(true);
    const countRes = await request(app)
      .get('/api/v1/notifications/unread-count')
      .set('Cookie', userB.token);
    expect(countRes.statusCode).toBe(200);
    expect(countRes.body.data.count).toBeDefined();
  });

  it('error: invalid notification id', async () => {
    const res = await request(app)
      .patch('/api/v1/notifications/invalidid/read')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${userB.token}; csrf-token=${csrfToken}`);
    expect(res.statusCode).toBe(400);
  });

  it('non-auth should be rejected', async () => {
    const res = await request(app).get('/api/v1/notifications');
    expect([401, 308]).toContain(res.statusCode);
  });

  it('edge: private profile still receives notifications (current behavior)', async () => {
    const upd = await request(app)
      .post('/api/v1/user/settings')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${userB.token}; csrf-token=${csrfToken}`)
      .send({ privacySettings: { accountVisibility: 'Private' } });
    expect(upd.statusCode).toBe(200);
    const postRes = await request(app)
      .post('/api/v1/posts/create')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${userB.token}; csrf-token=${csrfToken}`)
      .send({ content: 'B post 3' });
    const postId = postRes.body.post._id;
    await request(app)
      .put(`/api/v1/posts/${postId}/like`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${userA.token}; csrf-token=${csrfToken}`);
    const { res: listRes, notifications } = await waitForNotifications(userB.token);
    expect(listRes.statusCode).toBe(200);
    expect(notifications.length).toBeGreaterThan(0);
  });

  afterAll(async () => {
    await new Promise((r) => setTimeout(r, 500));
  });
});
