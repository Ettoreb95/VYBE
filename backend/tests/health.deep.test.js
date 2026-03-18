import { describe, it, expect } from '@jest/globals';
import request from 'supertest';
import app from '../app.js';

describe('GET /health/deep', () => {
  it('risponde con 200 o 503', async () => {
    const res = await request(app).get('/health/deep');
    expect([200, 503]).toContain(res.status);
  });

  it('risponde con struttura corretta', async () => {
    const res = await request(app).get('/health/deep');
    expect(res.body.status).toBeDefined();
    expect(res.body.checks).toBeDefined();
    expect(res.body.timestamp).toBeDefined();
    expect(res.body.checks.mongodb).toBeDefined();
    expect(res.body.checks.redis).toBeDefined();
    expect(res.body.checks.pythonQueue).toBeDefined();
  });

  it('checks.mongodb ha status ok in ambiente test', async () => {
    const res = await request(app).get('/health/deep');
    expect(res.body.checks.mongodb.status).toBe('ok');
  });
});
