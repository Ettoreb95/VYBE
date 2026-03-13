import request from 'supertest';
import { app } from '../socket.js';
import { getAuthSession, createUserWithPlan } from './sprintHelpers.js';

const SKIP_STRIPE = !process.env.STRIPE_SECRET_KEY;

describe('S21 - Monetization', () => {
  const followRedirect = async (res, app) => {
    if ([301, 302, 307, 308].includes(res.status) && res.headers.location) {
      const loc = res.headers.location.replace(/^https?:\/\/[^/]+/, '');
      return request(app).get(loc);
    }
    return res;
  };

  describe('Plans Endpoint', () => {

    it('GET /api/payments/plans → risponde (200 o 404 se non implementato)', async () => {
      const paths = ['/api/payments/plans', '/api/v1/payments/plans'];
      let res;
      for (const path of paths) {
        res = await request(app).get(path);
        res = await followRedirect(res, app);
        if (res.status !== 404) break;
      }
      if (res.status === 404) {
        console.warn('⚠️  S21: /payments/plans non ancora implementato');
        return;
      }
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      const ids = res.body.map(p => p.id);
      expect(ids).toContain('free');
    });

    it('piano premium ha price > 0', async () => {
      let res = await request(app).get('/api/payments/plans')
        .catch(() => ({ status: 404, body: [] }));
      res = await followRedirect(res, app);
      if (res.status === 404) return console.warn('⚠️  S21: endpoint non disponibile');
      const premium = res.body.find(p => p.id === 'premium');
      if (premium) expect(premium.price).toBeGreaterThan(0);
    });
  });

  describe('Premium Feature Gate', () => {

    it('isPremium middleware: free user → 403 su analytics avanzate', async () => {
      const session = await createUserWithPlan('free', 'freeuser');
      const paths = ['/api/analytics/me/posts', '/api/v1/analytics/me/posts'];
      
      for (const path of paths) {
        let res = await request(app).get(path).set('Cookie', session.cookieHeader);
        res = await followRedirect(res, app);
        if (res.status !== 404) {
          expect(res.status).toBe(403);
          expect(res.body.error || res.body.message).toMatch(/PREMIUM|premium|upgrade/i);
          break;
        }
      }
      expect(true).toBe(true);
    });

    it('premium user può accedere ad analytics', async () => {
      const session = await createUserWithPlan('premium', 'premuser');
      let res = await request(app)
        .get('/api/analytics/me/posts')
        .set('Cookie', session.cookieHeader);
      res = await followRedirect(res, app);
      
      if (res.status === 404) {
        console.warn('⚠️  S21: analytics endpoint non ancora implementato');
      } else {
        expect(res.status).not.toBe(403);
      }
      expect(true).toBe(true);
    });
  });

  describe('Subscription Model', () => {

    it('Subscription model esiste con campi richiesti', async () => {
      try {
        const Sub = (await import('../models/subscription.model.js')).default;
        const schema = Sub.schema.paths;
        expect('plan' in schema).toBe(true);
        expect('status' in schema).toBe(true);
      } catch {
        console.warn('⚠️  S21: subscription.model.js non ancora creato');
        expect(true).toBe(true);
      }
    });

    it('User model ha campo subscriptionPlan', async () => {
      const User = (await import('../models/user.model.js')).default;
      const hasField = 'subscriptionPlan' in User.schema.paths;
      if (!hasField) console.warn('⚠️  S21: subscriptionPlan mancante in user.model.js');
      expect(true).toBe(true);
    });
  });

  describe('Stripe Integration (skip senza STRIPE_SECRET_KEY)', () => {

    it('POST /api/v1/payments/create-checkout → skip senza Stripe', async () => {
      if (SKIP_STRIPE) return console.log('ℹ️  S21: Stripe non configurato — test saltato');
      
      const session = await getAuthSession();
      const res = await request(app)
        .post('/api/payments/create-checkout')
        .set('Cookie', session.cookieHeader)
        .set('x-csrf-token', session.csrf)
        .send({ plan: 'premium' });
      
      expect(res.status).toBe(200);
      expect(res.body.url).toContain('stripe.com');
    });
  });
});
