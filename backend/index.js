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

const PORT = process.env.PORT || 5001;

const connectToMongoDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    logger.info('Connected to MongoDB');
    await initialSyncMeili();
  } catch (error) {
    logger.error('Error connecting to MongoDB', { error: error.message });
  }
};

await initMeilisearch();

server.listen(PORT, () => {
  connectToMongoDB();
  logger.info(`Server running on port ${PORT}`);
});
