/**
 * @jest-environment node
 */
import request from 'supertest';
import { describe, it, expect } from '@jest/globals';
import User from '../models/user.model.js';
import { genToken } from '../config/token.js';
import { app } from '../socket.js';

describe('Admin route authorization', () => {
  it('DELETE /api/v1/admin/ip/unblock con utente non admin → 403', async () => {
    const unprivilegedUser = await User.create({
      username: 'nonadmin',
      email: 'nonadmin@example.com',
      password: 'Password123!',
      role: 'user',
    });

    const token = genToken(String(unprivilegedUser._id));

    const res = await request(app)
      .delete('/api/v1/admin/ip/unblock')
      .set('Cookie', [`token=${encodeURIComponent(token)}`])
      .send({ ip: '127.0.0.1' });

    expect(res.statusCode).toBe(403);
    expect(res.body).toMatchObject({
      success: false,
      message: expect.any(String),
    });
  });
});
