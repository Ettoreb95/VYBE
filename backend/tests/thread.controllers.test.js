/**
 * @jest-environment node
 */
import request from 'supertest';
import { describe, it, expect } from '@jest/globals';
import { app } from '../socket.js';
import { createUserAndLogin } from './helpers.js';

describe('Thread Controllers', () => {
  it('Search, mark read, hide/unhide', async () => {
    const { token, csrfToken } = await createUserAndLogin({
      username: 'thread_ctrl_u1',
      email: 'tc1@example.com',
    });
    const created = await request(app)
      .post('/api/v1/posts/create')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`)
      .send({ content: 'Thread post #tag', title: 'Prova thread', topic: 'insight' });
    const threadId = created.body.post._id;
    const search = await request(app)
      .get('/api/v1/threads/search')
      .set('Cookie', token)
      .query({ q: 'Prova' });
    expect(search.statusCode).toBe(200);
    const mark = await request(app)
      .put(`/api/v1/threads/${threadId}/read`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`);
    expect(mark.statusCode).toBe(200);
    const hide = await request(app)
      .put(`/api/v1/threads/${threadId}/hide`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`);
    expect(hide.statusCode).toBe(200);
    const unhide = await request(app)
      .put(`/api/v1/threads/${threadId}/unhide`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`);
    expect(unhide.statusCode).toBe(200);
  });
});
