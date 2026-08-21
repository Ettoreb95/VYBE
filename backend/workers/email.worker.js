import { Worker } from 'bullmq';
import redisClient from '../config/redis.js';
import logger from '../utils/logger.js';
import { createEmailProvider } from '../services/auth/emailProvider.js';

const provider = createEmailProvider();

const emailWorker = new Worker(
  'emailQueue',
  async (job) => {
    const { to, subject, html, text } = job.data;
    logger.info(`[EmailWorker] Processing job ${job.id} for ${to}`);
    await provider.send({ to, subject, html, text });
  },
  {
    connection: redisClient.options || {
      host: process.env.REDIS_HOST || 'localhost',
      port: process.env.REDIS_PORT || 6379,
    },
    concurrency: 5,
  },
);

emailWorker.on('completed', (job) => {
  logger.info(`[EmailWorker] Job ${job.id} completed successfully`);
});

emailWorker.on('failed', (job, err) => {
  logger.error(`[EmailWorker] Job ${job.id} failed: ${err.message}`);
});

export default emailWorker;
