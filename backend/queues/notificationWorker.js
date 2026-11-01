import { Worker } from 'bullmq';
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

export const notificationWorker = redisDisabled
  ? null
  : new Worker(
      'notifications',
      async (job) => {
        return withSpan(
          'NotificationQueue.processJob',
          async (span) => {
            const {
              type,
              senderId,
              receiverId,
              refId = null,
              refModel = null,
              eventId = null,
            } = job.data || {};
            span?.setAttribute?.('queue.name', 'notifications');
            span?.setAttribute?.('job.id', String(job.id));
            if (type) span?.setAttribute?.('notification.type', String(type));
            if (senderId) span?.setAttribute?.('notification.sender_id', String(senderId));
            if (receiverId) span?.setAttribute?.('notification.receiver_id', String(receiverId));
            if (eventId) span?.setAttribute?.('notification.event_id', String(eventId));
            try {
              const { persistAndEmitNotification } = await import('../utils/notificationHelper.js');
              const res = await persistAndEmitNotification({
                type,
                senderId,
                receiverId,
                refId,
                refModel,
                // Identità stabile dell'evento applicativo, propagata dal
                // payload: stabile tra i retry dello stesso job. `jobId` è solo
                // il fallback per i job legacy privi di eventId.
                eventId,
                jobId: job?.id,
              });
              bullmqJobsCounter.inc({ queue: 'notifications', status: 'completed' });
              return res;
            } catch (err) {
              bullmqJobsCounter.inc({ queue: 'notifications', status: 'failed' });
              logger.error('[NotificationWorker] job failed', {
                jobId: job?.id,
                error: err?.message || err,
              });
              throw err;
            }
          },
          { 'vybe.component': 'queue.worker' },
        );
      },
      { connection, concurrency: 5 },
    );

notificationWorker?.on?.('failed', (job, err) => {
  bullmqJobsCounter.inc({ queue: 'notifications', status: 'failed' });
  logger.error('[NotificationWorker] failed', { jobId: job?.id, error: err?.message || err });
});
