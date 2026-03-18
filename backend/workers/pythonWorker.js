import { Worker } from 'bullmq';
import logger from '../utils/logger.js';

const useTls = String(process.env.REDIS_TLS || '').toLowerCase() === 'true';
const redisPassword = process.env.REDIS_PASSWORD || undefined;

const connection = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379', 10),
  password: redisPassword,
  tls: useTls ? {} : undefined,
};

export const startPythonWorker = () => {
  const worker = new Worker(
    'python-tasks',
    async (job) => {
      logger.info(`[PythonWorker] Processing job ${job.id} type=${job.name}`);
      // TODO: chiamare sidecar Python o processare il job
      // Per ora: log e completamento silenzioso
      logger.info(`[PythonWorker] Job ${job.id} completed (placeholder)`);
    },
    {
      connection,
      concurrency: 5,
    },
  );

  worker.on('failed', (job, err) => {
    logger.error(
      `[PythonWorker] Job ${job?.id} failed after ${job?.attemptsMade} attempts`,
      {
        error: err?.message,
        jobType: job?.name,
        payload: job?.data,
      },
    );
  });

  worker.on('error', (err) => {
    logger.error('[PythonWorker] Worker error', { error: err?.message });
  });

  return worker;
};

