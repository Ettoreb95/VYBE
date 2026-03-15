/**
 * rateLimiter.js — Rate limiting con Redis store (Sprint 27 Blocco B)
 * Sostituisce/potenzia config/rateLimiter.js aggiungendo Redis store.
 *
 * Uso in app.js:
 *   import { signinLimiter, globalLimiter, ... } from './middlewares/rateLimiter.js';
 *
 * Fallback: se Redis non è disponibile, usa memory store (non distribuito ma non blocca).
 */
import rateLimit from 'express-rate-limit';
import logger from '../utils/logger.js';

// ─── Redis store factory (lazy — non blocca il boot se Redis è assente) ───
async function createRedisStore(prefix) {
  try {
    const { default: RedisStore } = await import('rate-limit-redis');
    const { default: redisClient } = await import('../config/redis.js');
    // rate-limit-redis v4 richiede sendCommand
    return new RedisStore({
      sendCommand: (...args) => redisClient.sendCommand(args),
      prefix: `rl:${prefix}:`,
    });
  } catch (e) {
    logger.warn(`[RATE LIMIT] Redis store non disponibile per "${prefix}", fallback memory: ${e.message}`);
    return undefined; // express-rate-limit usa memory store di default
  }
}

// ─── Helper factory ─────────────────────────────────────────────────
// Crea il limiter con store Redis in modo asincrono, poi lo swappa
function createLimiter({ prefix, windowMs, max, message, skipSuccessfulRequests = false }) {
  // Crea prima con memory store (sincrono, usabile subito)
  let limiterInstance = rateLimit({
    windowMs,
    max,
    standardHeaders: true,   // Retry-After standard RFC 6585
    legacyHeaders: false,
    skipSuccessfulRequests,
    handler: (req, res) => {
      logger.warn(`[RATE LIMIT] ${prefix} — IP=${req.ip} path=${req.path}`);
      res.status(429).json({
        success: false,
        code: 'RATE_LIMIT_EXCEEDED',
        message: message || 'Troppe richieste. Riprova tra qualche minuto.',
        retryAfter: Math.ceil(windowMs / 1000),
      });
    },
  });

  // Upgrade asincrono a Redis store
  createRedisStore(prefix).then((store) => {
    if (store) {
      limiterInstance = rateLimit({
        windowMs, max, standardHeaders: true, legacyHeaders: false,
        skipSuccessfulRequests, store,
        handler: (req, res) => {
          logger.warn(`[RATE LIMIT] ${prefix} — IP=${req.ip} path=${req.path}`);
          res.status(429).json({
            success: false, code: 'RATE_LIMIT_EXCEEDED',
            message: message || 'Troppe richieste. Riprova tra qualche minuto.',
            retryAfter: Math.ceil(windowMs / 1000),
          });
        },
      });
    }
  });

  // Proxy: delega sempre all'istanza corrente
  return (req, res, next) => limiterInstance(req, res, next);
}

// ─── Configurazioni ────────────────────────────────────────────────

/** 500 req / 15 min per IP — globale su tutte le route */
export const globalLimiter = createLimiter({
  prefix: 'global',
  windowMs: 15 * 60 * 1000,
  max: 500,
});

/** 10 tentativi signin / 15 min — anti brute force */
export const signinLimiter = createLimiter({
  prefix: 'signin',
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Troppi tentativi di accesso. Riprova tra 15 minuti.',
  skipSuccessfulRequests: true, // non conta i login andati a buon fine
});

/** 20 richieste auth / 15 min — su tutto /api/v1/auth/* */
export const authLimiter = createLimiter({
  prefix: 'auth',
  windowMs: 15 * 60 * 1000,
  max: 20,
});

/** 5 reset password / ora */
export const passwordResetLimiter = createLimiter({
  prefix: 'pwd-reset',
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: 'Troppi tentativi di reset. Riprova tra 1 ora.',
});

/** 30 upload / ora */
export const uploadLimiter = createLimiter({
  prefix: 'upload',
  windowMs: 60 * 60 * 1000,
  max: 30,
  message: 'Limite upload raggiunto. Riprova tra 1 ora.',
});

/** 100 ricerche / 15 min */
export const searchLimiter = createLimiter({
  prefix: 'search',
  windowMs: 15 * 60 * 1000,
  max: 100,
});
