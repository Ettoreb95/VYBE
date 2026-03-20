import { Worker } from 'bullmq';
import { redisConnection } from '../config/redis.js';
import logger from '../utils/logger.js';
import { PYTHON_JOB_TYPES } from '../queues/pythonQueue.js';

const { AbortController } = globalThis;

const PYTHON_SIDECAR_URL = process.env.PYTHON_SIDECAR_URL || 'http://localhost:5000';
const INTERNAL_TOKEN = process.env.INTERNAL_PYTHON_TOKEN || '';
const { AbortController } = globalThis; // Node 15+ native AbortController

const callPythonSidecar = async (endpoint, payload) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  const res = await fetch(`${PYTHON_SIDECAR_URL}${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-internal-token': INTERNAL_TOKEN,
    },
    body: JSON.stringify(payload),
    signal: controller.signal,
  });
  clearTimeout(timeout);

  if (!res.ok) {
    const error = await res.text();
    throw new Error(`Sidecar error ${res.status}: ${error}`);
  }

  return res.json();
};

export const startPythonWorker = () => {
  const worker = new Worker(
    'python-tasks',
    async (job) => {
      logger.info(`[PythonWorker] Processing job ${job.id} type=${job.name}`);

      switch (job.name) {
        case PYTHON_JOB_TYPES.TRANSLATE_THREAD: {
          const { threadId, content, targetLanguage } = job.data;
          const result = await callPythonSidecar('/translate', {
            threadId,
            content,
            targetLanguage,
          });
          logger.info(`[PythonWorker] Thread ${threadId} translated`, result);
          return result;
        }

        case PYTHON_JOB_TYPES.UPDATE_USER_LANGUAGE: {
          const { userId, detectedLanguage } = job.data;
          const result = await callPythonSidecar('/update-language', {
            userId,
            detectedLanguage,
          });
          logger.info(`[PythonWorker] User ${userId} language updated`, result);
          return result;
        }

        default:
          logger.warn(`[PythonWorker] Unknown job type: ${job.name}`);
          return null;
      }
    },
    {
      connection: redisConnection,
      concurrency: 5,
    },
  );

  worker.on('completed', (job) => {
    logger.info(`[PythonWorker] Job ${job.id} completed`);
  });

  worker.on('failed', (job, err) => {
    logger.error(`[PythonWorker] Job ${job?.id} failed`, {
      error: err.message,
      jobType: job?.name,
      attempts: job?.attemptsMade,
      payload: job?.data,
    });
  });

  worker.on('error', (err) => {
    logger.error('[PythonWorker] Worker error', { error: err.message });
  });

  return worker;
};
