import dotenv from 'dotenv';
dotenv.config();
import mongoose from 'mongoose';
import logger from '../utils/logger.js';
import User from '../models/user.model.js';
import { getUserTier } from '../services/engagementScore.js';

async function run() {
  try {
    const uri = process.env.MONGO_URI;
    if (!uri) {
      throw new Error('MONGO_URI non configurata');
    }
    await mongoose.connect(uri);
    logger.info('Connected to MongoDB (updateUserTiers)');

    const now = new Date();
    const users = await User.find({}).lean();

    const counters = { newbie: 0, rising: 0, veteran: 0 };

    for (const u of users) {
      const tier = getUserTier(u);
      counters[tier] = (counters[tier] || 0) + 1;

      await User.updateOne(
        { _id: u._id },
        {
          $set: { accountTier: tier, lastTierUpdate: now },
          $setOnInsert: {},
          $mul: {},
          $currentDate: {},
          $inc: {},
          $push: {},
          $pull: {},
        },
      );

      // reset weeklyCount for interaction history
      await User.updateOne(
        { _id: u._id, 'interactionHistory.0': { $exists: true } },
        { $set: { 'interactionHistory.$[].weeklyCount': 0 } },
      );
    }

    logger.info(
      `Aggiornamento tier completato: newbie=${counters.newbie}, rising=${counters.rising}, veteran=${counters.veteran}`,
    );
  } catch (err) {
    logger.error(`Errore updateUserTiers: ${err.message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

// Se eseguito come script standalone
if (import.meta.url === `file://${process.argv[1]}`) {
  run().then(() => process.exit());
}

export default run;

