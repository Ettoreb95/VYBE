import { Queue } from 'bullmq';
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

export const notificationQueue = new Queue('notifications', { connection });

export async function enqueueNotification(payload) {
  return notificationQueue.add('notify', payload, {
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 },
    removeOnComplete: 100,
    removeOnFail: 50,
  });
}
