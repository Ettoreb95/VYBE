import { cache, execRedis, REDIS_SCAN_TIMEOUT_MS } from '../config/redis.js';
import logger from '../utils/logger.js';
let feedCacheHitRate = null;
try {
  const m = await import('../utils/metrics.js');
  feedCacheHitRate = m?.feedCacheHitRate || null;
} catch {}
let cacheHits = { inc: () => {} };
let cacheMisses = { inc: () => {} };
try {
  const m = await import('../utils/metrics.js');
  if (m?.cacheHits && typeof m.cacheHits.inc === 'function') cacheHits = m.cacheHits;
  if (m?.cacheMisses && typeof m.cacheMisses.inc === 'function') cacheMisses = m.cacheMisses;
} catch {}

const FEED_TTL = Number(process.env.FEED_CACHE_TTL || 300);
const FEED_ML_TTL = 300;
const FEED_CACHE_ENABLED =
  String(process.env.FEED_CACHE_ENABLED || 'true').toLowerCase() === 'true';
let antiCartelChecks = 0;
let antiCartelHits = 0;
const ANTICARTEL_REV_KEY_PREFIX = 'feed:anticartel:rev:';

// Ritorna la revisione corrente, oppure null se non è verificabile.
// Il chiamante deve trattare null come "niente cache": usando una revisione
// fittizia (es. 0) si rischierebbe di leggere/scrivere chiavi errate.
async function getAntiCartelRevision(userId) {
  const key = `${ANTICARTEL_REV_KEY_PREFIX}${userId}`;
  const r = await execRedis(
    (c) => (typeof c.get === 'function' ? c.get(key) : c.sendCommand(['GET', key])),
    { label: 'anticartel.rev.get' },
  );
  if (!r.ok) return null;
  const n = parseInt(String(r.value ?? '0'), 10);
  return Number.isFinite(n) ? n : 0;
}

export async function getCachedFeed(userId, page) {
  const key = `feed:${userId}:p${page}`;
  let val;
  try {
    val = await cache.get(key);
  } catch (err) {
    try {
      logger.warn(`Failed to read feed cache: ${err?.message || 'error'}`);
    } catch {}
  }
  const out = val ?? null;
  try {
    if (out) cacheHits.inc();
    else cacheMisses.inc();
  } catch {}
  return out;
}

export async function setCachedFeed(userId, page, data) {
  const key = `feed:${userId}:p${page}`;
  try {
    await cache.set(key, data, FEED_TTL);
  } catch (err) {
    try {
      logger.warn(`Failed to write feed cache: ${err?.message || 'error'}`);
    } catch {}
  }
}

export async function getCachedMlRanking(userId, signature) {
  const key = `feed:ml:${userId}:${signature}`;
  try {
    return (await cache.get(key)) ?? null;
  } catch {
    return null;
  }
}

export async function setCachedMlRanking(userId, signature, data) {
  const key = `feed:ml:${userId}:${signature}`;
  try {
    await cache.set(key, data, FEED_ML_TTL);
  } catch (err) {
    try {
      logger.warn(`Failed to set ML feed cache: ${err?.message || 'error'}`);
    } catch {}
  }
}

export async function invalidateFeed(userId) {
  // Invalidazione best-effort: se Redis non è disponibile viene saltata e le
  // voci restano potenzialmente stale fino alla scadenza del TTL.
  await execRedis(
    async (c) => {
      if (typeof c.keys !== 'function') return;
      const keys = await c.keys(`feed:${userId}:*`);
      if (keys.length > 0) await c.del(keys);
    },
    { label: 'feed.invalidate', timeoutMs: REDIS_SCAN_TIMEOUT_MS },
  );
}

export async function getCachedAntiCartelFeed(userId, page) {
  if (!FEED_CACHE_ENABLED) return null;
  const rev = await getAntiCartelRevision(userId);
  // Revisione non verificabile → miss controllato: si prosegue sulla fonte
  // autorevole invece di servire una chiave potenzialmente sbagliata.
  if (rev === null) return null;
  const key = `feed:anticartel:${userId}:r${rev}:p${page}`;
  const val = await cache.get(key);
  antiCartelChecks += 1;
  if (val) antiCartelHits += 1;
  if (antiCartelChecks % 100 === 0) {
    const rate = antiCartelHits / Math.max(antiCartelChecks, 1);
    try {
      if (feedCacheHitRate && typeof feedCacheHitRate.set === 'function') {
        feedCacheHitRate.set(rate * 100);
      }
    } catch {}
    try {
      const level = rate < 0.6 ? 'warn' : 'info';
      logger[level](
        `[FeedCache] hit/miss ratio: ${(rate * 100).toFixed(1)}% (${antiCartelHits}/${antiCartelChecks})`,
      );
    } catch {}
  }
  return val;
}

export async function setCachedAntiCartelFeed(userId, page, data) {
  if (!FEED_CACHE_ENABLED) return;
  const rev = await getAntiCartelRevision(userId);
  // Senza revisione verificabile non si scrive: eviterebbe chiavi orfane.
  if (rev === null) return;
  const key = `feed:anticartel:${userId}:r${rev}:p${page}`;
  try {
    await cache.set(key, data, FEED_TTL);
  } catch (err) {
    try {
      logger.warn(`Failed to set anti-cartel feed cache: ${err?.message || 'error'}`);
    } catch {}
  }
}

export async function invalidateUserFeed(userId) {
  const pattern = `feed:anticartel:${userId}:*`;
  // Invalidazione best-effort con attesa limitata. Se Redis non è disponibile
  // l'invalidazione è saltata: le voci restano stale fino alla scadenza del TTL
  // (dati potenzialmente stale dichiarati, nessun errore silenzioso).
  await execRedis(
    async (c) => {
      // Budget interno di scansione: oltre il budget il loop si interrompe
      // invece di continuare a emettere SCAN/DEL in background.
      const deadline = Date.now() + REDIS_SCAN_TIMEOUT_MS;
      if (typeof c.scanIterator === 'function') {
        const keys = [];
        // node-redis v5 yielda ARRAY di chiavi per batch (v4 stringhe singole):
        // normalizziamo entrambe le forme prima di DEL.
        for await (const yielded of c.scanIterator({ MATCH: pattern, COUNT: 200 })) {
          if (Array.isArray(yielded)) {
            for (const k of yielded) if (k != null) keys.push(k);
          } else if (yielded != null) {
            keys.push(yielded);
          }
          if (keys.length >= 1000) {
            await c.del(keys.splice(0, keys.length));
          }
          if (Date.now() > deadline) break;
        }
        if (keys.length > 0) {
          await c.del(keys);
        }
        return;
      }
      let cursor = '0';
      do {
        const [nextCursor, found] = await c.sendCommand([
          'SCAN',
          cursor,
          'MATCH',
          pattern,
          'COUNT',
          '200',
        ]);
        cursor = nextCursor;
        if (Array.isArray(found) && found.length) {
          await c.del(found);
        }
        if (Date.now() > deadline) break;
      } while (cursor !== '0');
    },
    { label: 'feed.invalidateUser', timeoutMs: REDIS_SCAN_TIMEOUT_MS },
  );
}
