import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../app.js';
import Post from '../models/post.model.js';
import Like from '../models/like.model.js';
import { createUserAndLogin } from './helpers.js';

let mongod;
let connectedHere = false;

beforeAll(async () => {
  if (mongoose.connection.readyState === 0) {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    connectedHere = true;
  }
});

afterAll(async () => {
  if (connectedHere) {
    await mongoose.disconnect();
    await mongod.stop();
  }
});

beforeEach(async () => {
  await Post.deleteMany({});
  await Like.deleteMany({});
});

describe('Like dual-write', () => {
  it('like: scrive su array Post E Like collection', async () => {
    const { token, userId, csrfToken } = await createUserAndLogin({
      username: 'likeuser1',
      email: 'likeuser1@example.com',
    });
    const post = await Post.create({
      author: userId,
      content: 'test post',
      language: 'italian',
    });

    await request(app)
      .put(`/api/v1/posts/${post._id}/like`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`)
      .expect((res) => {
        expect([200, 201]).toContain(res.status);
      });

    const likeDoc = await Like.findOne({ liker: userId, post: post._id });
    expect(likeDoc).not.toBeNull();
  });

  it('unlike: rimuove da array Post E Like collection', async () => {
    const { token, userId, csrfToken } = await createUserAndLogin({
      username: 'likeuser2',
      email: 'likeuser2@example.com',
    });
    const post = await Post.create({
      author: userId,
      content: 'test post 2',
      language: 'italian',
    });

    await request(app)
      .put(`/api/v1/posts/${post._id}/like`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`);

    await request(app)
      .put(`/api/v1/posts/${post._id}/like`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`);

    const likeDoc = await Like.findOne({ liker: userId, post: post._id });
    expect(likeDoc).toBeNull();
  });
});
