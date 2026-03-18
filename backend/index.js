import './tracing.js';
import dotenv from 'dotenv';
dotenv.config();
import validateEnv from './utils/envValidator.js';
validateEnv();

import mongoose from 'mongoose';
import logger from './utils/logger.js';

const { server } = await import('./socket.js');
import './queues/mediaQueue.js';
import { initMeilisearch } from './config/meilisearch.js';
import { initialSyncMeili } from './utils/searchSync.js';
import { startPythonWorker } from './workers/pythonWorker.js';

const PORT = process.env.PORT || 5001;

// FIX: connectToMongoDB non chiama più initialSyncMeili direttamente.
// La sync Meili è non-blocking e separata: un suo eventuale fallimento
// non impatta la connessione a MongoDB né il boot del server.
const connectToMongoDB = async () => {
  await mongoose.connect(process.env.MONGO_URI);
  logger.info('Connected to MongoDB');
};

await initMeilisearch();

server.listen(PORT, async () => {
  try {
    await connectToMongoDB();
    startPythonWorker();
    // Sync Meili in modo non-blocking: se fallisce, il server è già up
    initialSyncMeili().catch((err) =>
      logger.warn('[Meili] Initial sync failed (non-blocking):', err.message),
    );
  } catch (error) {
    logger.error('Error connecting to MongoDB', { error: error.message });
  }
  logger.info(`Server running on port ${PORT}`);
});
