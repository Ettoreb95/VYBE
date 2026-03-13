import { initSentry, sentryErrorHandler } from './config/sentry.js';
initSentry();
import { Server } from 'socket.io';
import http from 'http';
import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import jwt from 'jsonwebtoken';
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
import User from './models/user.model.js';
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
import moderationRoutes from './routes/moderation.routes.js';
import privacyRoutes from './routes/privacy.routes.js';

import { getHealth, getDeepHealth } from './controllers/health.controllers.js';
import { getMe } from './controllers/auth.controllers.js';
import { isAuth } from './middlewares/isAuth.js';
import { verifyCsrf } from './middlewares/csrf.js';
import { languageDetector } from './middlewares/languageDetector.js';
import Conversation from './models/conversation.model.js';
import { decryptConversationKey, decryptMessage as decMsg } from './utils/crypto.js';

dotenv.config();

const app = express();
const server = http.createServer(app);

app.set('etag', 'strong');

// health endpoints registered after security middlewares to ensure headers apply

// Parse CORS_ORIGIN from environment variable
const corsOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim())
  : ['http://localhost:5173', 'http://localhost:3000'];

const io = new Server(server, {
  cors: {
    origin: corsOrigins,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

// Rende io disponibile nei controllers
app.set('io', io);
// Middleware Security Stack

// 0. Logging Middleware (for debugging)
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
// Genera un nonce per CSP per richiesta
app.use((req, res, next) => {
  res.locals.cspNonce = crypto.randomBytes(16).toString('base64');
  next();
});
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        // Helmet imposta header statico; aggiungiamo un override dinamico più sotto per includere il nonce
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
// Override CSP per includere il nonce dinamico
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

// 2. CORS: Allow requests from frontend
app.use(
  cors({
    origin: corsOrigins,
    credentials: true,
  }),
);

// 3. Cookie Parser: Parse cookies from requests
app.use(cookieParser());

app.use(languageDetector);

// 3.5 Bot & IP Protection
app.use(botProtection);
app.use(ipReputation);

// 4. Body Parser: JSON with size limit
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
// Apply sign-in limiter strictly; relax/disable signup limiter in tests to avoid flakiness
app.use('/api/v1/auth/signin', signInLimiter);
app.use('/api/v1/auth/signup', signUpLimiter);
// Specific limiters before the general API limiter
app.use('/api/v1/search', searchLimiter);
app.use('/api/v1/posts', uploadLimiter);
app.use('/api/v1', apiLimiter);

// 6. Routes
// CSRF protection for mutating methods under /api/v1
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
app.use('/api/v1/messages', messageRoutes);
app.use('/api/v1/notifications', notificationRoutes);
app.use('/api/v1/media', mediaRoutes);
app.use('/api/v1/moderation', moderationRoutes);
app.use('/api/v1/user', privacyRoutes);

// Sentry error handler (deve stare prima del global error handler)
app.use(sentryErrorHandler());

// 7. Global Error Handler
app.use((err, req, res, next) => {
  // Default values
  err.statusCode = err.statusCode || 500;
  err.status = err.status || 'error';

  if (process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test') {
    // In development mostra tutto lo stack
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
    // In production
    if (err.isOperational) {
      // Errori operazionali fidati: invia messaggio al client
      res.status(err.statusCode).json({
        success: false,
        code: err.code || 'ERROR',
        message: err.message,
        field: err.field || undefined,
      });
    } else {
      // Errori di programmazione o sconosciuti: non mostrare dettagli
      logger.error('ERROR 💥', { error: err });

      // 1) Logga l'errore (potresti usare winston o altro)

      // 2) Invia messaggio generico
      res.status(500).json({
        success: false,
        code: 'INTERNAL_ERROR',
        message: 'Internal Server Error',
      });
    }
  }
  next();
});

// Mappa per supportare multi-device: Map<userId, Set<socketId>>
const userSocketMap = new Map();

/**
 * Restituisce tutti i socketId associati a un utente.
 * @param {string} userId
 * @returns {string[]} Array di socketId
 */
export const getSocketIds = (userId) => {
  const sockets = userSocketMap.get(userId);
  return sockets ? Array.from(sockets) : [];
};

export const getOnlineFollowers = async (userId) => {
  const me = await User.findById(userId).select('following');
  if (!me || !me.following || me.following.length === 0) return [];

  const visibleFollowing = await User.find({
    _id: { $in: me.following },
    $or: [{ 'privacySettings.accountVisibility': { $ne: 'Private' } }, { followers: userId }],
  }).select('_id');

  const onlineIds = [];
  for (const u of visibleFollowing) {
    const id = u._id.toString();
    if (userSocketMap.has(id)) onlineIds.push(id);
  }
  return onlineIds;
};

/**
 * Helper per estrarre i cookie dall'header della richiesta socket
 * @param {string} cookieHeader
 * @returns {Object} Oggetto con i cookie parsati
 */
const parseCookies = (cookieHeader) => {
  const list = {};
  if (!cookieHeader) return list;

  cookieHeader.split(';').forEach((cookie) => {
    const [rawName, ...rest] = cookie.split('=');
    const name = rawName?.trim();
    if (!name) return;
    const value = rest.join('=').trim();
    if (!value) return;
    try {
      list[name] = decodeURIComponent(value);
    } catch (_e) {
      list[name] = value;
    }
  });

  return list;
};

// Middleware di autenticazione per Socket.io
io.use((socket, next) => {
  try {
    // Strategia:
    // 1. Cerca il token nei cookie dell'handshake (più sicuro, httpOnly)
    // 2. Fallback: cerca in auth object o query params (per compatibilità)

    const cookies = parseCookies(socket.handshake.headers.cookie);
    let token = cookies.token;

    if (!token) {
      token = socket.handshake.auth?.token || socket.handshake.query?.token;
    }

    if (!token) {
      return next(new Error('Authentication error: Token missing'));
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (!decoded || !decoded.userId) {
      return next(new Error('Authentication error: Invalid token'));
    }

    // Allega userId al socket per uso successivo
    socket.userId = decoded.userId;
    next();
  } catch (error) {
    logger.error('Socket Auth Error:', error.message);
    next(new Error('Authentication error: Invalid or expired token'));
  }
});

io.on('connection', (socket) => {
  const userId = socket.userId;
  logger.info(`User connected: ${userId} (Socket ID: ${socket.id})`);

  // Aggiungi il socket al set dell'utente
  if (!userSocketMap.has(userId)) {
    userSocketMap.set(userId, new Set());
  }
  userSocketMap.get(userId).add(socket.id);

  // Unisce l'utente a una stanza personale per emissioni mirate
  socket.join(userId);

  (async () => {
    try {
      const onlineIds = await getOnlineFollowers(userId);
      socket.emit('getOnlineUsers', onlineIds);
    } catch (e) {
      logger.error('getOnlineUsers emit error', { error: e });
    }
  })();

  // Relay eventi DM
  socket.on('sendMessage', async (payload) => {
    try {
      const to = payload?.to;
      if (!to) return;
      let outPayload = { ...payload, from: userId };
      // Se il payload contiene un messaggio cifrato, decifralo prima di inoltrare
      const convId = payload?.conversationId || payload?.message?.conversationId;
      const enc = payload?.message?.content;
      if (convId && enc?.ciphertext) {
        try {
          const conv = await Conversation.findById(convId).select('encryptedKey keyVersion');
          if (conv?.encryptedKey?.ciphertext) {
            const ck = decryptConversationKey(conv.encryptedKey, conv.keyVersion);
            const text = decMsg(enc.ciphertext, enc.iv, enc.authTag, ck);
            outPayload = {
              ...outPayload,
              conversationId: convId,
              message: {
                ...(payload.message || {}),
                text,
              },
            };
          }
        } catch (_) {}
      }
      const targets = getSocketIds(to);
      if (targets.length > 0) {
        for (const sid of targets) {
          io.to(sid).emit('sendMessage', outPayload);
        }
      }
    } catch (_) {}
  });

  socket.on('messageRead', (payload) => {
    try {
      const to = payload?.to;
      if (!to) return;
      const targets = getSocketIds(to);
      if (targets.length > 0) {
        for (const sid of targets) {
          io.to(sid).emit('messageRead', {
            ...payload,
            from: userId,
          });
        }
      }
    } catch (_) {}
  });

  socket.on('notificationRead', (payload = {}) => {
    try {
      const myTargets = getSocketIds(userId);
      for (const sid of myTargets) {
        io.to(sid).emit('notificationRead', {
          ...payload,
          userId,
        });
      }
    } catch (_) {}
  });

  socket.on('typing', (payload) => {
    try {
      const to = payload?.to;
      if (!to) return;
      const targets = getSocketIds(to);
      for (const sid of targets) {
        io.to(sid).emit('typing', { ...payload, from: userId });
      }
    } catch (_) {}
  });

  socket.on('stopTyping', (payload) => {
    try {
      const to = payload?.to;
      if (!to) return;
      const targets = getSocketIds(to);
      for (const sid of targets) {
        io.to(sid).emit('stopTyping', { ...payload, from: userId });
      }
    } catch (_) {}
  });

  socket.on('disconnect', () => {
    logger.info(`User disconnected: ${userId} (Socket ID: ${socket.id})`);

    // Rimuovi il socket specifico dal set
    const userSockets = userSocketMap.get(userId);
    if (userSockets) {
      userSockets.delete(socket.id);

      // Se l'utente non ha più socket attivi, rimuovilo dalla mappa e notifica
      if (userSockets.size === 0) {
        userSocketMap.delete(userId);
      }
    }
  });
});

export { app, io, server };
