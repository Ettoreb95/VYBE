/**
 * Regressioni — degradazione HTTP con Redis non disponibile.
 *
 * In NODE_ENV=test il modulo REALE config/redis.js espone un client mock con
 * isReady=true e get()→null. Questi test pilotano esplicitamente quel client
 * (isReady / get / del / keys / scanIterator) per riprodurre:
 *   - Redis non pronto PRIMA della richiesta;
 *   - Redis che CADE dopo il controllo iniziale;
 *   - Redis che TORNA disponibile;
 *   - cache assente ma fonte autorevole (MongoDB) disponibile;
 *   - moderazione strict invariata;
 *   - revoca token non verificabile → errore controllato (mai bypass);
 *   - nessuna invalidazione/cache cross-user impropria.
 */
import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';

import redisClient, { RedisUnavailableError, execRedis } from '../config/redis.js';
import { isRevoked, revokeToken } from '../services/tokenBlacklist.js';
import { checkTokenRevocation } from '../middlewares/checkTokenRevocation.js';
import { isAuth } from '../middlewares/isAuth.js';
import * as cacheUtils from '../utils/cache.js';
import * as feedCache from '../services/feedCache.service.js';
import { buildAntiCartelFeed } from '../services/engagementScore.js';
import User from '../models/user.model.js';
import Post from '../models/post.model.js';
import jwt from 'jsonwebtoken';

// contentModerator.js legge le chiavi a import-time: configurarle prima del
// dynamic import e mockare axios per provare che la valutazione upstream
// avviene comunque quando la modcache non è disponibile.
process.env.PERSPECTIVE_API_KEY = process.env.PERSPECTIVE_API_KEY || 'test-perspective-key';
process.env.OPENAI_API_KEY = '';
process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'testsecret';

jest.unstable_mockModule('axios', () => ({
  __esModule: true,
  default: { post: jest.fn() },
}));

const ORIGINALS = {
  isReady: redisClient.isReady,
  get: redisClient.get,
  setEx: redisClient.setEx,
  del: redisClient.del,
  keys: redisClient.keys,
  scanIterator: redisClient.scanIterator,
};

const makeRes = () => {
  const res = {};
  res.statusCode = null;
  res.body = null;
  res.status = jest.fn((code) => {
    res.statusCode = code;
    return res;
  });
  res.json = jest.fn((body) => {
    res.body = body;
    return res;
  });
  return res;
};

beforeEach(() => {
  redisClient.isReady = true;
  redisClient.get = ORIGINALS.get;
  redisClient.setEx = ORIGINALS.setEx;
  redisClient.del = ORIGINALS.del;
  redisClient.keys = ORIGINALS.keys;
  redisClient.scanIterator = ORIGINALS.scanIterator;
});

afterEach(() => {
  redisClient.isReady = ORIGINALS.isReady;
  redisClient.get = ORIGINALS.get;
  redisClient.setEx = ORIGINALS.setEx;
  redisClient.del = ORIGINALS.del;
  redisClient.keys = ORIGINALS.keys;
  redisClient.scanIterator = ORIGINALS.scanIterator;
});

