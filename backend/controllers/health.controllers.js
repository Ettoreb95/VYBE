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

const TRUE_VALUES = /^(1|true|yes|on)$/i;

/**
 * Liveness probe (`/healthz`): risponde 200 finché il processo è vivo.
 * Non deve dipendere da servizi esterni, altrimenti l'orchestratore
 * riavvierebbe il container durante un'indisponibilità transitoria.
 */
export const getLiveness = (req, res) => {
  res.status(200).json({
    status: 'ok',
    check: 'liveness',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
};

/**
 * Readiness probe (`/readyz`): verifica le dipendenze necessarie a servire
 * traffico (MongoDB, Redis, servizio AI). Fallisce con 503 e l'elenco
 * esplicito dei check in errore così che l'orchestratore non instradi
 * richieste su un'istanza non pronta.
 */
export const getReadiness = async (req, res) => {
  const checks = {};

  // MongoDB — sempre richiesto.
  try {
    const startedAt = Date.now();
    if (mongoose.connection.readyState !== 1) {
      throw new Error(`MongoDB non connesso (readyState=${mongoose.connection.readyState})`);
    }
    await withTimeout(mongoose.connection.db.admin().ping(), 3000);
    checks.mongodb = { status: 'ok', required: true, latencyMs: Date.now() - startedAt };
  } catch (err) {
    checks.mongodb = { status: 'error', required: true, error: err.message };
  }

  // Redis — richiesto salvo bypass esplicito.
  if (TRUE_VALUES.test(String(process.env.REDIS_DISABLED || ''))) {
    checks.redis = { status: 'disabled', required: false, reason: 'REDIS_DISABLED=true' };
  } else {
    try {
      const startedAt = Date.now();
      if (!redisClient.isOpen && process.env.NODE_ENV !== 'test') {
        await withTimeout(redisClient.connect(), 2000);
      }
      await withTimeout(redisClient.ping(), 1000);
      checks.redis = { status: 'ok', required: true, latencyMs: Date.now() - startedAt };
    } catch (err) {
      checks.redis = { status: 'error', required: true, error: err.message };
    }
  }

  // Servizio AI (sidecar Python) — richiesto quando la moderazione è attiva.
  try {
    const { checkAiModerationHealth, getAiModerationConfig } =
      await import('../services/aiModeration.service.js');
    const config = getAiModerationConfig();
    if (config.mode === 'disabled') {
      checks.aiService = {
        status: 'disabled',
        required: false,
        reason: 'AI_MODERATION_MODE=disabled',
      };
    } else {
      const ai = await checkAiModerationHealth();
      checks.aiService =
        ai.status === 'ok'
          ? { status: 'ok', required: true, mode: ai.mode, latencyMs: ai.latencyMs }
          : {
              status: 'error',
              required: true,
              mode: ai.mode,
              reason: ai.reason || 'unavailable',
            };
    }
  } catch (err) {
    logger.warn({ msg: 'AI service readiness check failed', error: err.message });
    checks.aiService = { status: 'error', required: true, error: err.message };
  }

  const failing = Object.entries(checks)
    .filter(([, check]) => check.status === 'error')
    .map(([name]) => name);
  const ready = failing.length === 0;

  return res.status(ready ? 200 : 503).json({
    status: ready ? 'ready' : 'not_ready',
    check: 'readiness',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    failing,
    checks,
  });
};
