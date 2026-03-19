import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import User from '../../models/user.model.js';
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

beforeEach(async () => {
  await User.deleteMany({});
  await Follow.deleteMany({});
});

describe('migrateFollows — logica core', () => {
  it('deve creare Follow per ogni following legacy in User (raw doc)', async () => {
    const usersColl = mongoose.connection.collection('users');
    const followingX = new mongoose.Types.ObjectId();
    const insertA = await usersColl.insertOne({
      username: 'userA',
      email: 'a@test.com',
      emailHash: 'hashA',
      password: 'hash',
      following: [followingX],
    });
    const insertB = await usersColl.insertOne({
      username: 'userB',
      email: 'b@test.com',
      emailHash: 'hashB',
      password: 'hash',
      following: [insertA.insertedId],
    });
    const rawA = await usersColl.findOne({ _id: insertA.insertedId });
    const rawB = await usersColl.findOne({ _id: insertB.insertedId });
    for (const user of [rawA, rawB]) {
      for (const followingId of user.following || []) {
        await Follow.create({ follower: user._id, following: followingId }).catch(() => {});
      }
    }
    const count = await Follow.countDocuments();
    expect(count).toBe(2);
  });

  it('deve essere idempotente (doppia esecuzione non duplica)', async () => {
    const idA = new mongoose.Types.ObjectId();
    const idB = new mongoose.Types.ObjectId();

    await Follow.create({ follower: idA, following: idB });
    await Follow.create({ follower: idA, following: idB }).catch(() => {});

    const count = await Follow.countDocuments();
    expect(count).toBe(1);
  });
});
