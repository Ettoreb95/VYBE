import { rateLimit, MemoryStore } from 'express-rate-limit';
import RedisStore from 'rate-limit-redis';
import redisClient from '../config/redis.js';

const makeRedisStore = (prefix = 'rl:') => {
  if (process.env.NODE_ENV === 'test') {
    return new MemoryStore();
  }
  return new RedisStore({
    prefix,
    sendCommand: (...args) => redisClient.sendCommand(args),
  });
};

const getIp = (req) => req.ip || req.headers['x-forwarded-for'] || 'unknown';
const getEmail = (req) =>
  typeof req?.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
const keyIpAndEmail = (req) => {
  const ip = getIp(req);
  const email = getEmail(req) || 'no-email';
  return `${ip}:${email}`;
};

const isTest = process.env.NODE_ENV === 'test';

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: isTest ? 100 : 5, // evita early 429 nei test
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  store: makeRedisStore('rl:auth:'),
  skipSuccessfulRequests: true,
  // In ambiente di test limita solo le rotte critiche (/signin, /signup) per evitare effetti collaterali
  skip: (req) => {
    if (isTest) {
      const p = req.path || '';
      return !(p === '/signin');
    }
    return false;
  },
  message: {
    success: false,
    code: 'RATE_LIMIT_EXCEEDED',
    message: 'Too many login attempts, please try again after 15 minutes',
  },
});

export const writeLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  limit: isTest ? 1000 : 50, // 50 requests per 10 min
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  store: makeRedisStore('rl:write:'),
  message: {
    success: false,
    code: 'RATE_LIMIT_EXCEEDED',
    message: 'Too many write attempts, please try again after 10 minutes',
  },
});

export const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: isTest ? 1000 : 300, // 300 requests per 15 min
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  store: makeRedisStore('rl:gen:'),
  message: {
    success: false,
    code: 'RATE_LIMIT_EXCEEDED',
    message: 'Too many requests, please try again after 15 minutes',
  },
});

export const emailTargetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  limit: isTest ? 1000 : 5, // 5 attempts per email in 1 hour
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  store: makeRedisStore('rl:email:'),
  skipSuccessfulRequests: true, // conta solo i fallimenti (es. 4xx)
  keyGenerator: keyIpAndEmail, // combina IP + email per doppia protezione
  message: {
    success: false,
    code: 'RATE_LIMIT_EMAIL_LOCKED',
    message: 'Troppi tentativi per questa email. Account temporaneamente bloccato per 1 ora.',
  },
});

export const translationLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  limit: isTest ? 1000 : 30, // 30 requests per minute
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  store: makeRedisStore('rl:translate:'),
  message: {
    success: false,
    code: 'RATE_LIMIT_EXCEEDED',
    message: 'Too many translation requests, please try again later',
  },
});
