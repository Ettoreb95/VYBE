import request from 'supertest';
import { describe, it, expect, beforeEach } from '@jest/globals';
import { app } from '../socket.js';
import { createUserAndLogin } from './helpers.js';

const getCsrf = async () => {
  const res = await request(app).get('/api/auth/csrf-token');
  return res.body?.data?.token;
};

describe('Message Endpoints', () => {
  let userA;
  let userB;
  let csrfToken;

  beforeEach(async () => {
    csrfToken = await getCsrf();
    userA = await createUserAndLogin({
      username: 'msg_user_a',
      email: 'msg_a@example.com'
    });
    userB = await createUserAndLogin({
      username: 'msg_user_b',
      email: 'msg_b@example.com'
    });
  });

  it('create conversation, send, receive, mark read', async () => {
    const convRes = await request(app)
      .post(`/api/messages/conversations/${userB.userId}`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${userA.token}; csrf-token=${csrfToken}`);
    expect(convRes.statusCode).toBe(200);
    const conversationId = convRes.body.data._id || convRes.body.data?.data?._id || convRes.body.data?.data || convRes.body.data?.id || convRes.body.data?._id;
    const sendRes = await request(app)
      .post(`/api/messages/${conversationId}`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${userA.token}; csrf-token=${csrfToken}`)
      .send({ text: 'ciao' });
    expect(sendRes.statusCode).toBe(201);
    const listRes = await request(app)
      .get(`/api/messages/${conversationId}`)
      .set('Cookie', userB.token);
    expect(listRes.statusCode).toBe(200);
    expect(Array.isArray(listRes.body.data.messages)).toBe(true);
    expect(listRes.body.data.messages[0].text).toBe('ciao');
    const readRes = await request(app)
      .put(`/api/messages/${conversationId}/read`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${userB.token}; csrf-token=${csrfToken}`);
    expect(readRes.statusCode).toBe(200);
    expect(readRes.body.data.unreadCount).toBeDefined();
  });

  it('error: invalid text', async () => {
    const convRes = await request(app)
      .post(`/api/messages/conversations/${userB.userId}`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${userA.token}; csrf-token=${csrfToken}`);
    const conversationId = convRes.body.data._id || convRes.body.data?.data?._id || convRes.body.data?._id;
    const res = await request(app)
      .post(`/api/messages/${conversationId}`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${userA.token}; csrf-token=${csrfToken}`)
      .send({ text: '' });
    expect(res.statusCode).toBe(400);
  });

  it('non-auth should be rejected', async () => {
    const res = await request(app).get('/api/messages/conversations');
    expect([401, 308]).toContain(res.statusCode);
  });

  it('edge: blocked user cannot start conversation', async () => {
    const blockRes = await request(app)
      .post(`/api/user/block/${userB.userId}`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${userA.token}; csrf-token=${csrfToken}`);
    expect(blockRes.statusCode).toBe(200);
    const res = await request(app)
      .post(`/api/messages/conversations/${userB.userId}`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${userA.token}; csrf-token=${csrfToken}`);
    expect([403, 400]).toContain(res.statusCode);
  });

  it('edge: DM visibility set to Followers still allows conversation (current behavior)', async () => {
    const update = await request(app)
      .post('/api/user/settings')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${userB.token}; csrf-token=${csrfToken}`)
      .send({ privacySettings: { directMessageVisibility: 'Followers' } });
    expect(update.statusCode).toBe(200);
    const res = await request(app)
      .post(`/api/messages/conversations/${userB.userId}`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${userA.token}; csrf-token=${csrfToken}`);
    expect(res.statusCode).toBe(200);
  });
});
