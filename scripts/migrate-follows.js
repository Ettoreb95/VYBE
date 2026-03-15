import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from '../backend/models/user.model.js';
import Follow from '../backend/models/follow.model.js';

dotenv.config();

async function main() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error('MONGO_URI mancante nelle variabili di ambiente');
    process.exit(1);
  }
  await mongoose.connect(uri, { dbName: process.env.MONGO_DB || undefined });
  console.log('[migrate-follows] Connesso a MongoDB');

  const batch = [];
  const seen = new Set();
  let usersProcessed = 0;
  const cursor = User.find({}, { following: 1, followers: 1 }).cursor();
  for await (const user of cursor) {
    usersProcessed++;
    const uid = user._id.toString();
    const addPair = (followerId, followingId) => {
      const key = `${followerId}->${followingId}`;
      if (followerId === followingId) return;
      if (seen.has(key)) return;
      seen.add(key);
      batch.push({ follower: followerId, following: followingId, createdAt: new Date() });
    };
    // Preferiamo l'array "following" come fonte principale
    if (Array.isArray(user.following)) {
      for (const fid of user.following) addPair(uid, fid.toString());
    }
    // Integra eventuali dati unilaterali dai "followers"
    if (Array.isArray(user.followers)) {
      for (const folId of user.followers) addPair(folId.toString(), uid);
    }
    if (usersProcessed % 1000 === 0) console.log(`Elaborati ${usersProcessed} utenti...`);
  }

  console.log(`[migrate-follows] Inserimento bulk di ${batch.length} relazioni...`);
  if (batch.length > 0) {
    try {
      await Follow.insertMany(batch, { ordered: false });
    } catch (err) {
      // Ignora duplicati (E11000)
      if (err && err.writeErrors) {
        const dup = err.writeErrors.filter((e) => String(e.code) === '11000').length;
        console.warn(`[migrate-follows] Duplicati ignorati: ${dup}`);
      } else {
        console.error('[migrate-follows] Errore durante insertMany:', err.message);
      }
    }
  }

  console.log('[migrate-follows] Completato.');
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

