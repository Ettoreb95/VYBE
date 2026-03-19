/**
 * @jest-environment node
 */
import request from 'supertest';
import { app } from '../socket.js';
import { describe, it, expect, afterEach, jest } from '@jest/globals';

afterEach(() => {
  jest.clearAllMocks();
});

describe('Feature Flags API', () => {
  it('GET /api/flags/new-feed-algorithm returns enabled=false when Unleash is offline', async () => {
    const res = await request(app).get('/api/flags/new-feed-algorithm');
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ enabled: false });
  });
});
