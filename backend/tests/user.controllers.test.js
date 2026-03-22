/**
 * @jest-environment node
 */
import request from 'supertest';
import { describe, it, expect } from '@jest/globals';
import { app } from '../socket.js';
import { createUserAndLogin } from './helpers.js';

describe('User Controllers', () => {
  it('GET /api/v1/user/settings ritorna impostazioni', async () => {
    const { token } = await createUserAndLogin({
      username: 'user_ctrl_u1',
      email: 'uc1@example.com',
    });
    const res = await request(app).get('/api/v1/user/settings').set('Cookie', token);
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.settings).toBeDefined();
  });

  it('POST /api/v1/user/settings aggiorna impostazioni', async () => {
    const { token, csrfToken } = await createUserAndLogin({
      username: 'user_ctrl_u2',
      email: 'uc2@example.com',
    });
    const payload = { notificationSettings: { email: true }, uiPrefs: { language: 'it' } };
    const res = await request(app)
      .post('/api/v1/user/settings')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`)
      .send(payload);
    expect(res.statusCode).toBeGreaterThanOrEqual(200);
    expect(res.statusCode).toBeLessThan(300);
    expect(res.body.success).toBe(true);
    expect(res.body.settings).toBeDefined();
  });

  it('PUT /api/v1/user/profile aggiorna profilo', async () => {
    const { token, csrfToken } = await createUserAndLogin({
      username: 'user_ctrl_u3',
      email: 'uc3@example.com',
    });
    const res = await request(app)
      .put('/api/v1/user/profile')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`)
      .send({ name: 'Mario', bio: 'Bio', profession: 'Dev' });
    expect(res.statusCode).toBeGreaterThanOrEqual(200);
    expect(res.statusCode).toBeLessThan(300);
    expect(res.body.success).toBe(true);
    expect(res.body.user).toBeDefined();
  });

  it('GET /api/v1/user/check-username verifica disponibilità', async () => {
    const { token, userData } = await createUserAndLogin({
      username: 'user_ctrl_u4',
      email: 'uc4@example.com',
    });
    const res1 = await request(app)
      .get('/api/v1/user/check-username')
      .set('Cookie', token)
      .query({ username: userData.username });
    expect(res1.statusCode).toBe(200);
    expect(res1.body.available).toBe(false);
    const res2 = await request(app)
      .get('/api/v1/user/check-username')
      .set('Cookie', token)
      .query({ username: 'nuovo_nome_libero' });
    expect(res2.statusCode).toBe(200);
    expect(res2.body.available).toBe(true);
  });

  it('GET /api/v1/user/:username ritorna profilo utente', async () => {
    const { token, userData } = await createUserAndLogin({
      username: 'user_ctrl_u5',
      email: 'uc5@example.com',
    });
    const res = await request(app).get(`/api/v1/user/${userData.username}`).set('Cookie', token);
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.user).toBeDefined();
  });

  it('POST /api/v1/user/follow e /unfollow', async () => {
    const a = await createUserAndLogin({ username: 'user_ctrl_u6a', email: 'uc6a@example.com' });
    const b = await createUserAndLogin({ username: 'user_ctrl_u6b', email: 'uc6b@example.com' });
    const follow = await request(app)
      .post(`/api/v1/user/follow/${b.userId}`)
      .set('x-csrf-token', a.csrfToken)
      .set('Cookie', `${a.token}; csrf-token=${a.csrfToken}`);
    expect(follow.statusCode).toBeGreaterThanOrEqual(200);
    expect(follow.statusCode).toBeLessThan(300);
    const unfollow = await request(app)
      .post(`/api/v1/user/unfollow/${b.userId}`)
      .set('x-csrf-token', a.csrfToken)
      .set('Cookie', `${a.token}; csrf-token=${a.csrfToken}`);
    expect(unfollow.statusCode).toBeGreaterThanOrEqual(200);
    expect(unfollow.statusCode).toBeLessThan(300);
  });

  it('Favorites: aggiungi, lista, rimuovi', async () => {
    const {
      token,
      csrfToken,
      userId: _userId,
    } = await createUserAndLogin({ username: 'user_ctrl_u7', email: 'uc7@example.com' });
    const created = await request(app)
      .post('/api/v1/posts/create')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`)
      .send({ content: 'Preferito', topic: 'insight' });
    const postId = created.body.post._id;
    const add = await request(app)
      .post('/api/v1/user/favorites')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`)
      .send({ postId });
    expect(add.statusCode).toBeGreaterThanOrEqual(200);
    expect(add.statusCode).toBeLessThan(300);
    const list = await request(app).get('/api/v1/user/favorites').set('Cookie', token);
    expect(list.statusCode).toBe(200);
    expect(list.body.success).toBe(true);
    const del = await request(app)
      .delete(`/api/v1/user/favorites/${postId}`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`);
    expect(del.statusCode).toBeGreaterThanOrEqual(200);
    expect(del.statusCode).toBeLessThan(300);
  });
});