describe('Redis degradation — primitive a attesa limitata', () => {
  it('execRedis ritorna not-ready immediatamente (nessun hang) se il client non è pronto', async () => {
    redisClient.isReady = false;
    const started = Date.now();
    const outcome = await execRedis((c) => c.get('k'));
    const elapsed = Date.now() - started;

    expect(outcome).toEqual({ ok: false, reason: 'not-ready' });
    expect(elapsed).toBeLessThan(200);
  });

  it('execRedis con client non pronto NON invoca l’operazione', async () => {
    redisClient.isReady = false;
    const op = jest.fn(() => Promise.resolve('x'));
    const outcome = await execRedis(op);
    expect(outcome).toEqual({ ok: false, reason: 'not-ready' });
    expect(op).not.toHaveBeenCalled();
  });

  it('execRedis con operazione completata ritorna { ok:true, value } e ripulisce il timer', async () => {
    redisClient.isReady = true;
    redisClient.get = jest.fn().mockResolvedValue('v');
    const clearSpy = jest.spyOn(globalThis, 'clearTimeout');

    const outcome = await execRedis((c) => c.get('k'));

    expect(outcome).toEqual({ ok: true, value: 'v' });
    // Il timer del timeout è stato ripulito (try/finally): nessun timer residuo.
    expect(clearSpy).toHaveBeenCalled();
    clearSpy.mockRestore();
  });

  it('execRedis traduce il rigetto dell’operazione in { ok:false, reason:"error" }', async () => {
    redisClient.isReady = true;
    const boom = new Error('boom');
    redisClient.get = jest.fn().mockRejectedValue(boom);

    const outcome = await execRedis((c) => c.get('k'));

    expect(outcome.ok).toBe(false);
    expect(outcome.reason).toBe('error');
    expect(outcome.error).toBe(boom);
  });

  it('execRedis gestisce un throw sincrono dentro l’operazione senza crash del processo', async () => {
    redisClient.isReady = true;
    const outcome = await execRedis(() => {
      throw new Error('sync-boom');
    });
    expect(outcome.ok).toBe(false);
    expect(outcome.reason).toBe('error');
  });

  it('execRedis tronca a timeout senza cancellare l’operazione pendente (nessun unhandled rejection)', async () => {
    redisClient.isReady = true;
    let resolveLate;
    redisClient.get = jest.fn(
      () =>
        new Promise((resolve) => {
          resolveLate = resolve;
        }),
    );

    const started = Date.now();
    const outcome = await execRedis((c) => c.get('k'), { timeoutMs: 40 });
    const elapsed = Date.now() - started;

    expect(outcome).toEqual({ ok: false, reason: 'timeout' });
    expect(elapsed).toBeGreaterThanOrEqual(30);
    // Il completamento tardivo non deve generare unhandled rejection.
    resolveLate('late');
    await new Promise((r) => setTimeout(r, 0));
  });

  it('getOrThrow lancia RedisUnavailableError quando lo stato non è verificabile', async () => {
    redisClient.isReady = false;
    await expect((await import('../config/redis.js')).getOrThrow('k')).rejects.toBeInstanceOf(
      RedisUnavailableError,
    );
  });

  it('cache.get è un miss controllato (null) con Redis non disponibile, e ritorna il valore quando disponibile', async () => {
    redisClient.isReady = false;
    expect(await cacheUtils.get('feed:u1:p1')).toBeNull();

    redisClient.isReady = true;
    redisClient.get = jest.fn().mockResolvedValue(JSON.stringify({ ok: 1 }));
    expect(await cacheUtils.get('feed:u1:p1')).toEqual({ ok: 1 });
  });

  it('cache.set/del sono no-op senza eccezioni con Redis non disponibile', async () => {
    redisClient.isReady = false;
    await expect(cacheUtils.set('feed:u1:p1', { a: 1 }, 60)).resolves.toBeUndefined();
    await expect(cacheUtils.del('feed:u1:p1')).resolves.toBeUndefined();
  });
});

describe('Redis degradation — isAuth (revoca token fail-closed)', () => {
  it('Redis non pronto prima della richiesta → 503 controllato, nessuna autorizzazione implicita', async () => {
    redisClient.isReady = false;
    const token = jwt.sign({ userId: 'u1', jti: 'jti-1' }, process.env.JWT_ACCESS_SECRET, {
      expiresIn: '1h',
    });
    const req = { cookies: { 'access-token': token }, path: '/api/posts' };
    const res = makeRes();
    const next = jest.fn();

    await isAuth(req, res, next);

    expect(res.statusCode).toBe(503);
    expect(res.body.code).toBe('SERVICE_UNAVAILABLE');
    expect(next).not.toHaveBeenCalled();
  });

  it('Redis cade dopo il controllo iniziale (legacy ok, revoca JTI non verificabile) → 503, non bypass', async () => {
    redisClient.isReady = true;
    redisClient.get = jest
      .fn()
      .mockResolvedValueOnce(null) // controllo legacy per-token: miss
      .mockRejectedValueOnce(new Error('ECONNRESET')); // verifica JTI: connessione persa
    const token = jwt.sign({ userId: 'u1', jti: 'jti-1' }, process.env.JWT_ACCESS_SECRET, {
      expiresIn: '1h',
    });
    const req = { cookies: { 'access-token': token }, path: '/api/posts' };
    const res = makeRes();
    const next = jest.fn();

    await isAuth(req, res, next);

    expect(res.statusCode).toBe(503);
    expect(next).not.toHaveBeenCalled();
  });

  it('Redis ritorna disponibile → la richiesta torna ad essere autorizzata', async () => {
    const token = jwt.sign({ userId: 'u1', jti: 'jti-1' }, process.env.JWT_ACCESS_SECRET, {
      expiresIn: '1h',
    });
    const build = () => ({
      req: { cookies: { 'access-token': token }, path: '/api/posts' },
      res: makeRes(),
      next: jest.fn(),
    });

    // Fase DOWN
    redisClient.isReady = false;
    const down = build();
    await isAuth(down.req, down.res, down.next);
    expect(down.res.statusCode).toBe(503);

    // Fase RESTORE
    redisClient.isReady = true;
    redisClient.get = jest.fn().mockResolvedValue(null);
    const up = build();
    await isAuth(up.req, up.res, up.next);
    expect(up.next).toHaveBeenCalledTimes(1);
    expect(up.req.userId).toBe('u1');
  });
});

