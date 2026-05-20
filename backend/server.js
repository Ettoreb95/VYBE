import './tracing.js';
import dotenv from 'dotenv';
dotenv.config();
import validateEnv from './utils/envValidator.js';
validateEnv();

import http from 'http';
import mongoose from 'mongoose';
import logger from './utils/logger.js';
import app from './app.js';
import { registerHealthcheck } from './healthcheck.js';
import { initSocketServer } from './socketServer.js';
import { registerConnectionHandlers } from './socketHandlers/connectionHandler.js';

registerHealthcheck(app);

const server = http.createServer(app);
const io = await initSocketServer(server);
app.set('io', io);
registerConnectionHandlers(io);

import './queues/mediaQueue.js';
import { initMeilisearch } from './config/meilisearch.js';
import { initialSyncMeili } from './utils/searchSync.js';
import { startPythonWorker } from './workers/pythonWorker.js';
import { startBrigadingDetectorWorker } from './workers/brigadingDetector.worker.js';
import { startCartelGraphWorker } from './workers/cartelGraph.worker.js';
import { cleanupExpiredTokens } from './services/auth/emailConfirmation.service.js';
import { cleanupExpiredOtp2fa } from './services/auth/otp2fa.service.js';

const PORT = process.env.PORT || 5001;

const connectToMongoDB = async () => {
  await mongoose.connect(process.env.MONGO_URI);
  logger.info('Connected to MongoDB');
};

await initMeilisearch();

server.listen(PORT, async () => {
  try {
    await connectToMongoDB();
    if (process.env.NODE_ENV !== 'test') {
      cleanupExpiredTokens()
        .then((r) =>
          logger.info(`[EMAIL_CONFIRMATION] cleanupExpiredTokens deleted=${r.deletedCount}`),
        )
        .catch((err) =>
          logger.warn('[EMAIL_CONFIRMATION] cleanupExpiredTokens failed:', err.message),
        );
      setInterval(
        () => {
          cleanupExpiredTokens()
            .then((r) =>
              logger.info(`[EMAIL_CONFIRMATION] cleanupExpiredTokens deleted=${r.deletedCount}`),
            )
            .catch((err) =>
              logger.warn('[EMAIL_CONFIRMATION] cleanupExpiredTokens failed:', err.message),
            );
        },
        24 * 60 * 60 * 1000,
      );

      cleanupExpiredOtp2fa()
        .then((r) => logger.info(`[2FA] cleanupExpiredOtp2fa deleted=${r.deletedCount}`))
        .catch((err) => logger.warn('[2FA] cleanupExpiredOtp2fa failed:', err.message));
      setInterval(
        () => {
          cleanupExpiredOtp2fa()
            .then((r) => logger.info(`[2FA] cleanupExpiredOtp2fa deleted=${r.deletedCount}`))
            .catch((err) => logger.warn('[2FA] cleanupExpiredOtp2fa failed:', err.message));
        },
        30 * 60 * 1000,
      );
    }
    if (
      process.env.NODE_ENV !== 'test' &&
      String(process.env.REDIS_DISABLED).toLowerCase() !== 'true'
    ) {
      startPythonWorker();
      startBrigadingDetectorWorker();
      startCartelGraphWorker();
    }
    initialSyncMeili().catch((err) =>
      logger.warn('[Meili] Initial sync failed (non-blocking):', err.message),
    );
  } catch (error) {
    logger.error('Error connecting to MongoDB', { error: error.message });
  }
  logger.info(`Server running on port ${PORT}`);
});
