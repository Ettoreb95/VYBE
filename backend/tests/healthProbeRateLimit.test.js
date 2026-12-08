/**
 * @jest-environment node
 *
 * Test #70 — rate limiting delle probe di orchestrazione (/healthz, /readyz).
 *
 * Verifica i requisiti del fix:
 *  - la soglia ha margine >= 10x rispetto alla frequenza reale delle probe;
 *  - alla frequenza reale (/healthz, /readyz) non si riceve mai 429;
 *  - oltre soglia la probe riceve 429 e l'handler (quindi il ping al DB di
 *    /readyz) NON viene invocato;
 *  - /readyz continua a rispondere 503 quando il DB non è pronto.
 */
import { describe, it, expect, afterEach, jest } from '@jest/globals';
import request from 'supertest';
import mongoose from 'mongoose';

jest.setTimeout(30000);

// Store in-memory per i limiter: sostituisce rate-limit-redis (in test il
// client Redis reale non è disponibile) così i contatori persistono tra le
// richieste, come in produzione. Stesso pattern di rateLimiter.test.js.
class MockRedisStore {
  constructor(opts) {
    this.prefix = opts?.prefix || 'rl:test:';
    this.counts = new Map();
    this.resetTime = new Date(Date.now() + 60_000);
  }
  async increment(key) {
    const k = `${this.prefix}${key}`;
    const v = (this.counts.get(k) || 0) + 1;
    this.counts.set(k, v);
    return { totalHits: v, resetTime: this.resetTime };
  }
  async decrement(key) {
    const k = `${this.prefix}${key}`;
    this.counts.set(k, Math.max((this.counts.get(k) || 1) - 1, 0));
  }
  async resetKey(key) {
    this.counts.delete(`${this.prefix}${key}`);
  }
  async resetAll() {
    this.counts.clear();
  }
}

await jest.unstable_mockModule('rate-limit-redis', () => ({
  __esModule: true,
  default: MockRedisStore,
}));

// I rate limit reali sono attivi solo fuori dal bypass: qui li abilitiamo
// esplicitamente (il default dei test è DISABLE_RATE_LIMIT=true → limiter noop).
process.env.DISABLE_RATE_LIMIT = 'false';

const { LIMITS } = await import('../middlewares/rateLimiter.js');
const { app } = await import('../socket.js');

afterEach(() => {
  jest.restoreAllMocks();
});

describe('#70 — rate limit delle probe di orchestrazione', () => {
  it('la soglia rispetta un margine >= 10x sulla frequenza reale', () => {
    // Frequenza reale: gli healthcheck di compose/Dockerfile girano ogni 30s
    // per sorgente → 2 richieste/minuto. Il limiter è tarato sul bucket più
    // carico (dietro nginx, senza `trust proxy`, tutti i client esterni
    // condividono lo stesso req.ip).
    const realProbesPerMinute = 2;
    const realProbesPerWindow = realProbesPerMinute * (LIMITS.probe.windowMs / 60000);

    expect(LIMITS.probe.windowMs).toBe(60 * 1000);
    expect(LIMITS.probe.max).toBeGreaterThanOrEqual(10 * realProbesPerWindow);
  });

  it('alla frequenza reale le probe rispondono 200/503 e mai 429', async () => {
    // 20 chiamate complessive = 10x la frequenza reale per sorgente nella
    // finestra: ben oltre il traffico effettivo delle probe.
    for (let i = 0; i < 10; i += 1) {
      const live = await request(app).get('/healthz');
      expect(live.status).toBe(200);

      const ready = await request(app).get('/readyz');
      expect([200, 503]).toContain(ready.status);
    }
  });

  it('oltre la soglia risponde 429 e non invoca il ping al DB', async () => {
    const pingSpy = jest.fn().mockResolvedValue({ ok: 1 });
    jest.spyOn(mongoose.connection.db, 'admin').mockReturnValue({ ping: pingSpy });

    // Satura il bucket delle probe (condiviso tra /healthz e /readyz) usando
    // la liveness, che non tocca il DB.
    for (let i = 0; i < LIMITS.probe.max; i += 1) {
      const res = await request(app).get('/healthz');
      expect(res.status).toBe(200);
    }

    // La richiesta eccedente deve essere bloccata prima dell'handler: nessun
    // accesso al DB e risposta 429 con Retry-After.
    const blocked = await request(app).get('/readyz');
    expect(blocked.status).toBe(429);
    expect(blocked.headers['retry-after']).toBeDefined();
    expect(pingSpy).not.toHaveBeenCalled();
  });

  it('/readyz risponde 503 quando il DB non è pronto', async () => {
    const original = Object.getOwnPropertyDescriptor(mongoose.connection, 'readyState');
    Object.defineProperty(mongoose.connection, 'readyState', {
      configurable: true,
      get: () => 0,
    });
    try {
      const res = await request(app).get('/readyz');
      expect(res.status).toBe(503);
      expect(res.body.status).toBe('not_ready');
      expect(res.body.failing).toContain('mongodb');
    } finally {
      if (original) {
        Object.defineProperty(mongoose.connection, 'readyState', original);
      } else if (Object.prototype.hasOwnProperty.call(mongoose.connection, 'readyState')) {
        delete mongoose.connection.readyState;
      }
    }
  });
});
