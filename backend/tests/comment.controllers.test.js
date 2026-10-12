/**
 * @jest-environment node
 */
import request from 'supertest';
import { describe, it, expect } from '@jest/globals';
import { app } from '../socket.js';
import { createUserAndLogin } from './helpers.js';

describe('Comment Controllers', () => {
  it('POST /api/v1/comments/create aggiunge commento', async () => {
    const { token, csrfToken } = await createUserAndLogin({
      username: 'comment_ctrl_u1',
      email: 'cc1@example.com',
    });
    const created = await request(app)
      .post('/api/v1/posts/create')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`)
      .send({ content: 'Post per commento', topic: 'insight' });
    const postId = created.body.post._id;
    const res = await request(app)
      .post('/api/v1/comments/create')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`)
      .send({ content: 'Bel post!', postId });
    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.comment).toBeDefined();
  });

  it('PUT /api/v1/comments/:commentId/like toggla like', async () => {
    const { token, csrfToken } = await createUserAndLogin({
      username: 'comment_ctrl_u2',
      email: 'cc2@example.com',
    });
    const created = await request(app)
      .post('/api/v1/posts/create')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`)
      .send({ content: 'Post per like commento', topic: 'insight' });
    const postId = created.body.post._id;
    const c = await request(app)
      .post('/api/v1/comments/create')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`)
      .send({ content: 'Mi piace', postId });
    const commentId = c.body.comment._id;
    const like1 = await request(app)
      .put(`/api/v1/comments/${commentId}/like`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`);
    expect(like1.statusCode).toBe(200);
    const like2 = await request(app)
      .put(`/api/v1/comments/${commentId}/like`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`);
    expect(like2.statusCode).toBe(200);
  });

  it('PUT /api/v1/comments/:commentId modifica contenuto', async () => {
    const { token, csrfToken } = await createUserAndLogin({
      username: 'comment_ctrl_u3',
      email: 'cc3@example.com',
    });
    const created = await request(app)
      .post('/api/v1/posts/create')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`)
      .send({ content: 'Post per edit', topic: 'insight' });
    const postId = created.body.post._id;
    const c = await request(app)
      .post('/api/v1/comments/create')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`)
      .send({ content: 'Da editare', postId });
    const commentId = c.body.comment._id;
    const res = await request(app)
      .put(`/api/v1/comments/${commentId}`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`)
      .send({ content: 'Modificato' });
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('GET /api/v1/comments/:postId ritorna lista paginata', async () => {
    const { token, csrfToken } = await createUserAndLogin({
      username: 'comment_ctrl_u4',
      email: 'cc4@example.com',
    });
    const created = await request(app)
      .post('/api/v1/posts/create')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`)
      .send({ content: 'Post per get', topic: 'insight' });
    const postId = created.body.post._id;
    await request(app)
      .post('/api/v1/comments/create')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`)
      .send({ content: 'c1', postId });
    const res = await request(app)
      .get(`/api/v1/comments/${postId}`)
      .set('Cookie', token)
      .query({ page: 1, limit: 10 });
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data.comments)).toBe(true);
  });

  it('DELETE /api/v1/comments/:commentId rimuove commento', async () => {
    const { token, csrfToken } = await createUserAndLogin({
      username: 'comment_ctrl_u5',
      email: 'cc5@example.com',
    });
    const created = await request(app)
      .post('/api/v1/posts/create')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`)
      .send({ content: 'Post per delete', topic: 'insight' });
    const postId = created.body.post._id;
    const c = await request(app)
      .post('/api/v1/comments/create')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`)
      .send({ content: 'Da rimuovere', postId });
    const commentId = c.body.comment._id;
    const res = await request(app)
      .delete(`/api/v1/comments/${commentId}`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });
});
