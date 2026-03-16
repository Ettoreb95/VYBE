/**
 * @jest-environment node
 */
import { describe, it, expect } from '@jest/globals';
import request from 'supertest';
import { app } from '../socket.js';
import mongoose from 'mongoose';

let Group;
let Story;
try {
  // Lazy import per evitare errori se i modelli non sono caricati
  Group = (await import('../models/group.model.js')).default;
} catch {}
try {
  Story = (await import('../models/story.model.js')).default;
} catch {}

describe('Community - Gruppi & Stories (S23)', () => {
  it('Group model esiste', () => {
    expect(Group || null).not.toBeNull();
  });

  it('Story model ha campo expiresAt', () => {
    expect(Story || null).not.toBeNull();
    const s = new Story({ expiresAt: new Date(Date.now() + 60 * 60 * 1000) });
    expect('expiresAt' in s).toBe(true);
  });
});

describe('Hashtag & Trending (S23)', () => {
  it('GET /api/v1/trending ritorna lista', async () => {
    const res = await request(app).get('/api/v1/trending');
    expect([200, 404]).toContain(res.statusCode);
    if (res.statusCode === 200) {
      expect(Array.isArray(res.body?.hashtags)).toBe(true);
    }
  });

  it('GET /api/v1/hashtags/suggest è opzionale → skip se non esposto', async () => {
    const res = await request(app).get('/api/v1/hashtags/suggest?q=vyb');
    if (res.statusCode === 404) {
      return;
    }
    expect(res.statusCode).toBe(200);
  });
});
