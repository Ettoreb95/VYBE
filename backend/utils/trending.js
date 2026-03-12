import redis from '../config/redis.js';
import logger from './logger.js';

const WINDOW_1H = 3600;
const WINDOW_24H = 86400;

export async function trackHashtag(hashtag, userId) {
  if (!hashtag || !userId) return;
  // Evita di forzare connessioni Redis in ambienti dove non è disponibile
  if (!redis?.isOpen) return;
  const tag = String(hashtag).toLowerCase().replace('#', '');
  const now = Date.now();
  const key1h = `trending:1h:${Math.floor(now / 1000 / WINDOW_1H)}`;
  const key24h = `trending:24h:${Math.floor(now / 1000 / WINDOW_24H)}`;
  try {
    await redis.zIncrBy(key1h, 1, tag);
    await redis.expire(key1h, WINDOW_1H * 2);
    await redis.zIncrBy(key24h, 1, tag);
    await redis.expire(key24h, WINDOW_24H * 2);
  } catch (err) {
    logger.warn('Failed to track hashtag', { hashtag: tag, error: err.message });
  }
}

export async function getTrending(window = '24h', limit = 10) {
  // Non tentare di connettersi implicitamente: ritorna lista vuota se Redis non è pronto
  if (!redis?.isOpen) return [];
  const now = Date.now();
  const windowSecs = window === '1h' ? WINDOW_1H : WINDOW_24H;
  const key = `trending:${window}:${Math.floor(now / 1000 / windowSecs)}`;
  try {
    const results = await redis.zRangeWithScores(key, 0, Math.max(0, limit - 1), { REV: true });
    return results.map(({ value, score }) => ({ hashtag: value, count: score }));
  } catch (err) {
    logger.warn('Failed to get trending', { window, error: err.message });
    return [];
  }
}
