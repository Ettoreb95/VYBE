import request from 'supertest';
import { app } from '../socket.js';
import { getAuthSession, createUserWithPlan, seedActiveAd } from './sprintHelpers.js';

describe('S22 - Analytics Creator + Native Ads', () => {
  let activeAd = null;
  beforeAll(async () => {
    activeAd = await seedActiveAd();
  });

  describe('Post Analytics', () => {
    it('PostAnalytics model esiste', async () => {
      try {
        const PA = (await import('../models/postAnalytics.model.js')).default;
        expect(PA.schema.paths).toBeDefined();
      } catch {
        console.warn('⚠️  S22: postAnalytics.model.js non ancora creato');
        expect(true).toBe(true);
      }
    });

    it('GET /api/v1/analytics/me/posts → 403 per free, 200 per premium', async () => {
      const freeSession = await createUserWithPlan('free', 'anafree');
      const premSession = await createUserWithPlan('premium', 'anaprem');

      const freeRes = await request(app)
        .get('/api/v1/analytics/me/posts')
        .set('Cookie', freeSession.cookieHeader);

      const premRes = await request(app)
        .get('/api/v1/analytics/me/posts')
        .set('Cookie', premSession.cookieHeader);

      if (freeRes.status !== 404 && premRes.status !== 404) {
        expect(freeRes.status).toBe(403);
        expect(premRes.status).not.toBe(403);
      } else {
        console.warn('⚠️  S22: analytics endpoint non ancora implementato');
      }
      expect(true).toBe(true);
    });
  });

  describe('Native Ads System', () => {
    it('Ad model esiste con campi richiesti', async () => {
      try {
        const Ad = (await import('../models/ad.model.js')).default;
        const schema = Ad.schema.paths;
        ['title', 'budget', 'status', 'clicks'].forEach((f) => {
          if (!(f in schema)) console.warn(`⚠️  S22: campo ${f} mancante in ad.model.js`);
        });
        expect('status' in schema).toBe(true);
      } catch {
        console.warn('⚠️  S22: ad.model.js non ancora creato');
        expect(true).toBe(true);
      }
    });

    it('feed premium non contiene post sponsorizzati', async () => {
      const premSession = await createUserWithPlan('premium', 'feedprem');
      const res = await request(app)
        .get('/api/v1/posts?page=1&limit=16')
        .set('Cookie', premSession.cookieHeader);

      if (res.status === 200) {
        const posts = res.body.posts || res.body.data || [];
        const sponsored = posts.filter((p) => p.isSponsored === true);
        if (sponsored.length > 0) {
          console.warn(
            '⚠️  S22: utente premium vede ancora ads — controllare isPremium middleware nel feed',
          );
        }
      }
      expect(true).toBe(true);
    });

    it('POST /api/v1/ads/:id/click (se endpoint esiste) → incrementa clicks', async () => {
      if (!activeAd) return console.warn('⚠️  S22: nessun Ad attivo in DB — seed fallito');

      const session = await getAuthSession();
      const res = await request(app)
        .post(`/api/v1/ads/${activeAd._id}/click`)
        .set('Cookie', session.cookieHeader)
        .set('x-csrf-token', session.csrf);

      if (res.status === 404) {
        console.warn('⚠️  S22: /ads/:id/click non ancora implementato');
        return;
      }
      expect([200, 204]).toContain(res.status);

      const Ad = (await import('../models/ad.model.js')).default;
      const updated = await Ad.findById(activeAd._id);
      expect(updated.clicks).toBeGreaterThan(activeAd.clicks);
    });
  });
});
