import rateLimit from 'express-rate-limit';
import RedisStore from 'rate-limit-redis';
import redisClient, { execRedis } from '../config/redis.js';
import logger from '../utils/logger.js';
import { hashIp } from '../utils/crypto.js';

/**
 * Crea un'istanza RedisStore compatibile con express-rate-limit v7.
 * Fallback a memory store se Redis non è disponibile.
 */
function createStore(prefix) {
  try {
    if (!redisClient?.isReady) return undefined;
    return new RedisStore({
      sendCommand: (...args) =>
        // Attesa limitata: durante un outage il rate-limit store non deve
        // appendere la richiesta HTTP (fallback al reply neutro già usato
        // quando il client non è pronto).
        execRedis((c) => c.sendCommand(args), { label: 'ratelimit.sendCommand' }).then((r) =>
          r.ok ? r.value : ['0', []],
        ),
      prefix: `rl:${prefix}:`,
    });
  } catch {
    logger.warn(`[RateLimit] Redis store non disponibile per '${prefix}', uso memory store`);
    return undefined; // express-rate-limit usa memory store come fallback
  }
}

export const LIMITS = {
  global: { windowMs: 15 * 60 * 1000, max: 500 }, // 500 req/15min per IP
  auth: { windowMs: 15 * 60 * 1000, max: 20 }, // 20 tentativi auth/15min
  signin: { windowMs: 15 * 60 * 1000, max: 10 }, // 10 signin/15min (brute force)
  passwordReset: { windowMs: 60 * 60 * 1000, max: 5 }, // 5 reset/ora
  emailVerify: { windowMs: 15 * 60 * 1000, max: 5 }, // 5 req/15min per IP
  emailConfirm: { windowMs: 15 * 60 * 1000, max: 3 }, // 3 req/15min per IP
  upload: { windowMs: 60 * 60 * 1000, max: 30 }, // 30 upload/ora
  search: { windowMs: 60 * 1000, max: 30 }, // 30 search/min
  // Probe di orchestrazione (/healthz, /readyz). Sorgenti legittime (punto 2):
  // healthcheck compose/Docker ogni 30s → 2 richieste/min per sorgente, su ~3
  // sorgenti (loopback del backend, loopback del proxy, monitor esterni).
  // `trust proxy` NON è configurato, quindi dietro il reverse proxy tutti i
  // client esterni condividono lo stesso req.ip: la soglia è tarata sul
  // bucket più carico (proxy) con margine >10x. Il limiter risponde 429 prima
  // dell'handler, così /readyz non esegue alcun accesso al DB quando è bloccato.
  probe: { windowMs: 60 * 1000, max: 300 },
};

// Bypass dei rate limit: ammesso SOLO fuori dalla produzione (test/E2E).
// In produzione la variabile viene ignorata (e loggata) così una
// configurazione errata non può spegnere silenziosamente la protezione.
const bypassRequested = String(process.env.DISABLE_RATE_LIMIT || '').toLowerCase() === 'true';
const rateLimitDisabled = process.env.NODE_ENV !== 'production' && bypassRequested;

if (bypassRequested && process.env.NODE_ENV === 'production') {
  logger.error('[RateLimit] DISABLE_RATE_LIMIT ignorato: non è ammesso in production');
} else if (rateLimitDisabled && process.env.NODE_ENV !== 'test') {
  logger.warn(`[RateLimit] DISABLE_RATE_LIMIT attivo in NODE_ENV=${process.env.NODE_ENV}`);
}

function buildLimiter(key, options = {}) {
  if (rateLimitDisabled) {
    const mw = (_req, _res, next) => next();
    mw.resetKey = () => {};
    return mw;
  }
  const { windowMs, max } = LIMITS[key];
  return rateLimit({
    windowMs,
    limit: max,
    standardHeaders: 'draft-7', // Invia header RateLimit-*
    legacyHeaders: false,
    store: createStore(key),
    handler: (req, res) => {
      const retryAfter = Math.ceil(windowMs / 1000);
      logger.warn(`[RateLimit] ${key} limit reached`, { ipHash: hashIp(req.ip) });
      res.status(429).set('Retry-After', String(retryAfter)).json({
        success: false,
        message: 'Troppe richieste. Riprova più tardi.',
        retryAfter,
      });
    },
    ...options,
  });
}

// Limiter globale (tutte le route)
export const globalLimiter = buildLimiter('global');

// Limiter per tutto /api/auth/*
export const authLimiter = buildLimiter('auth');

// Limiter specifico per POST /api/auth/signin
export const signinLimiter = buildLimiter('signin');

// Limiter per reset password
export const passwordResetLimiter = buildLimiter('passwordReset');

export const emailVerifyLimiter = buildLimiter('emailVerify');

export const emailConfirmLimiter = buildLimiter('emailConfirm');

// Limiter per upload
export const uploadLimiter = buildLimiter('upload');

// Limiter per search
export const searchLimiter = buildLimiter('search');

// Limiter dedicato alle probe di orchestrazione (/healthz e /readyz):
// evita che l'accesso al DB di /readyz resti privo di rate limiting (CodeQL
// js/missing-rate-limiting) senza far dipendere le probe da bot protection/auth.
export const probeLimiter = buildLimiter('probe');

export default {
  globalLimiter,
  authLimiter,
  signinLimiter,
  passwordResetLimiter,
  emailVerifyLimiter,
  emailConfirmLimiter,
  uploadLimiter,
  searchLimiter,
  probeLimiter,
};
