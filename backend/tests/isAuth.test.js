import { describe, it, expect } from '@jest/globals';
import request from 'supertest';
import { app } from '../app.js';
import jwt from 'jsonwebtoken';

describe('isAuth middleware', () => {
  const secret = process.env.JWT_ACCESS_SECRET || 'test-secret';
  const userId = '507f1f77bcf86cd799439011';

  it('restituisce 401 senza cookie', async () => {
    const res = await request(app).get('/api/users/me');
    expect(res.status).toBe(401);
  });

  it('accetta token valido in cookie access_token', async () => {
    const token = jwt.sign({ userId }, secret, { expiresIn: '1h' });
    const res = await request(app)
      .get('/api/users/me')
      .set('Cookie', [`access_token=${token}`]);
    expect(res.status).not.toBe(401);
  });

  it('rifiuta token expired senza refresh cookie', async () => {
    const token = jwt.sign({ userId }, secret, { expiresIn: '-1s' });
    const res = await request(app)
      .get('/api/users/me')
      .set('Cookie', [`access_token=${token}`]);
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('SESSION_EXPIRED');
  });
});
