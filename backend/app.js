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
import { ErrorCodes } from './utils/errorCodes.js';
import requestLogger from './middlewares/requestLogger.js';
import { correlationIdMiddleware } from './middlewares/correlationId.js';
import { metricsMiddleware, metricsAuth, metricsHandler } from './middlewares/metrics.js';
import {
  globalLimiter,
  signinLimiter,
  authLimiter,
  passwordResetLimiter,
  emailConfirmLimiter,
  uploadLimiter,
  searchLimiter,
  probeLimiter,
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
import e2eeMessageRoutes from './routes/e2eeMessage.routes.js';
import conversationRoutes from './routes/conversation.routes.js';
import notificationRoutes from './routes/notification.routes.js';
import internalPythonRoutes from './routes/internalPython.routes.js';
import adminRoutes from './routes/admin.routes.js';
import mediaRoutes from './routes/media.routes.js';
import analyticsRoutes from './routes/analytics.routes.js';
import adRoutes from './routes/ad.routes.js';
import moderationRoutes from './routes/moderation.routes.js';
import metricsRoutes from './routes/metrics.routes.js';
import webhookRoutes from './routes/webhook.routes.js';
import flagsRouter from './routes/flagsRouter.js';
import pushRoutes from './routes/push.routes.js';
import oauthRoutes from './routes/oauth.routes.js';
import topicRoutes from './routes/topic.routes.js';
import e2eeRoutes from './routes/e2ee.routes.js';
import {
  getHealth,
  getDeepHealth,
  getLiveness,
  getReadiness,
} from './controllers/health.controllers.js';
import { getMe } from './controllers/auth.controllers.js';
import { isAuth } from './middlewares/isAuth.js';
import { checkTokenRevocation } from './middlewares/checkTokenRevocation.js';
import { verifyCsrf } from './middlewares/csrf.js';
import { languageDetector } from './middlewares/languageDetector.js';
import { ipReputationMiddleware } from './services/ipReputation.service.js';
import { configurePassport } from './config/passport.config.js';
import { requireDatabase } from './middlewares/requireDatabase.js';

dotenv.config();
configurePassport();

const app = express();
app.set('etag', 'strong');
const cspReportParser = express.json({
  type: ['application/csp-report', 'application/reports+json', 'application/json'],
});

const corsOriginEnv = (process.env.CORS_ORIGIN || '').trim();
const corsAllowedOrigins = corsOriginEnv
  ? corsOriginEnv
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  : ['http://localhost:5173'];
const backendUrlFromEnv = (process.env.BACKEND_URL || '').trim();

// ─── 0. Prometheus metrics ────────────────────────────────────────────
app.use(correlationIdMiddleware);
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
        scriptSrcAttr: ["'none'"],
        styleSrc: ["'self'", (req, res) => `'nonce-${res.locals.cspNonce}'`],
        styleSrcAttr: ["'none'"],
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
        reportUri: ['/api/csp-report'],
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

app.get('/api/health', getHealth);
app.get('/health/deep', getDeepHealth);

// Probe per orchestratori/reverse proxy: registrate prima di bot protection,
// del rate limiting di dominio e requireDatabase per non dipendere da
// middleware applicativi. `probeLimiter` è un rate limit dedicato (CodeQL
// js/missing-rate-limiting): protegge l'accesso al DB di /readyz senza
// sottoporre le probe a bot protection/auth. In caso di 429 l'handler non
// viene invocato e /readyz non tocca il database.
app.get('/healthz', probeLimiter, getLiveness);
app.get('/readyz', probeLimiter, getReadiness);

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
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (corsAllowedOrigins.includes(origin)) return callback(null, true);
      if (
        process.env.NODE_ENV !== 'production' &&
        (/^https?:\/\/localhost:\d+$/i.test(origin) ||
          /^https?:\/\/127\.0\.0\.1:\d+$/i.test(origin) ||
          /^https?:\/\/0\.0\.0\.0:\d+$/i.test(origin) ||
          /^https?:\/\/10\.\d{1,3}\.\d{1,3}\.\d{1,3}:\d+$/i.test(origin) ||
          /^https?:\/\/192\.168\.\d{1,3}\.\d{1,3}:\d+$/i.test(origin) ||
          /^https?:\/\/172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}:\d+$/i.test(origin))
      ) {
        return callback(null, true);
      }
      if (
        process.env.NODE_ENV !== 'production' &&
        /^https?:\/\/([a-z0-9-]+\.)*onrender\.com$/i.test(origin)
      ) {
        return callback(null, true);
      }
      return callback(null, false);
    },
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
app.get('/api/users/me', isAuth, checkTokenRevocation, getMe);

app.post('/api/csp-report', cspReportParser, (req, res) => {
  const report = req.body?.['csp-report'] || req.body?.[0]?.body || req.body;

  logger.warn('CSP violation report received', {
    blockedUri: report?.['blocked-uri'] || report?.blockedURL || null,
    documentUri: report?.['document-uri'] || report?.documentURL || null,
    effectiveDirective: report?.['effective-directive'] || report?.effectiveDirective || null,
    originalPolicy: report?.['original-policy'] || report?.originalPolicy || null,
    sourceFile: report?.['source-file'] || report?.sourceFile || null,
    violatedDirective: report?.['violated-directive'] || report?.violatedDirective || null,
  });

  return res.status(204).end();
});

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

const templateRoot = path.join(__dirname, 'templates');

async function sendTemplate(res, relativePath, replacements = {}, statusCode = 200) {
  const abs = path.join(templateRoot, relativePath);
  let html = await fs.promises.readFile(abs, 'utf8');
  const merged = { csp_nonce: res.locals.cspNonce, ...replacements };
  for (const [k, v] of Object.entries(merged)) {
    html = html.replaceAll(`{{ ${k} }}`, String(v ?? ''));
  }
  return res.status(statusCode).type('html').send(html);
}

