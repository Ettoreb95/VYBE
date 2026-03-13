import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import redisClient from '../config/redis.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const packageJsonPath = path.join(__dirname, '..', 'package.json');
const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));

export const getHealth = (req, res) => {
  const state = mongoose.connection.readyState;
  const db = state === 1 ? 'connected' : 'disconnected';
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || packageJson.version || '1.0.0',
    env: process.env.NODE_ENV,
    db,
    uptime: process.uptime(),
  });
};

export const getDbHealth = (req, res) => {
  const state = mongoose.connection.readyState;
  if (state === 1) {
    return res.status(200).json({
      status: 'ok',
      message: 'Database connected',
      readyState: state,
    });
  } else {
    return res.status(503).json({
      status: 'error',
      message: 'Database not ready',
      readyState: state,
    });
  }
};

const withTimeout = async (promise, ms = 3000) => {
  let timeoutId;
  const timeoutPromise = new Promise((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error('timeout')), ms);
  });
  try {
    const result = await Promise.race([promise, timeoutPromise]);
    clearTimeout(timeoutId);
    return result;
  } catch (_) {
    clearTimeout(timeoutId);
    throw _;
  }
};

export const getDeepHealth = async (req, res) => {
  // In ambiente di test evitiamo dipendenze esterne per prevenire timeout/flakiness
  if (process.env.NODE_ENV === 'test') {
    const dbOkTest = mongoose.connection?.readyState === 1;
    return res.status(200).json({
      status: dbOkTest ? 'ok' : 'degraded',
      checks: { db: dbOkTest, redis: true },
      redis_cache_hits: null,
      redis_cache_misses: null,
    });
  }
  let dbOk = false;
  let redisOk = false;
  const redisStats = { redis_cache_hits: null, redis_cache_misses: null };

  try {
    if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
      await withTimeout(mongoose.connection.db.command({ ping: 1 }), 3000);
      dbOk = true;
    }
  } catch (_) {
    dbOk = false;
  }

  try {
    if (!redisClient.isOpen) {
      await withTimeout(redisClient.connect(), 3000).catch(() => {});
    }
    if (redisClient.isOpen) {
      await withTimeout(redisClient.ping(), 3000);
      redisOk = true;
      try {
        const info = await withTimeout(redisClient.info('stats'), 3000);
        // Parse keyspace hits/misses from INFO
        // Lines example: keyspace_hits:12345, keyspace_misses:67
        const hitsMatch = /keyspace_hits:(\d+)/.exec(info);
        const missesMatch = /keyspace_misses:(\d+)/.exec(info);
        redisStats.redis_cache_hits = hitsMatch ? Number(hitsMatch[1]) : null;
        redisStats.redis_cache_misses = missesMatch ? Number(missesMatch[1]) : null;
      } catch (_) {
        // ignore stats errors
      }
    }
  } catch (_) {
    redisOk = false;
  }

  const status = dbOk && redisOk ? 'ok' : 'degraded';
  res.status(200).json({
    status,
    checks: { db: dbOk, redis: redisOk },
    ...redisStats,
  });
};
