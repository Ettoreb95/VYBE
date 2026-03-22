/**
 * @jest-environment node
 */
import request from 'supertest';
import { describe, it, expect } from '@jest/globals';
import { app } from '../socket.js';
import { createUserAndLogin } from './helpers.js';

describe('Post Controllers', () => {
  it('POST /api/v1/posts/create crea post semplice', async () => {
    const { token, csrfToken } = await createUserAndLogin({
      username: 'post_ctrl_u1',
      email: 'pc1@example.com',
    });
    const res = await request(app)
      .post('/api/v1/posts/create')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`)
      .send({ content: 'Ciao VYBE!', topic: 'insight' });
    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.post).toBeDefined();
  });

  it('POST /api/v1/posts/create 400 senza contenuto', async () => {
    const { token, csrfToken } = await createUserAndLogin({
      username: 'post_ctrl_u2',
      email: 'pc2@example.com',
    });
    const res = await request(app)
      .post('/api/v1/posts/create')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`)
      .send({});
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('GET /api/v1/posts/feed ritorna feed', async () => {
    const { token, csrfToken } = await createUserAndLogin({
      username: 'post_ctrl_u3',
      email: 'pc3@example.com',
    });
    await request(app)
      .post('/api/v1/posts/create')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`)
      .send({ content: 'Post nel feed', topic: 'insight' });
    const res = await request(app).get('/api/v1/posts/feed').set('Cookie', token);
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.posts)).toBe(true);
  });

  it('PUT /api/v1/posts/:id/like toggla like', async () => {
    const { token, csrfToken } = await createUserAndLogin({
      username: 'post_ctrl_u4',
      email: 'pc4@example.com',
    });
    const created = await request(app)
      .post('/api/v1/posts/create')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`)
      .send({ content: 'Likeable', topic: 'insight' });
    const id = created.body.post._id;
    const like1 = await request(app)
      .put(`/api/v1/posts/${id}/like`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`);
    expect(like1.statusCode).toBe(200);
    expect(like1.body.success).toBe(true);
    const like2 = await request(app)
      .put(`/api/v1/posts/${id}/like`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`);
    expect(like2.statusCode).toBe(200);
    expect(like2.body.success).toBe(true);
  });

  it('GET /api/v1/posts/:id/likes ritorna lista', async () => {
    const { token, csrfToken } = await createUserAndLogin({
      username: 'post_ctrl_u5',
      email: 'pc5@example.com',
    });
    const created = await request(app)
      .post('/api/v1/posts/create')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`)
      .send({ content: 'Check likes', topic: 'insight' });
    const id = created.body.post._id;
    const res = await request(app).get(`/api/v1/posts/${id}/likes`).set('Cookie', token);
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.likes)).toBe(true);
  });

  it('Poll: vote ed export CSV', async () => {
    const { token, csrfToken } = await createUserAndLogin({
      username: 'post_ctrl_u6',
      email: 'pc6@example.com',
    });
    const poll = {
      question: 'Quale?',
      options: [{ text: 'A' }, { text: 'B' }],
    };
    const created = await request(app)
      .post('/api/v1/posts/create')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`)
      .send({ content: 'Post con sondaggio', topic: 'domanda', poll });
    const postId = created.body.post._id;
    const optId = created.body.post.poll.options[0]._id;
    const vote = await request(app)
      .post(`/api/v1/posts/${postId}/poll/vote`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`)
      .send({ optionId: optId });
    expect(vote.statusCode).toBe(200);
    expect(vote.body.success).toBe(true);
    const csv = await request(app).get(`/api/v1/posts/${postId}/poll/export`).set('Cookie', token);
    expect(csv.statusCode).toBe(200);
    expect(csv.headers['content-type']).toMatch(/text\/csv/);
  });
});
