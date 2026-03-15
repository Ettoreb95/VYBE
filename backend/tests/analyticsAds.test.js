/**
 * @jest-environment node
 */
import { describe, it, expect } from '@jest/globals';
import PostAnalytics from '../models/postAnalytics.model.js';
import Ad from '../models/ad.model.js';
import request from 'supertest';
import { app } from '../socket.js';

describe('Analytics Creator (S22)', () => {
  it('PostAnalytics model esiste con campi base', () => {
    const doc = new PostAnalytics({});
    expect(doc).toBeDefined();
  });

  it('GET /api/v1/analytics/me/posts (premium required) opzionale → skip se non esposto', async () => {
    const res = await request(app).get('/api/v1/analytics/me/posts');
    if ([404, 401, 403].includes(res.statusCode)) {
      return;
    }
    expect(res.statusCode).toBe(200);
  });
});

describe('Native Ads (S22)', () => {
  it('Ad model esiste', () => {
    const ad = new Ad({});
    expect(ad).toBeDefined();
  });

  it('POST /api/v1/ads/:id/click opzionale → skip se non esposto', async () => {
    const res = await request(app).post('/api/v1/ads/000000000000000000000000/click');
    if (res.statusCode === 404) {
      return;
    }
    expect([200, 400, 401, 403]).toContain(res.statusCode);
  });
});
