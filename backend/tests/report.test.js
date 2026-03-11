/**
 * @jest-environment node
 */
import { describe, it, expect } from '@jest/globals';
import request from 'supertest';
import { app } from '../socket.js';
import { createUserAndLogin, getCsrfToken } from './helpers.js';

describe('Report Endpoints', () => {
  it('should create a report for a target', async () => {
    const csrf = await getCsrfToken(app);
    const { token } = await createUserAndLogin();

    const res = await request(app)
      .post('/api/v1/posts/report')
      .set('x-csrf-token', csrf)
      .set('Cookie', `${token}; csrf-token=${csrf}`)
      .send({
        targetType: 'post',
        targetId: '507f1f77bcf86cd799439011',
        reason: 'spam',
        description: 'Test report',
      });

    expect([200, 201]).toContain(res.statusCode);
    expect(res.body.success).toBe(true);
  });
});