describe('Redis degradation — revoca token (fail-closed)', () => {
  it('isRevoked lancia RedisUnavailableError quando la revoca non è verificabile', async () => {
    redisClient.isReady = false;
    await expect(isRevoked('jti-1')).rejects.toBeInstanceOf(RedisUnavailableError);
  });

  it('checkTokenRevocation risponde 503 (errore controllato), mai next()', async () => {
    redisClient.isReady = false;
    const req = { auth: { jti: 'jti-1' }, originalUrl: '/api/posts' };
    const res = makeRes();
    const next = jest.fn();

    await checkTokenRevocation(req, res, next);

    expect(res.statusCode).toBe(503);
    expect(res.body.code).toBe('SERVICE_UNAVAILABLE');
    expect(next).not.toHaveBeenCalled();
  });

  it('revokeToken non dichiara un successo se la scrittura non è avvenuta', async () => {
    const futureExp = Math.floor(Date.now() / 1000) + 600;

    redisClient.isReady = false;
    expect(await revokeToken('jti-1', futureExp)).toBe(false);

    redisClient.isReady = true;
    redisClient.setEx = jest.fn().mockResolvedValue('OK');
    expect(await revokeToken('jti-1', futureExp)).toBe(true);
  });
});

describe('Redis degradation — cache facoltativa e fonte autorevole', () => {
  it('getCachedFeed è un miss controllato (null) con Redis non disponibile', async () => {
    redisClient.isReady = false;
    expect(await feedCache.getCachedFeed('u1', 1)).toBeNull();
  });

  it('con Redis down il feed è servito dalla fonte autorevole (MongoDB)', async () => {
    redisClient.isReady = false;

    const viewer = await User.create({
      username: 'deg_viewer',
      email: 'deg_viewer@example.com',
      password: 'Password123!',
    });
    const author = await User.create({
      username: 'deg_author',
      email: 'deg_author@example.com',
      password: 'Password123!',
    });
    const post = await Post.create({
      author: author._id,
      content: 'contenuto autorevole',
      engagementScore: 10,
      status: 'published',
    });

    const feed = await buildAntiCartelFeed(String(viewer._id), 1, 10);
    expect(Array.isArray(feed)).toBe(true);
    expect(feed.some((p) => String(p._id) === String(post._id))).toBe(true);
  });
});

describe('Redis degradation — moderazione strict invariata', () => {
  it('modcache non disponibile: la valutazione upstream avviene comunque (nessun bypass)', async () => {
    const axios = (await import('axios')).default;
    axios.post.mockResolvedValue({
      data: { attributeScores: { TOXICITY: { summaryScore: { value: 0.92 } } } },
    });

    redisClient.isReady = false; // modcache non leggibile/scrivibile

    const { analyzeText } = await import('../middlewares/contentModerator.js');
    const result = await analyzeText('contenuto tossico di prova');

    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(result.source).toBe('perspective');
    expect(result.flagged).toBe(true);
  });

  it('modcache disponibile con hit: la voce viene riusata senza rivalutare', async () => {
    redisClient.isReady = true;
    redisClient.get = jest
      .fn()
      .mockResolvedValue(
        JSON.stringify({ flagged: true, scores: { TOXICITY: 0.9 }, source: 'cache' }),
      );

    const axios = (await import('axios')).default;
    const { analyzeText } = await import('../middlewares/contentModerator.js');
    const result = await analyzeText('contenuto tossico di prova');

    expect(axios.post).not.toHaveBeenCalled();
    expect(result.source).toBe('cache');
  });
});

