/**
 * @jest-environment node
 */
import request from 'supertest';
import { describe, it, expect } from '@jest/globals';
import { app } from '../socket.js';
import { createUserAndLogin } from './helpers.js';

describe('Message Controllers', () => {
  it('Crea conversazione, invia, legge e elimina messaggio', async () => {
    const a = await createUserAndLogin({ username: 'msg_ctrl_uA', email: 'mca@example.com' });
    const b = await createUserAndLogin({ username: 'msg_ctrl_uB', email: 'mcb@example.com' });

    const conv = await request(app)
      .post(`/api/v1/messages/conversations/${b.userId}`)
      .set('x-csrf-token', a.csrfToken)
      .set('Cookie', `${a.token}; csrf-token=${a.csrfToken}`);
    expect(conv.statusCode).toBeGreaterThanOrEqual(200);
    expect(conv.statusCode).toBeLessThan(300);
    const conversationId =
      conv.body?.data?._id || conv.body?.data?.conversation?._id || conv.body?.conversation?._id;

    const send = await request(app)
      .post(`/api/v1/messages/${conversationId}`)
      .set('x-csrf-token', a.csrfToken)
      .set('Cookie', `${a.token}; csrf-token=${a.csrfToken}`)
      .send({ text: 'Ciao!' });
    expect(send.statusCode).toBeGreaterThanOrEqual(200);
    const messageId =
      send.body?.data?._id || send.body?.data?.message?._id || send.body?.message?._id;

    const list = await request(app)
      .get(`/api/v1/messages/${conversationId}`)
      .set('Cookie', a.token);
    expect(list.statusCode).toBe(200);
    expect(Array.isArray(list.body?.data?.messages || list.body?.messages)).toBe(true);

    const read = await request(app)
      .put(`/api/v1/messages/${conversationId}/read`)
      .set('x-csrf-token', a.csrfToken)
      .set('Cookie', `${a.token}; csrf-token=${a.csrfToken}`);
    expect(read.statusCode).toBeGreaterThanOrEqual(200);
    expect(read.statusCode).toBeLessThan(300);

    const del = await request(app)
      .delete(`/api/v1/messages/${conversationId}/${messageId}`)
      .set('x-csrf-token', a.csrfToken)
      .set('Cookie', `${a.token}; csrf-token=${a.csrfToken}`);
    expect(del.statusCode).toBeGreaterThanOrEqual(200);
    expect(del.statusCode).toBeLessThan(300);
  });
});
