import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import Follow from '../../models/follow.model.js';

let mongod;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.disconnect();
  await mongoose.connect(mongod.getUri());
  await Follow.init();
  await Follow.collection.createIndex({ follower: 1, following: 1 }, { unique: true });
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

describe('Follow model — validazioni', () => {
  const userA = new mongoose.Types.ObjectId();
  const userB = new mongoose.Types.ObjectId();

  it('deve creare un follow valido', async () => {
    const f = await Follow.create({ follower: userA, following: userB });
    expect(f._id).toBeDefined();
  });

  it('deve rifiutare follow duplicato (unique index)', async () => {
    await Follow.create({ follower: userA, following: userB });
    await expect(
      Follow.create({ follower: userA, following: userB })
    ).rejects.toThrow();
  });

  it('deve rifiutare self-follow', async () => {
    await expect(
      Follow.create({ follower: userA, following: userA })
    ).rejects.toThrow('Non puoi seguire te stesso');
  });

  it('deve permettere follow inverso (B segue A)', async () => {
    const f = await Follow.create({ follower: userB, following: userA });
    expect(f._id).toBeDefined();
  });
});
