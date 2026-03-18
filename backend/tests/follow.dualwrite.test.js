/**
 * @jest-environment node
 */
import { describe, it, expect, beforeEach } from '@jest/globals';
import request from 'supertest';
import { app } from '../socket.js';
import User from '../models/user.model.js';
import Follow from '../models/follow.model.js';
import { createUserAndLogin, getCsrfToken } from './helpers.js';

beforeEach(async () => {
  await User.deleteMany({});
  await Follow.deleteMany({});
});

describe('Follow dual-write', () => {
  it('follow: deve scrivere su array User E Follow collection', async () => {
    const csrfToken = await getCsrfToken(app);
    const { token, userId } = await createUserAndLogin({
      username: 'follower',
      email: 'follower@test.com',
      password: 'Password123!',
    });
    const target = await User.create({
      username: 'target',
      email: 'target@test.com',
      password: 'hash',
    });

    const res = await request(app)
      .post(`/api/v1/user/follow/${target._id}`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`);
    expect(res.status).toBe(200);

    const followDoc = await Follow.findOne({ follower: userId, following: target._id });
    expect(followDoc).not.toBeNull();
  });

  it('unfollow: deve rimuovere da array User E Follow collection', async () => {
    const csrfToken = await getCsrfToken(app);
    const { token, userId } = await createUserAndLogin({
      username: 'follower2',
      email: 'follower2@test.com',
      password: 'Password123!',
    });
    const target = await User.create({
      username: 'target2',
      email: 'target2@test.com',
      password: 'hash',
    });

    const fRes = await request(app)
      .post(`/api/v1/user/follow/${target._id}`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`);
    expect(fRes.status).toBe(200);

    const uRes = await request(app)
      .post(`/api/v1/user/unfollow/${target._id}`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${token}; csrf-token=${csrfToken}`);
    expect(uRes.status).toBe(200);

    const followDoc = await Follow.findOne({ follower: userId, following: target._id });
    expect(followDoc).toBeNull();
  });
});
