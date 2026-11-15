import { execRedis, REDIS_SCAN_TIMEOUT_MS } from '../config/redis.js';

// Cache facoltativa: con Redis non disponibile ogni operazione è un miss
// controllato (null) o un no-op. L'invalidazione saltata lascia i dati
// potenzialmente stale fino alla scadenza del TTL (nessuna cancellazione
// implicita); la fonte autorevole resta accessibile.

export const get = async (key) => {
  const r = await execRedis((c) => c.get(key), { label: 'cache.get' });
  if (!r.ok || !r.value) return null;
  try {
    return JSON.parse(r.value);
  } catch {
    return null;
  }
};

export const set = async (key, data, ttlSeconds = 60) => {
  await execRedis((c) => c.setEx(key, ttlSeconds, JSON.stringify(data)), { label: 'cache.set' });
};

export const del = async (key) => {
  await execRedis((c) => c.del(key), { label: 'cache.del' });
};

// scanIterator (node-redis v5) yielda ARRAY di chiavi per batch, mentre in v4
// yieldava stringhe singole: normalizziamo entrambe le forme in un array piatto.
function collectScanKeys(yielded, out) {
  if (Array.isArray(yielded)) {
    for (const k of yielded) {
      if (k != null) out.push(k);
    }
  } else if (yielded != null) {
    out.push(yielded);
  }
}

export const invalidatePattern = async (pattern) => {
  await execRedis(
    async (c) => {
      // Budget interno di scansione: se lo SCAN supera l'attesa del chiamante,
      // il loop si interrompe invece di continuare a emettere SCAN/DEL in
      // background. (`Promise.race` nel wrapper NON cancella il comando: senza
      // questo controllo la scansione proseguirebbe oltre il timeout.)
      const deadline = Date.now() + REDIS_SCAN_TIMEOUT_MS;
      // Prefer scanIterator if available (node-redis v4+)
      if (typeof c.scanIterator === 'function') {
        const keys = [];
        for await (const yielded of c.scanIterator({ MATCH: pattern, COUNT: 100 })) {
          collectScanKeys(yielded, keys);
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
      // Fallback: manual SCAN loop
      let cursor = '0';
      do {
        const [nextCursor, found] = await c.sendCommand([
          'SCAN',
          cursor,
          'MATCH',
          pattern,
          'COUNT',
          '100',
        ]);
        cursor = nextCursor;
        if (Array.isArray(found) && found.length) {
          await c.del(found);
        }
        if (Date.now() > deadline) break;
      } while (cursor !== '0');
    },
    { label: 'cache.invalidatePattern', timeoutMs: REDIS_SCAN_TIMEOUT_MS },
  );
};

export default {
  get,
  set,
  del,
  invalidatePattern,
};
