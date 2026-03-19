import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import Like from '../../models/like.model.js';

let mongod;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.disconnect();
  await mongoose.connect(mongod.getUri());
  await Like.init();
  await Like.collection.createIndex({ liker: 1, post: 1 }, { unique: true });
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

beforeEach(async () => {
  await Like.deleteMany({});
});

describe('Like model — validazioni', () => {
  const userId = new mongoose.Types.ObjectId();
  const postId = new mongoose.Types.ObjectId();
  const postId2 = new mongoose.Types.ObjectId();

  it('deve creare un like valido', async () => {
    const l = await Like.create({ liker: userId, post: postId });
    expect(l._id).toBeDefined();
    expect(l.createdAt).toBeDefined();
  });

  it('deve rifiutare like duplicato (unique index)', async () => {
    await Like.create({ liker: userId, post: postId });
    await expect(Like.create({ liker: userId, post: postId })).rejects.toThrow();
  });

  it('deve permettere lo stesso utente di likare post diversi', async () => {
    await Like.create({ liker: userId, post: postId });
    const l2 = await Like.create({ liker: userId, post: postId2 });
    expect(l2._id).toBeDefined();
  });

  it('deve permettere utenti diversi di likare lo stesso post', async () => {
    const userId2 = new mongoose.Types.ObjectId();
    await Like.create({ liker: userId, post: postId });
    const l2 = await Like.create({ liker: userId2, post: postId });
    expect(l2._id).toBeDefined();
  });

  it('countDocuments per post funziona correttamente', async () => {
    const userId2 = new mongoose.Types.ObjectId();
    await Like.create({ liker: userId, post: postId });
    await Like.create({ liker: userId2, post: postId });
    const count = await Like.countDocuments({ post: postId });
    expect(count).toBe(2);
  });
});
