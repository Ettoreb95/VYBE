/**
 * metrics.test.js — Test Blocco A (Sprint 27)
 */
import { describe, it, expect, beforeAll } from 'vitest';
import express from 'express';
import request from 'supertest';
import { metricsMiddleware, metricsEndpoint, httpRequestTotal, wsConnectionsActive } from './metrics.js';

function makeApp(metricsToken) {
  const app = express();
  if (metricsToken) process.env.METRICS_TOKEN = metricsToken;
  app.use(metricsMiddleware);
  app.get('/metrics', metricsEndpoint);
  app.get('/ping', (req, res) => res.json({ ok: true }));
  app.get('/api/posts/507f1f77bcf86cd799439011', (req, res) => res.json({ ok: true }));
  return app;
}

describe('metrics middleware', () => {
  beforeAll(() => { delete process.env.METRICS_TOKEN; });

  it('GET /metrics risponde 200 con text/plain (nessun token richiesto)', async () => {
    const res = await request(makeApp()).get('/metrics');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text/);
  });

  it('GET /metrics con token corretto → 200', async () => {
    const app = makeApp('secret123');
    const res = await request(app).get('/metrics').set('Authorization', 'Bearer secret123');
    expect(res.status).toBe(200);
    delete process.env.METRICS_TOKEN;
  });

  it('GET /metrics con token errato → 403', async () => {
    const app = makeApp('secret123');
    const res = await request(app).get('/metrics').set('Authorization', 'Bearer wrong');
    expect(res.status).toBe(403);
    delete process.env.METRICS_TOKEN;
  });

  it('le metriche contengono http_request_total dopo una richiesta', async () => {
    const app = makeApp();
    await request(app).get('/ping');
    const res = await request(app).get('/metrics');
    expect(res.text).toMatch(/http_request_total/);
  });

  it('wsConnectionsActive gauge è incrementabile', () => {
    wsConnectionsActive.inc();
    wsConnectionsActive.dec();
    // Non esplode = ok
  });
});
