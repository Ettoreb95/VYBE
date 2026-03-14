import 'dotenv/config';
import mongoose from 'mongoose';
import '../models/index.js';

async function checkIndexes() {
  await mongoose.connect(process.env.MONGO_URI);
  const collections = await mongoose.connection.db.collections();
  for (const col of collections) {
    const indexes = await col.indexes();
    console.log(`\n📦 ${col.collectionName}:`);
    indexes.forEach((idx) => {
      const key = JSON.stringify(idx.key);
      const flags = [
        idx.unique ? '[UNIQUE]' : '',
        idx.expireAfterSeconds ? `[TTL ${idx.expireAfterSeconds}s]` : '',
      ]
        .filter(Boolean)
        .join(' ');
      console.log(`  ✅ ${key} ${flags}`);
    });
  }
  await mongoose.disconnect();
}

checkIndexes().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
