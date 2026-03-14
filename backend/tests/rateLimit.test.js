/**
 * @jest-environment node
 */
import request from 'supertest';
import { app } from '../socket.js';

describe('Rate Limiting (non-blocking in test)', () => {
  it('non deve bloccare prima della soglia di test su /api/v1/auth/signin', async () => {
    const payload = { email: 'rate-limit-test@example.com', password: 'Password1!' };
    for (let i = 0; i < 20; i++) {
      const res = await request(app).post('/api/v1/auth/signin').send(payload);
      expect(res.status).not.toBe(429);
    }
  }, 30000);
});
