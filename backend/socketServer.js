import http from 'http';
import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import logger from './utils/logger.js';
import { app } from './app.js';
import { createAdapter } from '@socket.io/redis-adapter';
import client from './config/redis.js';
dotenv.config();

// Create HTTP server from Express app
const server = http.createServer(app);

// Compute CORS origins for Socket.IO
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

// Expose io to controllers
app.set('io', io);

// Setup Redis adapter (disabled during tests)
if (process.env.NODE_ENV !== 'test') {
  try {
    const pubClient = client.duplicate();
    const subClient = client.duplicate();
    await pubClient.connect();
    await subClient.connect();
    io.adapter(createAdapter(pubClient, subClient));
    logger.info('[Socket.IO] Redis adapter enabled');
  } catch (err) {
    logger.warn(`[Socket.IO] Redis adapter unavailable: ${err.message}`);
  }
}

// Helper to parse cookies from header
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

// Socket authentication middleware (JWT from cookie or handshake.auth only)
io.use((socket, next) => {
  try {
    const cookies = parseCookies(socket.handshake.headers.cookie);
    let token = cookies.token;
    if (!token) token = socket.handshake.auth?.token;
    if (!token) {
      return next(new Error('Authentication error: Token missing'));
    }
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded || !decoded.userId) {
      return next(new Error('Authentication error: Invalid token'));
    }
    socket.userId = decoded.userId;
    next();
  } catch (error) {
    logger.error('Socket Auth Error:', error.message);
    next(new Error('Authentication error: Invalid or expired token'));
  }
});

export { server, io };
