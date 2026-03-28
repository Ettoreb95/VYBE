import { describe, it, expect } from '@jest/globals';
import request from 'supertest';
import { app } from '../socket.js';
import Post from '../models/post.model.js';
import User from '../models/user.model.js';
import { getCsrfToken, createUserAndLogin } from './helpers.js';

describe('Middleware topicAccess - regole di accesso', () => {
  it('P0-1: VYBE (like) sempre consentito senza membership', async () => {
    const { token, userId } = await createUserAndLogin();
    const post = await Post.create({
      author: userId,
      content: 'Contenuto test',
      topic: 'medicina',
    });
    const csrf = await getCsrfToken(app);
    const res = await request(app)
      .put(`/api/v1/posts/${post._id.toString()}/like`)
      .query({ topic: 'medicina' })
      .set('x-csrf-token', csrf)
      .set('Cookie', `${token}; csrf-token=${csrf}`);
    expect(res.status).not.toBe(403);
  });

  it('P0-2: CONTRIBUISCI bloccato senza membership (comment)', async () => {
    const { token, userId } = await createUserAndLogin({
      username: 'no_member_user',
      email: 'no_member@example.com',
    });
    const post = await Post.create({
      author: userId,
      content: 'Post per commento',
      topic: 'medicina',
    });
    const csrf = await getCsrfToken(app);
    const res = await request(app)
      .post(`/api/v1/comments/create`)
      .set('x-csrf-token', csrf)
      .set('Cookie', `${token}; csrf-token=${csrf}`)
      .send({ postId: post._id.toString(), topic: 'medicina', content: 'Commento di test' });
    expect(res.status).toBe(403);
    expect(res.body?.code).toBe('NOT_MEMBER');
  });

  it('P0-3: PUBBLICA bloccato a level 0', async () => {
    const { token, userId } = await createUserAndLogin({
      username: 'lvl0_user',
      email: 'lvl0@example.com',
    });
    await User.findByIdAndUpdate(userId, {
      $push: { topicMemberships: { topic: 'medicina', level: 0 } },
    });
    const csrf = await getCsrfToken(app);
    const res = await request(app)
      .post('/api/v1/posts/create')
      .set('x-csrf-token', csrf)
      .set('Cookie', `${token}; csrf-token=${csrf}`)
      .send({ content: 'Post livello 0', topic: 'medicina' });
    expect(res.status).toBe(403);
    expect(res.body?.code).toBe('LEVEL_TOO_LOW');
  });

  it('P0-4: PUBBLICA consentito a level 1', async () => {
    const { token, userId } = await createUserAndLogin({
      username: 'lvl1_user',
      email: 'lvl1@example.com',
    });
    await User.findByIdAndUpdate(userId, {
      $push: { topicMemberships: { topic: 'medicina', level: 1 } },
    });
    const csrf = await getCsrfToken(app);
    const res = await request(app)
      .post('/api/v1/posts/create')
      .set('x-csrf-token', csrf)
      .set('Cookie', `${token}; csrf-token=${csrf}`)
      .send({ content: 'Post livello 1', topic: 'medicina' });
    expect(res.status).toBe(201);
    expect(res.body?.success).toBe(true);
  });
});
