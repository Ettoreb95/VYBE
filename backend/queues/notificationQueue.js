import { Queue } from 'bullmq';
import logger from '../utils/logger.js';

const useTls = String(process.env.REDIS_TLS || '').toLowerCase() === 'true';
const redisPassword = process.env.REDIS_PASSWORD || undefined;
const redisDisabled =
  process.env.NODE_ENV === 'test' || String(process.env.REDIS_DISABLED).toLowerCase() === 'true';

// Esposto al chiamante: quando la queue è un mock (test o REDIS_DISABLED) non
// esiste un worker che consumi i job, quindi l'offload non deve "riuscire" a
// vuoto ma lasciar spazio al fallback di persistenza diretta.
export const notificationQueueDisabled = redisDisabled;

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

export const notificationQueue = redisDisabled
  ? { add: async (_name, payload) => ({ id: `mock-notify-${Date.now()}`, data: payload }) }
  : new Queue('notifications', { connection });

export async function enqueueNotification(payload) {
  return notificationQueue.add
    ? notificationQueue.add('notify', payload, {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: 100,
        removeOnFail: 50,
      })
    : { id: `mock-notify-${Date.now()}`, data: payload };
}
