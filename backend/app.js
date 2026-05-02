import { initSentry, sentryErrorHandler } from './config/sentry.js';
import { trace, context, SpanStatusCode } from '@opentelemetry/api';
initSentry();
import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import dotenv from 'dotenv';
import helmet from 'helmet';
import mongoSanitize from 'express-mongo-sanitize';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import fs from 'fs';
import YAML from 'js-yaml';
import swaggerUi from 'swagger-ui-express';

// Path assoluto — funziona sia da `node .` che da `jest` (CWD diversa)
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Cerca swagger.yaml nella root del backend (dove si trova fisicamente)
const swaggerPath = path.resolve(__dirname, 'swagger.yaml');
const swaggerDocument = YAML.load(fs.readFileSync(swaggerPath, 'utf8'));

import logger from './utils/logger.js';
import requestLogger from './middlewares/requestLogger.js';
import { metricsMiddleware, metricsAuth, metricsHandler } from './middlewares/metrics.js';
import {
  globalLimiter,
  signinLimiter,
  authLimiter,
  passwordResetLimiter,
  uploadLimiter,
  searchLimiter,
} from './middlewares/rateLimiter.js';
import swaggerBasicAuth from './middlewares/swaggerBasicAuth.js';
import { botProtection } from './middlewares/botProtection.js';
import { ipReputation } from './middlewares/ipReputation.js';
import { noCacheMiddleware, shortCacheMiddleware } from './middlewares/cacheHeaders.js';
import authRoutes from './routes/auth.routes.js';
import userRoutes from './routes/user.routes.js';
import postRoutes from './routes/post.routes.js';
import commentRoutes from './routes/comment.routes.js';
import healthRoutes from './routes/health.routes.js';
import threadRoutes from './routes/thread.routes.js';
import searchRoutes from './routes/search.routes.js';
import messageRoutes from './routes/message.routes.js';
import notificationRoutes from './routes/notification.routes.js';
import internalPythonRoutes from './routes/internalPython.routes.js';
import adminRoutes from './routes/admin.routes.js';
import mediaRoutes from './routes/media.routes.js';
import analyticsRoutes from './routes/analytics.routes.js';
import adRoutes from './routes/ad.routes.js';
import moderationRoutes from './routes/moderation.routes.js';
import metricsRoutes from './routes/metrics.routes.js';
import flagsRouter from './routes/flagsRouter.js';
import { getHealth, getDeepHealth } from './controllers/health.controllers.js';
import { getMe } from './controllers/auth.controllers.js';
import { isAuth } from './middlewares/isAuth.js';
import { verifyCsrf } from './middlewares/csrf.js';
import { languageDetector } from './middlewares/languageDetector.js';
import { ipReputationMiddleware } from './services/ipReputation.service.js';

dotenv.config();

const app = express();
app.set('etag', 'strong');

const frontendOrigin = (process.env.CORS_ORIGIN || '').trim() || 'http://localhost:5173';
const backendUrlFromEnv = (process.env.BACKEND_URL || '').trim();

// ─── 0. Prometheus metrics ────────────────────────────────────────────
app.use(metricsMiddleware);
app.get('/metrics', metricsAuth, metricsHandler);
app.use(requestLogger);

// ─── 1. Helmet ────────────────────────────────────────────────────────
app.use((req, res, next) => {
  res.locals.cspNonce = crypto.randomBytes(16).toString('base64');
  next();
});
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", (req, res) => `'nonce-${res.locals.cspNonce}'`],
        styleSrc: ["'self'", (req, res) => `'nonce-${res.locals.cspNonce}'`],
        imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
        connectSrc: [
          "'self'",
          (req) => {
            const base = backendUrlFromEnv || `${req.protocol}://${req.get('host')}`;
            return base.replace(/\/+$/, '');
          },
          (req) => {
            const base = backendUrlFromEnv || `${req.protocol}://${req.get('host')}`;
            const noSlash = base.replace(/\/+$/, '');
            return noSlash.replace(/^http:/, 'ws:').replace(/^https:/, 'wss:');
          },
        ],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        mediaSrc: ["'self'"],
        frameSrc: ["'none'"],
        upgradeInsecureRequests: [],
      },
    },
    frameguard: { action: 'sameorigin' },
    crossOriginEmbedderPolicy: false,
    hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  }),
);

app.use((req, res, next) => {
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.removeHeader('X-Powered-By');
  next();
});

app.get('/health', getHealth);
app.get('/api/health', getHealth);
app.get('/health/deep', getDeepHealth);

// ─── 1.5. Mongo Sanitize ──────────────────────────────────────────────
if (process.env.NODE_ENV !== 'test') {
  app.use((req, _res, next) => {
    try {
      mongoSanitize.sanitize(req.body, { allowDots: true, replaceWith: '_' });
      mongoSanitize.sanitize(req.params, { allowDots: true, replaceWith: '_' });
    } catch (_e) {
      // noop
    }
    next();
  });
}

