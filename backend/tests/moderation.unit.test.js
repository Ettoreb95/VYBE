/**
 * @jest-environment node
 */
import { describe, it, expect } from '@jest/globals';
import OffensiveTerm from '../models/offensiveTerm.model.js';
import { moderateContent, markFalsePositive } from '../services/contentModerator.js';
import request from 'supertest';
import { app } from '../socket.js';
import { createUserAndLogin, getCsrfToken } from './helpers.js';
import User from '../models/user.model.js';

describe('Content Moderator', () => {
  it('normalizza leet e rileva "h4t3 th1s" con termine "hate"', async () => {
    await OffensiveTerm.create({
      term: 'hate',
      language: 'en',
      category: 'hate',
      severity: 5,
      isActive: true,
    });
    const res = await moderateContent('h4t3 th1s', { language: 'auto', context: 'general' });
    expect(['warn', 'hide', 'flag']).toContain(res.action);
    expect(res.flaggedTerms.some((t) => t.term === 'hate')).toBe(true);
  });

  it('disattiva termine dopo 5 false positive', async () => {
    await OffensiveTerm.create({
      term: 'fooword',
      language: 'all',
      category: 'slang',
      severity: 6,
      isActive: true,
    });
    for (let i = 0; i < 5; i++) {
      // eslint-disable-next-line no-await-in-loop
      await markFalsePositive('fooword');
    }
    const term = await OffensiveTerm.findOne({ term: 'fooword' }).lean();
    expect(term.isActive).toBe(false);
  });
});

describe('Admin Moderation Endpoints', () => {
  it('GET /api/v1/admin/moderation/pending ritorna termini pending_review', async () => {
    await OffensiveTerm.create([
      {
        term: 'zeta',
        language: 'it',
        category: 'pending_review',
        severity: 3,
        isActive: false,
        reportCount: 4,
      },
      {
        term: 'omega',
        language: 'en',
        category: 'pending_review',
        severity: 3,
        isActive: false,
        reportCount: 2,
      },
      {
        term: 'alpha',
        language: 'en',
        category: 'pending_review',
        severity: 3,
        isActive: false,
        reportCount: 5,
      },
    ]);
    const csrf = await getCsrfToken(app);
    const { token, userId } = await createUserAndLogin({
      email: 'admin@example.com',
      username: 'admin_user',
    });
    await User.findByIdAndUpdate(userId, { role: 'admin' });
    const res = await request(app)
      .get('/api/v1/admin/moderation/pending')
      .set('x-csrf-token', csrf)
      .set('Cookie', `${token}; csrf-token=${csrf}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const list = res.body?.data?.terms || [];
    expect(list.length).toBeGreaterThanOrEqual(2);
    expect(list.every((t) => t.category === 'pending_review' && t.reportCount >= 3)).toBe(true);
  });
});
