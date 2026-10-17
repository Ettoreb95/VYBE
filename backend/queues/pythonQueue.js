import { Queue } from 'bullmq';
import logger from '../utils/logger.js';

const useTls = String(process.env.REDIS_TLS || '').toLowerCase() === 'true';
const redisPassword = process.env.REDIS_PASSWORD || undefined;
const redisDisabled =
  process.env.NODE_ENV === 'test' || String(process.env.REDIS_DISABLED).toLowerCase() === 'true';

if (process.env.NODE_ENV === 'production' && !redisPassword) {
  logger.error('[Redis] REDIS_PASSWORD non definita in production');
  throw new Error('REDIS_PASSWORD must be set in production');
}

const connection = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379', 10),
  password: redisPassword,
  tls: useTls ? {} : undefined,
  lazyConnect: true,
  enableOfflineQueue: false,
};

export const pythonQueue = redisDisabled
  ? {
      add: async (_name, _payload, opts = {}) => ({
        id: opts?.jobId || `mock-python-${Date.now()}`,
        opts: { ...opts, jobId: opts?.jobId },
      }),
    }
  : new Queue('python-tasks', {
      connection,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: { count: 100 },
        removeOnFail: { count: 50 },
      },
    });

export const PYTHON_JOB_TYPES = {
  TRANSLATE_THREAD: 'translate_thread',
  UPDATE_USER_LANGUAGE: 'update_user_language',
  MODERATE_CONTENT: 'moderate_content',
};

export const enqueuePythonJob = async (jobType, payload, opts = {}) => {
  return pythonQueue.add(jobType, payload, {
    ...opts,
    jobId: opts.jobId || `${jobType}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  });
};

/**
 * Accoda l'analisi AI differita di un contenuto (modalità AI_MODERATION_MODE=async).
 * Il worker aggiorna lo stato del contenuto dopo l'esito.
 */
export const enqueueAiModeration = async ({ targetType, targetId, text, imageUrls = [] }) => {
  return enqueuePythonJob(PYTHON_JOB_TYPES.MODERATE_CONTENT, {
    targetType,
    targetId: String(targetId),
    text,
    imageUrls,
  });
};
