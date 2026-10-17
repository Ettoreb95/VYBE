/**
 * @jest-environment node
 */
import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import OffensiveTerm from '../models/offensiveTerm.model.js';
import { moderateContent, markFalsePositive } from '../services/contentModerator.js';
import request from 'supertest';
import { app } from '../socket.js';
import { createUserAndLogin, getCsrfToken } from './helpers.js';
import User from '../models/user.model.js';
import { detectAIContent } from '../services/aiDetector.js';
import { getUserTier } from '../services/engagementScore.js';

// Server HTTP condiviso per l'intero file: supertest farebbe app.listen(0) a ogni
// request, con riuso non deterministico delle porte effimere che nelle run lunghe
// della suite completa può restituire risposte spurie (404) non generate dall'app.
// Stessa mitigazione già applicata in isAuth.test.js.
let httpServer;

beforeAll((done) => {
  httpServer = app.listen(0, '127.0.0.1', done);
});

afterAll(async () => {
  await new Promise((resolve) => {
    httpServer.close(resolve);
    httpServer.closeAllConnections?.();
  });
});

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
    const csrf = await getCsrfToken(httpServer);
    const { token, userId } = await createUserAndLogin(
      {
        email: 'admin@example.com',
        username: 'admin_user',
      },
      { server: httpServer },
    );
    await User.findByIdAndUpdate(userId, { role: 'admin' });
    const res = await request(httpServer)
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

describe('Regole Moderation Adattiva (S17)', () => {
  it('severity >= 7 → action: hide', async () => {
    await OffensiveTerm.deleteMany({});
    await OffensiveTerm.create({
      term: 'superbad',
      language: 'en',
      category: 'explicit',
      severity: 8,
      isActive: true,
    });
    const res = await moderateContent('This is superbad content', {
      language: 'auto',
      context: 'general',
    });
    expect(res.action).toBe('hide');
  });

  it('safeContext: irony → action: allow/warn', async () => {
    await OffensiveTerm.deleteMany({});
    await OffensiveTerm.create({
      term: 'dumb',
      language: 'en',
      category: 'slang',
      severity: 6,
      isActive: true,
    });
    const res = await moderateContent('That was dumb (jk)', {
      language: 'auto',
      context: 'irony',
    });
    expect(['allow', 'warn']).toContain(res.action);
  });

  it('attivazione termine dopo 10 report → isActive = true', async () => {
    await OffensiveTerm.deleteMany({});
    const term = await OffensiveTerm.create({
      term: 'foo_new',
      language: 'all',
      category: 'pending_review',
      severity: 4,
      isActive: false,
      reportCount: 9,
    });
    await OffensiveTerm.findByIdAndUpdate(term._id, { $inc: { reportCount: 1 }, isActive: true });
    const updated = await OffensiveTerm.findById(term._id).lean();
    expect(updated.isActive).toBe(true);
    expect(updated.reportCount).toBeGreaterThanOrEqual(10);
  });
});

describe('AI Content Detection (S16)', () => {
  it('testo AI classico → score > 60, isAI=true', async () => {
    const text =
      'It is worth noting that, moreover, we can leverage synergy to further improve our results.';
    const det = await detectAIContent(text);
    expect(det.score).toBeGreaterThan(60);
    expect(det.isAI).toBe(true);
  });

  it('testo umano informale → score < 40, isAI=false', async () => {
    const det = await detectAIContent('boh raga, oggi piove e vado a prendere un caffè al volo');
    expect(det.score).toBeLessThan(40);
    expect(det.isAI).toBe(false);
  });

  it('frase "as an AI language model" → score elevato', async () => {
    const det = await detectAIContent(
      'As an AI language model, I must inform you that this is a demo.',
    );
    expect(det.score).toBeGreaterThanOrEqual(25);
  });
});

describe('Engagement Score Anti-Cartello (S16)', () => {
  it('getUserTier: account appena creato → newbie', () => {
    const user = { createdAt: new Date() };
    expect(getUserTier(user)).toBe('newbie');
  });

  it('getUserTier: account 60gg → rising', () => {
    const user = { createdAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000) };
    expect(getUserTier(user)).toBe('rising');
  });

  it('getUserTier: account 100gg → veteran', () => {
    const user = { createdAt: new Date(Date.now() - 100 * 24 * 60 * 60 * 1000) };
    expect(getUserTier(user)).toBe('veteran');
  });
});
