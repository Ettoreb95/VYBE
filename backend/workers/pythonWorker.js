import { Worker } from 'bullmq';
import { redisConnection } from '../config/redis.js';
import logger from '../utils/logger.js';
import { PYTHON_JOB_TYPES } from '../queues/pythonQueue.js';
import Post from '../models/post.model.js';
import Comment from '../models/comment.model.js';
import { moderateTextWithAi, moderateImageWithAi } from '../services/aiModeration.service.js';

const { AbortController } = globalThis;

const PYTHON_SIDECAR_URL = process.env.PYTHON_SIDECAR_URL || 'http://localhost:5000';
const INTERNAL_TOKEN = process.env.INTERNAL_PYTHON_TOKEN || '';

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

/** Riassunto non sensibile del job, per i log di errore. */
const jobSummary = (job) => ({
  jobType: job?.name,
  attempts: job?.attemptsMade,
  targetType: job?.data?.targetType,
  targetId: job?.data?.targetId,
  threadId: job?.data?.threadId,
});

/**
 * Applica l'esito della moderazione AI differita al contenuto accodato.
 * blocked -> resta nascosto in revisione; warn/flag -> pubblicato con flag;
 * allow -> pubblicato.
 */
const applyModerationOutcome = async ({ targetType, targetId, verdicts }) => {
  const blocked = verdicts.some((verdict) => verdict.blocked);
  const needsReview = !blocked && verdicts.some((verdict) => verdict.review);

  const update = blocked
    ? { status: 'hidden_pending_review', moderationFlag: true }
    : needsReview
      ? { status: 'published', moderationFlag: true }
      : { status: 'published' };

  const Model = targetType === 'comment' ? Comment : Post;
  await Model.findByIdAndUpdate(targetId, { $set: update });

  logger.info('[PythonWorker] Esito moderazione AI applicato', {
    targetType,
    targetId,
    action: blocked ? 'blocked' : needsReview ? 'review' : 'allowed',
  });

  return { targetType, targetId, action: blocked ? 'blocked' : needsReview ? 'review' : 'allowed' };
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

        case PYTHON_JOB_TYPES.MODERATE_CONTENT: {
          const { targetType, targetId, text, imageUrls } = job.data;
          const verdicts = [];
          if (text && String(text).trim().length > 0) {
            verdicts.push(await moderateTextWithAi(text));
          }
          for (const imageUrl of imageUrls || []) {
            verdicts.push(await moderateImageWithAi(imageUrl));
          }
          return applyModerationOutcome({ targetType, targetId, verdicts });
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
      ...jobSummary(job),
    });
  });

  worker.on('error', (err) => {
    logger.error('[PythonWorker] Worker error', { error: err.message });
  });

  return worker;
};
