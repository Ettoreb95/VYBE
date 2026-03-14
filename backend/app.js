import { initSentry, sentryErrorHandler } from './config/sentry.js';
initSentry();
import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import dotenv from 'dotenv';
import helmet from 'helmet';
import mongoSanitize from 'express-mongo-sanitize';
import path from 'path';
import { createRequire } from 'module';
import crypto from 'crypto';
const require = createRequire(import.meta.url);
const swaggerUi = require('swagger-ui-express');
const YAML = require('yamljs');
const swaggerDocument = YAML.load('./swagger.yaml');
import logger from './utils/logger.js';
import {
  signInLimiter,
  signUpLimiter,
  apiLimiter,
  uploadLimiter,
  searchLimiter,
} from './config/rateLimiter.js';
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
import privacyRoutes from './routes/privacy.routes.js';
import { getHealth, getDeepHealth } from './controllers/health.controllers.js';
import { getMe } from './controllers/auth.controllers.js';
import { isAuth } from './middlewares/isAuth.js';
import { verifyCsrf } from './middlewares/csrf.js';
import { languageDetector } from './middlewares/languageDetector.js';
dotenv.config();

const app = express();
app.set('etag', 'strong');

// Parse CORS_ORIGIN from environment variable
const corsOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim())
  : ['http://localhost:5173', 'http://localhost:3000'];

// 0. Logging Middleware
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    logger.info(
      `[${req.method}] ${req.url} ${res.statusCode} - Origin: ${req.headers.origin} (${duration}ms)`,
    );
  });
  next();
});

// 1. Helmet: Secure HTTP headers
app.use((req, res, next) => {
  res.locals.cspNonce = crypto.randomBytes(16).toString('base64');
  next();
});
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
        connectSrc: ["'self'", process.env.FRONTEND_URL || 'http://localhost:5173'],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        mediaSrc: ["'self'"],
        frameSrc: ["'none'"],
        upgradeInsecureRequests: [],
      },
    },
    frameguard: { action: 'sameorigin' },
    crossOriginEmbedderPolicy: false,
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true,
    },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  }),
);
// Override CSP to include dynamic nonce
app.use((req, res, next) => {
  const nonce = res.locals.cspNonce;
  const connect = process.env.FRONTEND_URL || 'http://localhost:5173';
  const csp =
    "default-src 'self'; " +
    `script-src 'self' 'nonce-${nonce}'; ` +
    "style-src 'self' 'unsafe-inline'; " +
    "img-src 'self' data: blob: https:; " +
    `connect-src 'self' ${connect}; ` +
    "font-src 'self'; " +
    "object-src 'none'; " +
    "media-src 'self'; " +
    "frame-src 'none'; " +
    'upgrade-insecure-requests';
  res.setHeader('Content-Security-Policy', csp);
  next();
});
app.use((req, res, next) => {
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.removeHeader('X-Powered-By');
  next();
});

app.get('/health', getHealth);
app.get('/api/health', getHealth);
app.get('/api/users/me', isAuth, getMe);
app.get('/health/deep', getDeepHealth);

// 1.5. Mongo Sanitize: Prevent NoSQL injection
app.use(mongoSanitize());

// 1.6 Swagger UI
if (process.env.NODE_ENV === 'production') {
  const su = process.env.SWAGGER_USER;
  const sp = process.env.SWAGGER_PASS;
  if (su && sp) {
    app.use('/api-docs', swaggerBasicAuth(su, sp), swaggerUi.serve, swaggerUi.setup(swaggerDocument));
  } else {
    logger.warn('Swagger auth variables missing; /api-docs disabled in production');
  }
} else {
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));
}

// 2. CORS
app.use(
  cors({
    origin: corsOrigins,
    credentials: true,
  }),
);

// 3. Cookie Parser
app.use(cookieParser());

app.use(languageDetector);

// 3.5 Bot & IP Protection
app.use(botProtection);
app.use(ipReputation);

// 4. Body Parser
app.use(express.json({ limit: '1mb' }));

app.use(
  '/uploads',
  (req, res, next) => {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Vary', 'Accept-Encoding');
    next();
  },
  express.static(path.join(process.cwd(), 'uploads')),
);

app.use(
  '/public',
  (req, res, next) => {
    res.setHeader('Cache-Control', 'public, max-age=86400');
    next();
  },
  express.static(path.join(process.cwd(), 'public')),
);

app.get('/.well-known/security.txt', (req, res) => {
  const expiration = new Date();
  expiration.setFullYear(expiration.getFullYear() + 1);
  res
    .type('text/plain')
    .send(
      `Contact: mailto:security@vybe.app\n` +
        `Expires: ${expiration.toISOString()}\n` +
        `Preferred-Languages: it, en`,
    );
});

// 5. Rate Limiting
app.use('/api/v1/auth/signin', signInLimiter);
app.use('/api/v1/auth/signup', signUpLimiter);
app.use('/api/v1/search', searchLimiter);
app.use('/api/v1/posts', uploadLimiter);
app.use('/api/v1', apiLimiter);

// 6. Routes
app.use('/api/v1', verifyCsrf);
app.use('/api', (req, res, next) => {
  if (!req.path.startsWith('/v1')) {
    return res.redirect(308, `/api/v1${req.path}`);
  }
  next();
});

app.use('/internal/python', internalPythonRoutes);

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
app.use('/api/v1/user', privacyRoutes);

// Sentry error handler (must be before global error handler)
app.use(sentryErrorHandler());

// 7. Global Error Handler
app.use((err, req, res, next) => {
  err.statusCode = err.statusCode || 500;
  err.status = err.status || 'error';

  if (process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test') {
    logger.error('ERROR 💥', { error: err, stack: err.stack });
    res.status(err.statusCode).json({
      success: false,
      status: err.status,
      error: err,
      message: err.message,
      field: err.field || undefined,
      stack: err.stack,
      code: err.code || 'INTERNAL_ERROR',
    });
  } else {
    if (err.isOperational) {
      res.status(err.statusCode).json({
        success: false,
        code: err.code || 'ERROR',
        message: err.message,
        field: err.field || undefined,
      });
    } else {
      logger.error('ERROR 💥', { error: err });
      res.status(500).json({
        success: false,
        code: 'INTERNAL_ERROR',
        message: 'Internal Server Error',
      });
    }
  }
  next();
});

export { app };
