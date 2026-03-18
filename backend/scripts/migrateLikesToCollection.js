import mongoose from 'mongoose';
import Post from '../models/post.model.js';
import Like from '../models/like.model.js';
import dotenv from 'dotenv';
dotenv.config();

const migrate = async () => {
  await mongoose.connect(process.env.MONGODB_URI || process.env.MONGO_URI);
  console.log('[MIGRATE-LIKES] Connesso a MongoDB');

  const posts = await Post.find({ likes: { $exists: true, $ne: [] } }, { _id: 1, likes: 1 }).lean();

  console.log(`[MIGRATE-LIKES] Post con likes da migrare: ${posts.length}`);

  let inserted = 0;
  let skipped = 0;

  for (const post of posts) {
    for (const likerId of post.likes || []) {
      try {
        await Like.create({ liker: likerId, post: post._id });
        inserted++;
      } catch (err) {
        if (err.code === 11000) {
          skipped++;
        } else {
          console.error('[MIGRATE-LIKES] Errore:', err.message);
        }
      }
    }
  }

  console.log(`[MIGRATE-LIKES] Completato — inseriti: ${inserted}, saltati: ${skipped}`);
  await mongoose.disconnect();
  process.exit(0);
};

migrate().catch((err) => {
  console.error('[MIGRATE-LIKES] FATAL:', err);
  process.exit(1);
});
