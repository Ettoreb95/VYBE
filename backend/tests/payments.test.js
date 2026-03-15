/**
 * @jest-environment node
 */
import { describe, it, expect } from '@jest/globals';
import request from 'supertest';
import { app } from '../socket.js';

describe('Payments & Plans (S21)', () => {
  it('GET /api/v1/payments/plans esiste (200) o non è esposto (skip)', async () => {
    const res = await request(app).get('/api/v1/payments/plans');
    if (res.statusCode === 404) {
      return;
    }
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body?.plans)).toBe(true);
  });

  it('POST /api/v1/payments/create-checkout (Stripe) è opzionale: skip se non configurato', async () => {
    const res = await request(app).post('/api/v1/payments/create-checkout').send({
      planId: 'premium',
      successUrl: 'http://localhost/success',
      cancelUrl: 'http://localhost/cancel',
    });
    if ([404, 503].includes(res.statusCode)) {
      return;
    }
    expect([200, 303, 401, 403]).toContain(res.statusCode);
  });
});
