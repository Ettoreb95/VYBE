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

export const mediaUploadQueue = redisDisabled
  ? {
      add: async (_name, _data, opts = {}) => ({
        id: opts?.jobId || `mock-media-upload-${Date.now()}`,
      }),
      getJob: async (_id) => null,
    }
  : new Queue('media-upload', { connection });
