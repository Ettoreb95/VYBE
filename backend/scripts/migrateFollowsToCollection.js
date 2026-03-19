#!/usr/bin/env node
import mongoose from 'mongoose';
import User from '../models/user.model.js';
import Follow from '../models/follow.model.js';
import dotenv from 'dotenv';
dotenv.config();

const migrate = async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('[MIGRATE] Connesso a MongoDB');

  const users = await User.find(
    { $or: [{ following: { $exists: true, $ne: [] } }, { followers: { $exists: true, $ne: [] } }] },
    { _id: 1, following: 1 }
  ).lean();

  console.log(`[MIGRATE] Utenti con following da migrare: ${users.length}`);

  let inserted = 0;
  let skipped = 0;

  for (const user of users) {
    for (const followingId of (user.following || [])) {
      try {
        await Follow.create({ follower: user._id, following: followingId });
        inserted++;
      } catch (err) {
        if (err.code === 11000) {
          skipped++;
        } else {
          console.error(`[MIGRATE] Errore inatteso:`, err.message);
        }
      }
    }
  }

  console.log(`[MIGRATE] Completato — inseriti: ${inserted}, saltati (duplicati): ${skipped}`);
  await mongoose.disconnect();
  process.exit(0);
};

migrate().catch((err) => {
  console.error('[MIGRATE] FATAL:', err);
  process.exit(1);
});
