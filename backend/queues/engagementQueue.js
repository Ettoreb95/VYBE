import { Queue, Worker } from 'bullmq';
import Post from '../models/post.model.js';
import logger from '../utils/logger.js';

const useTls = String(process.env.REDIS_TLS || '').toLowerCase() === 'true';
const redisPassword = process.env.REDIS_PASSWORD || undefined;

if (process.env.NODE_ENV === 'production' && !redisPassword) {
  logger.error('[Redis] REDIS_PASSWORD non definita in production');
  throw new Error('REDIS_PASSWORD must be set in production');
}

const connection = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379', 10),
  password: redisPassword,
  tls: useTls ? {} : undefined,
};

// Queue
export const engagementQueue = new Queue('engagement', { connection });

// Worker (gira nello stesso processo in dev, separabile in prod)
const worker = new Worker(
  'engagement',
  async (job) => {
    const { postId } = job.data;
    const post = await Post.findById(postId);
    if (!post) return;
    await post.updateEngagementScore();
    logger.info(`[engagement] score updated for post ${postId}`);
  },
  {
    connection,
    concurrency: 5,
  },
);

worker.on('failed', (job, err) => {
  logger.error(`[engagement] job ${job?.id} failed: ${err.message}`);
});
