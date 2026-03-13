import rateLimit from 'express-rate-limit';
import RedisStore from 'rate-limit-redis';
import redis from './redis.js';
import logger from '../utils/logger.js';
import { blockIp } from '../middlewares/ipReputation.js';

function createLimiter({ windowMs, max, keyPrefix, message }) {
  const options = {
    windowMs,
    max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: (req) => {
      return req.user?.id ? `${keyPrefix}:user:${req.user.id}` : `${keyPrefix}:ip:${req.ip}`;
    },
    handler: async (req, res) => {
      logger.warn('Rate limit exceeded', {
        correlationId: req.correlationId,
        ip: req.ip,
        userId: req.user?.id,
        path: req.path,
        keyPrefix,
      });
      try {
        const ip = req.ip;
        const vKey = `rl:violations:${ip}`;
        const count = await redis.incr(vKey);
        if (count === 1) {
          await redis.expire(vKey, 3600);
        }
        if (count >= 5) {
          await blockIp(ip, 3600);
          logger.warn('IP auto-blocked due to repeated rate limit violations', {
            ip,
            violations: count,
          });
        }
      } catch (_e) {
        // fail open
      }
      res.status(429).json({
        success: false,
        code: 'RATE_LIMIT_EXCEEDED',
        message,
        retryAfter: Math.ceil(windowMs / 1000),
      });
    },
    // Skip for health checks only
    skip: (req) => req.path === '/health',
  };
  if (process.env.NODE_ENV !== 'test') {
    options.store = new RedisStore({
      sendCommand: (...args) => redis.sendCommand(args),
      prefix: keyPrefix,
    });
  }
  return rateLimit(options);
}

export const signInLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 1000 : 20,
  keyPrefix: 'rl:auth:signin',
  message: 'Troppi tentativi di accesso. Riprova tra 15 minuti.',
});

export const signUpLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 1000 : 20,
  keyPrefix: 'rl:auth:signup',
  message: 'Troppi tentativi di registrazione. Riprova tra 15 minuti.',
});

export const apiLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 1000 : 100,
  keyPrefix: 'rl:api',
  message: 'Troppe richieste. Limite: 100/minuto.',
});

export const uploadLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 1000 : 20,
  keyPrefix: 'rl:upload',
  message: 'Limite upload raggiunto. Riprova tra 1 ora.',
});

export const searchLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 1000 : 30,
  keyPrefix: 'rl:search',
  message: 'Troppo ricerche. Limite: 30/minuto.',
});