app.get('/forgot-password', async (req, res, next) => {
  try {
    const frontendBase = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
    return await sendTemplate(res, 'reset_password_request.html', {
      title: 'Password dimenticata',
      subtitle: 'Inserisci la tua email e ti invieremo un link di reset.',
      button_label: 'Invia link di reset',
      login_url: `${frontendBase}/login`,
    });
  } catch (err) {
    next(err);
  }
});

app.get('/reset-password', async (req, res, next) => {
  try {
    const token = String(req.query?.token || '').trim();
    const frontendBase = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
    if (!token) {
      return res.status(404).type('html').send('Not Found');
    }
    const { validatePasswordResetToken } = await import('./services/auth/password.service.js');
    const out = await validatePasswordResetToken(token);
    if (out.status === 'ok') {
      return await sendTemplate(res, 'reset_password_form.html', {
        token,
        title: 'Reimposta password',
        login_url: `${frontendBase}/login`,
      });
    }
    if (out.status === 'expired') {
      return await sendTemplate(res, 'reset_password_request.html', {
        title: 'Link scaduto',
        subtitle: 'Questo link non è più valido. Richiedine uno nuovo.',
        button_label: 'Richiedi nuovo link',
        login_url: `${frontendBase}/login`,
      });
    }
    if (out.status === 'used') {
      const message = encodeURIComponent('Password già aggiornata.');
      return res.redirect(302, `${frontendBase}/login?message=${message}`);
    }
    return res
      .status(404)
      .type('html')
      .send(
        `<html><head><title>404</title></head><body><h1>Link non valido</h1><p>Il link non esiste o non è valido.</p><a href="/forgot-password">Richiedi un nuovo link</a></body></html>`,
      );
  } catch (err) {
    next(err);
  }
});

app.get('/reset-password-success', async (req, res, next) => {
  try {
    const frontendBase = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
    return await sendTemplate(res, 'reset_password_success.html', {
      title: 'Password aggiornata con successo',
      login_url: `${frontendBase}/login`,
    });
  } catch (err) {
    next(err);
  }
});

app.get('/2fa/verify', async (req, res, next) => {
  try {
    const frontendBase = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
    const masked = String(req.query?.email || '').trim() || 'la tua email';
    return await sendTemplate(res, 'otp_verify.html', {
      masked_email: masked,
      login_url: `${frontendBase}/login`,
    });
  } catch (err) {
    next(err);
  }
});

app.get('/settings/2fa', async (req, res, next) => {
  try {
    return await sendTemplate(res, 'settings_2fa.html', {});
  } catch (err) {
    next(err);
  }
});

// ─── 5. Rate Limiting ─────────────────────────────────────────────────
if (process.env.DISABLE_RATE_LIMIT !== 'true') {
  app.use(globalLimiter);
  app.use('/api/v1/auth/signin', signinLimiter);
  app.use('/api/v1/auth', authLimiter);
  app.use('/api/v1/auth/forgot-password', emailConfirmLimiter);
  app.use('/api/v1/auth/resend-reset', emailConfirmLimiter);
  app.use('/api/v1/auth/request-reset', passwordResetLimiter);
  app.use('/api/v1/search', searchLimiter);
  app.use('/api/v1/posts', uploadLimiter);
}

// IP Reputation AI middleware (global)
app.use(ipReputationMiddleware);
app.use(requireDatabase);

// ─── 6. Routes ────────────────────────────────────────────────────────
app.use('/webhooks', webhookRoutes);
app.use('/api/v1', verifyCsrf);
app.use('/api/flags', flagsRouter);
app.use('/api', (req, res, next) => {
  if (!req.path.startsWith('/v1')) return res.redirect(308, `/api/v1${req.path}`);
  next();
});
app.use('/internal/python', internalPythonRoutes);
app.use('/metrics', metricsRoutes);
app.use('/api/v1/auth', noCacheMiddleware);
app.use('/api/v1/auth', oauthRoutes);
app.use('/api/v1/auth', authRoutes);
app.get('/api/v1/posts', shortCacheMiddleware, (req, res, next) => next());
app.use('/api/v1', e2eeRoutes);
app.use('/api/v1/user', userRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/push', pushRoutes);
app.use('/api/v1/posts', postRoutes);
app.use('/api/v1/comments', commentRoutes);
app.use('/api/v1/threads', threadRoutes);
app.use('/api/v1/search', searchRoutes);
app.use('/api/v1/health', healthRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/admin/analytics', analyticsRoutes);
app.use('/api/v1/ads', adRoutes);
app.use('/api/v1', e2eeMessageRoutes);
app.use('/api/v1/messages', messageRoutes);
app.use('/api/v1/conversations', conversationRoutes);
app.use('/api/v1/notifications', notificationRoutes);
app.use('/api/v1/media', mediaRoutes);
app.use('/api/v1/moderation', moderationRoutes);
app.use('/api/v1/topics', topicRoutes);

app.use(sentryErrorHandler());

// ─── 7. Global Error Handler ──────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
export const globalErrorHandler = (err, req, res, next) => {
  // Normalizza gli errori Mongoose a 400 Bad Request (shape coerente con AppError)
  if (err?.name === 'CastError') {
    err.statusCode = 400;
    err.status = 'fail';
    err.code = ErrorCodes.VALIDATION_ERROR;
    err.message = 'Identificativo non valido';
    err.isOperational = true;
  } else if (err?.name === 'ValidationError') {
    err.statusCode = 400;
    err.status = 'fail';
    err.code = ErrorCodes.VALIDATION_ERROR;
    err.isOperational = true;
  }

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
};

app.use(globalErrorHandler);

export { app };
export default app;