describe('Redis degradation — scoping delle invalidazioni (nessuna cancellazione cross-user)', () => {
  it('invalidatePattern passa un MATCH scoped e cancella solo le chiavi restituite', async () => {
    const scoped = ['feed:u1:p1', 'feed:u1:p2'];
    // node-redis v5: scanIterator yielda ARRAY di chiavi per batch.
    redisClient.scanIterator = jest.fn(async function* () {
      yield ['feed:u1:p1'];
      yield ['feed:u1:p2'];
    });
    redisClient.del = jest.fn().mockResolvedValue(1);

    await cacheUtils.invalidatePattern('feed:u1:*');

    expect(redisClient.scanIterator).toHaveBeenCalledTimes(1);
    expect(redisClient.scanIterator.mock.calls[0][0]).toMatchObject({ MATCH: 'feed:u1:*' });
    // del viene chiamato con l'array di chiavi come primo argomento (flatten dei batch).
    const deleted = redisClient.del.mock.calls.flatMap((call) => call[0]).map(String);
    expect(deleted.slice().sort()).toEqual([...scoped].sort());
    expect(deleted.every((k) => k.startsWith('feed:u1:'))).toBe(true);
  });

  it('invalidateUserFeed usa il pattern anticartel scoped per utente', async () => {
    const scoped = ['feed:anticartel:u1:r3:p1'];
    redisClient.scanIterator = jest.fn(async function* () {
      yield scoped;
    });
    redisClient.del = jest.fn().mockResolvedValue(1);

    await feedCache.invalidateUserFeed('u1');

    expect(redisClient.scanIterator.mock.calls[0][0]).toMatchObject({
      MATCH: 'feed:anticartel:u1:*',
    });
    const deleted = redisClient.del.mock.calls.flatMap((call) => call[0]).map(String);
    expect(deleted).toEqual(scoped);
  });

  it('con Redis down l’invalidazione è saltata (no-op dichiarato): nessun del, nessuna eccezione', async () => {
    redisClient.isReady = false;
    redisClient.scanIterator = jest.fn(async function* () {
      yield 'feed:u1:p1';
    });
    redisClient.keys = jest.fn().mockResolvedValue(['feed:u1:p1']);
    redisClient.del = jest.fn().mockResolvedValue(1);

    await expect(cacheUtils.invalidatePattern('feed:u1:*')).resolves.toBeUndefined();
    await expect(feedCache.invalidateUserFeed('u1')).resolves.toBeUndefined();
    await expect(feedCache.invalidateFeed('u1')).resolves.toBeUndefined();

    expect(redisClient.scanIterator).not.toHaveBeenCalled();
    expect(redisClient.keys).not.toHaveBeenCalled();
    expect(redisClient.del).not.toHaveBeenCalled();
  });
});

describe('Redis degradation — scansione a budget limitato', () => {
  it('normalizza più batch e batch vuoti senza passare array annidati a DEL', async () => {
    redisClient.isReady = true;
    redisClient.scanIterator = jest.fn(async function* () {
      yield ['feed:u1:1', 'feed:u1:2'];
      yield []; // batch vuoto
      yield ['feed:u1:3'];
    });
    redisClient.del = jest.fn().mockResolvedValue(1);

    await cacheUtils.invalidatePattern('feed:u1:*');

    const args = redisClient.del.mock.calls.map((call) => call[0]);
    expect(args.length).toBeGreaterThan(0);
    for (const arg of args) {
      expect(Array.isArray(arg)).toBe(true);
      // Nessun array annidato: DEL riceve sempre stringhe piatte.
      for (const k of arg) expect(typeof k).toBe('string');
    }
    const deleted = args.flat().map(String).sort();
    expect(deleted).toEqual(['feed:u1:1', 'feed:u1:2', 'feed:u1:3'].sort());
  });

  it('la scansione si interrompe al budget: nessuna continuazione illimitata in background', async () => {
    redisClient.isReady = true;
    let yields = 0;
    let closedByBreak = false;
    redisClient.scanIterator = jest.fn(() =>
      (async function* () {
        try {
          for (let i = 0; i < 100000; i += 1) {
            yields += 1;
            yield [`feed:u1:p${i}`];
          }
        } finally {
          closedByBreak = true;
        }
      })(),
    );
    redisClient.del = jest.fn().mockResolvedValue(1);

    // Simula il superamento del budget: Date.now avanza oltre la soglia.
    let clock = 0;
    const nowSpy = jest.spyOn(Date, 'now').mockImplementation(() => {
      clock += 2000;
      return clock;
    });

    await cacheUtils.invalidatePattern('feed:u1:*');

    nowSpy.mockRestore();

    // Il loop si è fermato molto prima di esaurire l'iteratore (break + close).
    expect(yields).toBeLessThan(100000);
    expect(closedByBreak).toBe(true);
  });
});
