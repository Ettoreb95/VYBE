import { execRedis, getOrThrow } from '../config/redis.js';
import logger from '../utils/logger.js';

export const TOKEN_BLACKLIST_KEY_PREFIX = 'auth:revoked:jti:';
export const TOKEN_BLACKLIST_INDEX_KEY = 'auth:revoked:jti:index';

function getBlacklistKey(jti) {
  return `${TOKEN_BLACKLIST_KEY_PREFIX}${String(jti).trim()}`;
}

function getRemainingTtlSeconds(exp) {
  const expSeconds = Number(exp);
  if (!Number.isFinite(expSeconds) || expSeconds <= 0) return 0;

  const nowSeconds = Math.floor(Date.now() / 1000);
  return Math.max(expSeconds - nowSeconds, 0);
}

async function indexRevokedToken(key, exp) {
  const r = await execRedis(
    async (c) => {
      if (typeof c.zAdd !== 'function') return;
      await c.zAdd(TOKEN_BLACKLIST_INDEX_KEY, [{ score: Number(exp), value: key }]);
      if (typeof c.zRemRangeByScore === 'function') {
        await c.zRemRangeByScore(
          TOKEN_BLACKLIST_INDEX_KEY,
          Number.NEGATIVE_INFINITY,
          Math.floor(Date.now() / 1000),
        );
      }
    },
    { label: 'tokenBlacklist.index' },
  );
  // L'indice è un artefatto ausiliario: se non aggiornato non invalida la revoca.
  if (!r.ok && r.reason !== 'not-ready') {
    logger.warn('Token blacklist index update skipped', { reason: r.reason });
  }
}

export async function revokeToken(jti, exp) {
  const normalizedJti = String(jti || '').trim();
  if (!normalizedJti) return false;

  const ttlSeconds = getRemainingTtlSeconds(exp);
  if (ttlSeconds <= 0) return false;

  const key = getBlacklistKey(normalizedJti);
  const r = await execRedis((c) => c.setEx(key, ttlSeconds, '1'), {
    label: 'tokenBlacklist.revoke',
  });

  // Se la scrittura non è andata a buon fine la revoca NON è registrata:
  // il chiamante non deve considerarla riuscita (nessun successo implicito).
  if (!r.ok) {
    logger.warn('Token revoke non registrata (Redis non disponibile)', { reason: r.reason });
    return false;
  }

  await indexRevokedToken(key, exp);
  return true;
}

/**
 * Verifica la revoca per JTI.
 *
 * Fail-closed: se lo stato non è verificabile (Redis non pronto, timeout,
 * errore) lancia RedisUnavailableError. Il chiamante deve tradurlo in un
 * errore controllato (503) e NON autorizzare implicitamente la richiesta.
 * Ritorna true/false solo quando lo stato è stato effettivamente verificato.
 */
export async function isRevoked(jti) {
  const normalizedJti = String(jti || '').trim();
  if (!normalizedJti) return false;

  const value = await getOrThrow(getBlacklistKey(normalizedJti));
  return value === '1';
}