// ─── 1.6 Swagger UI ───────────────────────────────────────────────────
if (process.env.NODE_ENV === 'production') {
  const su = process.env.SWAGGER_USER;
  const sp = process.env.SWAGGER_PASS;
  if (su && sp) {
    app.use(
      '/api-docs',
      swaggerBasicAuth(su, sp),
      swaggerUi.serve,
      swaggerUi.setup(swaggerDocument),
    );
  } else {
    logger.warn('Swagger auth variables missing; /api-docs disabled in production');
  }
} else {
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));
}

// ─── 2. CORS ──────────────────────────────────────────────────────────
app.use(
  cors({
    origin: frontendOrigin,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
  }),
);

// ─── 3. Cookie Parser ─────────────────────────────────────────────────
app.use(cookieParser());
app.use(languageDetector);

// ─── 3.5 Bot & IP Protection ──────────────────────────────────────────
app.use(botProtection);
app.use(ipReputation);

// ─── 4. Body Parser ───────────────────────────────────────────────────
app.use(express.json({ limit: '1mb' }));

// Protected user info (must pass bot & IP protections)
// DEDUP: unica registrazione /api/users/me [sprint-2]
app.get('/api/users/me', isAuth, getMe);

app.use(
  '/public',
  (req, res, next) => {
    res.setHeader('Cache-Control', 'public, max-age=86400');
    next();
  },
  express.static(path.join(__dirname, 'public')),
);

app.get('/.well-known/security.txt', (req, res) => {
  const expiration = new Date();
  expiration.setFullYear(expiration.getFullYear() + 1);
  res
    .type('text/plain')
    .send(
      `Contact: mailto:security@vybe.app\nExpires: ${expiration.toISOString()}\nPreferred-Languages: it, en`,
    );
});

// ─── 5. Rate Limiting ─────────────────────────────────────────────────
if (process.env.DISABLE_RATE_LIMIT !== 'true') {
  app.use(globalLimiter);
  app.use('/api/v1/auth/signin', signinLimiter);
  app.use('/api/v1/auth', authLimiter);
  app.use('/api/v1/auth/forgot-password', passwordResetLimiter);
  app.use('/api/v1/auth/request-reset', passwordResetLimiter);
  app.use('/api/v1/search', searchLimiter);
  app.use('/api/v1/posts', uploadLimiter);
}

// IP Reputation AI middleware (global)
app.use(ipReputationMiddleware);

// ─── 6. Routes ────────────────────────────────────────────────────────
app.use('/api/v1', verifyCsrf);
app.use('/api/flags', flagsRouter);
app.use('/api', (req, res, next) => {
  if (!req.path.startsWith('/v1')) return res.redirect(308, `/api/v1${req.path}`);
  next();
});
app.use('/internal/python', internalPythonRoutes);
app.use('/metrics', metricsRoutes);
app.use('/api/v1/auth', noCacheMiddleware);
app.use('/api/v1/auth', authRoutes);
app.get('/api/v1/posts', shortCacheMiddleware, (req, res, next) => next());
app.use('/api/v1/user', userRoutes);
app.use('/api/v1/posts', postRoutes);
app.use('/api/v1/comments', commentRoutes);
app.use('/api/v1/threads', threadRoutes);
app.use('/api/v1/search', searchRoutes);
app.use('/api/v1/health', healthRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/admin/analytics', analyticsRoutes);
app.use('/api/v1/ads', adRoutes);
app.use('/api/v1/messages', messageRoutes);
app.use('/api/v1/notifications', notificationRoutes);
app.use('/api/v1/media', mediaRoutes);
app.use('/api/v1/moderation', moderationRoutes);

app.use(sentryErrorHandler());

// ─── 7. Global Error Handler ──────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  err.statusCode = err.statusCode || 500;
  err.status = err.status || 'error';

  try {
    const span = trace.getSpan(context.active());
    if (span) {
      span.recordException(err);
      span.setStatus({ code: SpanStatusCode.ERROR, message: String(err?.message ?? err) });
      span.setAttribute('http.route', req.route?.path || req.originalUrl || '');
      span.setAttribute('http.method', req.method);
      span.setAttribute('http.status_code', err.statusCode);
      if (req.userId) span.setAttribute('user.id', String(req.userId));
    }
  } catch {}

  if (process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test') {
    let traceId;
    let spanId;
    try {
      const sc = trace.getSpan(context.active())?.spanContext?.();
      if (sc) {
        traceId = sc.traceId;
        spanId = sc.spanId;
      }
    } catch {}
    logger.error('ERROR', { error: err, stack: err.stack, traceId, spanId });
    return res.status(err.statusCode).json({
      success: false,
      status: err.status,
      error: err,
      message: err.message,
      field: err.field || undefined,
      stack: err.stack,
      code: err.code || 'INTERNAL_ERROR',
    });
  }

  if (err.isOperational) {
    return res.status(err.statusCode).json({
      success: false,
      code: err.code || 'ERROR',
      message: err.message,
      field: err.field || undefined,
    });
  }

  let traceId;
  let spanId;
  try {
    const sc = trace.getSpan(context.active())?.spanContext?.();
    if (sc) {
      traceId = sc.traceId;
      spanId = sc.spanId;
    }
  } catch {}
  logger.error('ERROR', { error: err, traceId, spanId });
  return res
    .status(500)
    .json({ success: false, code: 'INTERNAL_ERROR', message: 'Internal Server Error' });
});

export { app };
export default app;
