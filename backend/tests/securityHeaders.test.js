/**
 * @jest-environment node
 */
import request from 'supertest';
import express from 'express';
import helmet from 'helmet';
import { describe, it, expect } from '@jest/globals';
import { getHealth } from '../controllers/health.controllers.js';
import crypto from 'crypto';

describe('Security Headers & CSP', () => {
  it('GET /health should include core security headers', async () => {
    const app = express();
    app.use((req, res, next) => {
      res.locals.nonce = crypto.randomBytes(16).toString('base64');
      next();
    });
    app.use(
      helmet({
        contentSecurityPolicy: {
          directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'", (req, res) => `'nonce-${res.locals.nonce}'`],
            styleSrc: ["'self'", (req, res) => `'nonce-${res.locals.nonce}'`],
            imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
            connectSrc: ["'self'", process.env.FRONTEND_URL || 'http://localhost:5173'],
            fontSrc: ["'self'"],
            objectSrc: ["'none'"],
            mediaSrc: ["'self'"],
            frameSrc: ["'none'"],
            reportUri: ['/api/csp-report'],
            upgradeInsecureRequests: [],
          },
        },
        frameguard: { action: 'sameorigin' },
        crossOriginEmbedderPolicy: false,
        hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
        referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      }),
    );
    app.use((req, res, next) => {
      res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.removeHeader('X-Powered-By');
      next();
    });
    app.get('/health', getHealth);

    const res = await request(app).get('/health');

    const xfo = res.headers['x-frame-options'];
    expect(xfo).toBeDefined();
    expect(['DENY', 'SAMEORIGIN']).toContain(String(xfo).toUpperCase());

    const xcto = res.headers['x-content-type-options'];
    expect(xcto).toBeDefined();
    expect(String(xcto).toLowerCase()).toBe('nosniff');

    const hsts = res.headers['strict-transport-security'];
    expect(hsts).toBeDefined();
    expect(String(hsts).toLowerCase()).toMatch(/max-age/);

    const csp = res.headers['content-security-policy'];
    expect(csp).toBeDefined();
    expect(String(csp).toLowerCase()).toMatch(/default-src/);
    expect(String(csp)).not.toMatch(/'unsafe-inline'/i);
    expect(String(csp)).toMatch(/nonce-/i);
    expect(String(csp)).toMatch(/report-uri\s+\/api\/csp-report/i);

    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
