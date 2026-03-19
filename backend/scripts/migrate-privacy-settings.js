import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from '../models/user.model.js';
import logger from '../utils/logger.js';

dotenv.config({ path: '.env' });

const MONGO_URI = process.env.MONGO_URI;

function mapPrivacySettingsToPrivacy(ps = {}) {
  const out = {};
  if (ps.accountVisibility) {
    out.profileVisibility =
      ps.accountVisibility === 'Private'
        ? 'private'
        : ps.accountVisibility === 'Followers'
          ? 'followers_only'
          : 'public';
  }
  if (ps.directMessageVisibility) {
    out.allowMessageFrom =
      ps.directMessageVisibility === 'Nobody'
        ? 'nobody'
        : ps.directMessageVisibility === 'Followers'
          ? 'following'
          : 'everyone';
  }
  return out;
}

async function run() {
  try {
    if (!MONGO_URI) {
      logger.error('MONGO_URI non definita');
      process.exit(1);
    }
    await mongoose.connect(MONGO_URI);
    logger.info('Connesso a MongoDB');

    const cursor = User.find({ privacySettings: { $ne: null } }).cursor();
    let migrated = 0;
    for await (const user of cursor) {
      const merged = {
        ...(user.privacy || {}),
        ...mapPrivacySettingsToPrivacy(user.privacySettings),
      };
      user.privacy = merged;
      user.privacySettings = null;
      await user.save();
      migrated++;
      if (migrated % 100 === 0) logger.info(`Migrati ${migrated} utenti...`);
    }
    logger.info(`Migrazione completata. Utenti migrati: ${migrated}`);
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    logger.error('Errore migrazione privacySettings:', err);
    process.exit(1);
  }
}

run();
