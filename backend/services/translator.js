import crypto from 'crypto';
import logger from '../utils/logger.js';
import { cache } from '../config/redis.js';

const BASE_URL = process.env.LIBRETRANSLATE_URL || 'http://libretranslate:5000';
const CACHE_TTL_SECONDS = 60 * 60 * 24; // 24h
const DISABLE_EXTERNAL_TRANSLATOR =
  process.env.NODE_ENV === 'test' || process.env.LIBRETRANSLATE_DISABLED === '1';

function sha256Hex(input) {
  return crypto.createHash('sha256').update(String(input), 'utf8').digest('hex');
}

export async function detectLanguage(text) {
  if (DISABLE_EXTERNAL_TRANSLATOR) return 'unknown';
  try {
    const r = await fetch(`${BASE_URL}/detect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: text }),
    });
    if (!r.ok) {
      logger.warn(`[Translator] detect failed: ${r.status}`);
      return 'unknown';
    }
    const data = await r.json().catch(() => []);
    const lang = Array.isArray(data) && data[0]?.language ? data[0].language : 'unknown';
    return lang || 'unknown';
  } catch (err) {
    logger.warn(`[Translator] detect error: ${err.message}`);
    return 'unknown';
  }
}

export async function translateText(text, targetLang, sourceLang = 'auto') {
  if (!text || !targetLang) return text;
  if (DISABLE_EXTERNAL_TRANSLATOR) return text;
  const key = `trans:${sha256Hex(text)}:${targetLang}`;

  // Try Redis cache (optional)
  try {
    const cached = await cache.get(key);
    if (cached && typeof cached === 'string') {
      return cached;
    }
  } catch {
    // ignore cache errors
  }

  try {
    const r = await fetch(`${BASE_URL}/translate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        q: text,
        source: sourceLang || 'auto',
        target: targetLang,
        format: 'text',
      }),
    });
    if (!r.ok) {
      logger.warn(`[Translator] translate failed: ${r.status}`);
      return text;
    }
    const data = await r.json().catch(() => ({}));
    const translated = data?.translatedText ?? text;

    // Save to cache (best-effort)
    try {
      await cache.set(key, translated, CACHE_TTL_SECONDS);
    } catch {
      // ignore cache errors
    }
    return translated;
  } catch (err) {
    logger.warn(`[Translator] translate error: ${err.message}`);
    return text;
  }
}

export async function translatePost(post, targetLang) {
  if (!post) return null;
  const sourceLang = post.language && post.language !== 'unknown' ? post.language : 'auto';

  const translatedContentPromise = translateText(post.content || '', targetLang, sourceLang);
  const commentsArray = post.comments || [];
  const commentsPromises = commentsArray.map(async (c) => {
    const cSource = c.language && c.language !== 'unknown' ? c.language : 'auto';
    const translated = await translateText(c.content || '', targetLang, cSource);
    return {
      ...c,
      originalContent: c.content || '',
      content: translated,
    };
  });

  const [translatedContent, translatedComments] = await Promise.all([
    translatedContentPromise,
    Promise.all(commentsPromises),
  ]);

  return {
    ...post,
    originalContent: post.content || '',
    content: translatedContent,
    comments: translatedComments,
  };
}
