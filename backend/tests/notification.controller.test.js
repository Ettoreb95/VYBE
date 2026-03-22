/**
 * @jest-environment node
 */
import request from 'supertest';
import { describe, it, expect } from '@jest/globals';
import { app } from '../socket.js';
import { createUserAndLogin } from './helpers.js';

describe('Notification Controller', () => {
  it('Elenco, conteggio, mark read e delete notifiche', async () => {
    const { token, csrfToken } = await createUserAndLogin({
      username: 'notif_ctrl_u1',
      email: 'nc1@example.com',
    });
    const list = await request(app).get('/api/v1/notifications').set('Cookie', token);
    expect(list.statusCode).toBe(200);
    expect(list.body.success).toBe(true);
    const count = await request(app).get('/api/v1/notifications/unread-count').set('Cookie', token);
    expect(count.statusCode).toBe(200);
    expect(count.body.success).toBe(true);
    const notifications = list.body?.data?.notifications || [];
    let id = notifications[0]?._id;
    if (!id) {
      // Crea una notifica fittizia tramite POST like per generare evento
      const postRes = await request(app)
        .post('/api/v1/posts/create')
        .set('x-csrf-token', csrfToken)
        .set('Cookie', `${token}; csrf-token=${csrfToken}`)
        .send({ content: 'Trigger notifica', topic: 'insight' });
      const postId = postRes.body.post._id;
      await request(app)
        .put(`/api/v1/posts/${postId}/like`)
        .set('x-csrf-token', csrfToken)
        .set('Cookie', `${token}; csrf-token=${csrfToken}`);
      const relist = await request(app).get('/api/v1/notifications').set('Cookie', token);
      id = relist.body?.data?.notifications?.[0]?._id;
    }
    if (id) {
      const mark = await request(app)
        .patch(`/api/v1/notifications/${id}/read`)
        .set('x-csrf-token', csrfToken)
        .set('Cookie', `${token}; csrf-token=${csrfToken}`);
      expect(mark.statusCode).toBe(200);
      const del = await request(app)
        .delete(`/api/v1/notifications/${id}`)
        .set('x-csrf-token', csrfToken)
        .set('Cookie', `${token}; csrf-token=${csrfToken}`);
      expect(del.statusCode).toBe(200);
    }
    const delAll = await request(app)
      .delete('/api/v1/notifications')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`);
    expect(delAll.statusCode).toBe(200);
  });
});
