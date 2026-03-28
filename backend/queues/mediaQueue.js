import { Queue, Worker } from 'bullmq';
import { generateAvatarSet, generatePostImageSet } from '../utils/mediaProcessor.js';
import logger from '../utils/logger.js';
import { withSpan } from '../monitoring/tracing-config.js';
let bullmqJobsCounter = { inc: () => {} };
try {
  const m = await import('../utils/metrics.js');
  if (m && m.bullmqJobsTotal && typeof m.bullmqJobsTotal.inc === 'function') {
    bullmqJobsCounter = m.bullmqJobsTotal;
  }
} catch {}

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

export const mediaQueue = redisDisabled
  ? { add: async (_type, _data, _opts) => ({ id: `mock-media-${Date.now()}` }) }
  : new Queue('media-processing', { connection });

export const mediaWorker = redisDisabled
  ? null
  : new Worker(
      'media-processing',
      async (job) => {
        return withSpan(
          'MediaQueue.processJob',
          async (span) => {
            const { type, inputPath, outputDir, entityId } = job.data || {};
            span.setAttribute('queue.name', 'media-processing');
            span.setAttribute('job.id', String(job.id));
            if (type) span.setAttribute('job.type', type);
            if (entityId) span.setAttribute('entity.id', String(entityId));
            logger.info('Processing media job', { jobId: job.id, type, entityId });
            let result;
            if (type === 'avatar') {
              result = await generateAvatarSet(inputPath, outputDir);
            } else if (type === 'postImage') {
              result = await generatePostImageSet(inputPath, outputDir);
            } else {
              throw new Error(`Unknown media job type: ${type}`);
            }
            bullmqJobsCounter.inc({ queue: 'media-processing', status: 'completed' });
            logger.info('Media job completed', { jobId: job.id, type, entityId, result });
            return result;
          },
          { 'vybe.component': 'queue.worker' },
        );
      },
      { connection, concurrency: 3 },
    );

mediaWorker?.on?.('failed', (job, err) => {
  bullmqJobsCounter.inc({ queue: 'media-processing', status: 'failed' });
  logger.error('Media job failed', { jobId: job?.id, error: err.message });
});

export async function queueMediaProcessing(type, inputPath, outputDir, entityId) {
  const job = await mediaQueue.add(
    type,
    { type, inputPath, outputDir, entityId },
    {
      attempts: 3,
      backoff: { type: 'exponential', delay: 2000 },
      removeOnComplete: 100,
      removeOnFail: 50,
    },
  );
  return job.id;
}
