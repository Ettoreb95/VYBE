import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import logger from '../utils/logger.js';
import redisClient from '../config/redis.js';
import { getSocketHealth } from '../socket/index.js';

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
  } catch (err) {
    clearTimeout(timeoutId);
    throw err;
  }
};

export const getDeepHealth = async (req, res) => {
  const checks = {};
  const startTime = Date.now();

  try {
    await mongoose.connection.db.admin().ping();
    checks.mongodb = { status: 'ok', latencyMs: Date.now() - startTime };
  } catch (err) {
    logger.warn({ msg: 'MongoDB health check failed', error: err.message });
    checks.mongodb = { status: 'error', error: err.message };
  }

  try {
    const redisStart = Date.now();
    // Assicura connessione in ambienti non-test
    if (!redisClient.isOpen && process.env.NODE_ENV !== 'test') {
      await withTimeout(redisClient.connect(), 2000).catch(() => {});
    }
    await withTimeout(redisClient.ping(), 1000);
    checks.redis = { status: 'ok', latencyMs: Date.now() - redisStart };
  } catch (err) {
    logger.warn({ msg: 'Redis health check failed', error: err.message });
    checks.redis = { status: 'error', error: err.message };
  }

  try {
    const { pythonQueue } = await import('../queues/pythonQueue.js');
    const waiting = await pythonQueue.getWaitingCount();
    const failed = await pythonQueue.getFailedCount();
    checks.pythonQueue = {
      status: waiting < 100 ? 'ok' : 'degraded',
      waitingJobs: waiting,
      failedJobs: failed,
    };
  } catch (err) {
    logger.warn({ msg: 'Python queue health check failed', error: err.message });
    checks.pythonQueue = { status: 'error', error: err.message };
  }

  try {
    const { checkAiModerationHealth } = await import('../services/aiModeration.service.js');
    const ai = await checkAiModerationHealth();
    // Un servizio AI non disponibile degrada ma non deve rendere unhealthy la piattaforma.
    const aiStatus = ai.status === 'ok' ? 'ok' : ai.status === 'disabled' ? 'disabled' : 'degraded';
    checks.aiModeration = {
      status: aiStatus,
      mode: ai.mode,
      latencyMs: ai.latencyMs,
      circuit: ai.circuit?.state || 'closed',
      ...(ai.model ? { model: ai.model } : {}),
      ...(ai.reason ? { reason: ai.reason } : {}),
    };
  } catch (err) {
    logger.warn({ msg: 'AI moderation health check failed', error: err.message });
    checks.aiModeration = { status: 'degraded', error: err.message };
  }

  const hasError = Object.values(checks).some((c) => c.status === 'error');
  const hasDegraded = Object.values(checks).some((c) => c.status === 'degraded');
  const overallStatus = hasError ? 'error' : hasDegraded ? 'degraded' : 'ok';

  res.status(hasError ? 503 : 200).json({
    status: overallStatus,
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    checks,
  });
};

export const getSocketHealthStatus = (req, res) => {
  const socketHealth = getSocketHealth();

  res.status(200).json({
    success: true,
    message: 'Socket health retrieved successfully',
    data: socketHealth,
  });
};
