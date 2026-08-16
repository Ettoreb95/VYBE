/**
 * @jest-environment node
 */
import { describe, it, expect, beforeEach } from '@jest/globals';
import User from '../models/user.model.js';
import Post from '../models/post.model.js';
import InteractionHistory from '../models/interactionHistory.model.js';
import { buildAntiCartelFeedCursor } from '../services/engagementScore.js';

function minutes(n) {
  return n * 60 * 1000;
}

function hours(n) {
  return n * 60 * 60 * 1000;
}

function days(n) {
  return n * 24 * 60 * 60 * 1000;
}

function makeEventsFromOffsets(nowMs, offsetsMs) {
  return offsetsMs.map((ms) => new Date(nowMs - ms));
}

describe('engagementScore anti-cartello (multi-window)', () => {
  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Post.deleteMany({}),
      InteractionHistory.deleteMany({}),
    ]);
  });

  it('autore mai visto → diversityScore=2, antiCartelPenalty=0', async () => {
    const viewer = await User.create({
      username: 'viewer_es_v2',
      email: 'viewer_es_v2@example.com',
      password: 'Password123!',
    });
    const author = await User.create({
      username: 'author_es_v2',
      email: 'author_es_v2@example.com',
      password: 'Password123!',
    });
    const post = await Post.create({
      author: author._id,
      content: 'Anti-cartel test content',
      engagementScore: 10,
      status: 'published',
    });

    const { data } = await buildAntiCartelFeedCursor(viewer._id, { limit: 10 });
    const item = data.find((p) => String(p._id) === String(post._id));
    expect(item).toBeTruthy();
    expect(item.score).toBeCloseTo(8.4, 5);
  });

  it('count1h>=3 → antiCartelPenalty=-8 (prioritaria)', async () => {
    const now = Date.now();
    const viewer = await User.create({
      username: 'viewer_p8',
      email: 'viewer_p8@example.com',
      password: 'Password123!',
    });
    const author = await User.create({
      username: 'author_p8',
      email: 'author_p8@example.com',
      password: 'Password123!',
    });
    const post = await Post.create({
      author: author._id,
      content: 'p8',
      engagementScore: 10,
      status: 'published',
    });

    await InteractionHistory.create({
      userId: viewer._id,
      targetUserId: author._id,
      events: makeEventsFromOffsets(now, [
        minutes(5),
        minutes(15),
        minutes(25),
        days(2),
        days(3),
        days(4),
      ]),
      lastAt: new Date(now),
      weeklyCount: 6,
      count: 6,
    });

    const { data } = await buildAntiCartelFeedCursor(viewer._id, { limit: 10 });
    const item = data.find((p) => String(p._id) === String(post._id));
    expect(item).toBeTruthy();
    expect(item.score).toBeCloseTo(1.4, 5);
  });

  it('count6h>=8 (ma count1h<3) → antiCartelPenalty=-5', async () => {
    const now = Date.now();
    const viewer = await User.create({
      username: 'viewer_p5',
      email: 'viewer_p5@example.com',
      password: 'Password123!',
    });
    const author = await User.create({
      username: 'author_p5',
      email: 'author_p5@example.com',
      password: 'Password123!',
    });
    const post = await Post.create({
      author: author._id,
      content: 'p5',
      engagementScore: 10,
      status: 'published',
    });

    const offsets = [
      minutes(10),
      minutes(50),
      minutes(90),
      minutes(120),
      minutes(150),
      minutes(180),
      minutes(210),
      minutes(240),
    ];

    await InteractionHistory.create({
      userId: viewer._id,
      targetUserId: author._id,
      events: makeEventsFromOffsets(now, offsets),
      lastAt: new Date(now),
      weeklyCount: offsets.length,
      count: offsets.length,
    });

    const { data } = await buildAntiCartelFeedCursor(viewer._id, { limit: 10 });
    const item = data.find((p) => String(p._id) === String(post._id));
    expect(item).toBeTruthy();
    expect(item.score).toBeCloseTo(3.5, 5);
  });

  it('count24h>=15 (ma count6h<8, count1h<3) → antiCartelPenalty=-3', async () => {
    const now = Date.now();
    const viewer = await User.create({
      username: 'viewer_p3',
      email: 'viewer_p3@example.com',
      password: 'Password123!',
    });
    const author = await User.create({
      username: 'author_p3',
      email: 'author_p3@example.com',
      password: 'Password123!',
    });
    const post = await Post.create({
      author: author._id,
      content: 'p3',
      engagementScore: 10,
      status: 'published',
    });

    const offsets = [
      minutes(10),
      minutes(50),
      minutes(90),
      minutes(120),
      minutes(150),
      minutes(180),
      minutes(210),
      hours(7),
      hours(8),
      hours(9),
      hours(10),
      hours(11),
      hours(12),
      hours(13),
      hours(14),
    ];

    await InteractionHistory.create({
      userId: viewer._id,
      targetUserId: author._id,
      events: makeEventsFromOffsets(now, offsets),
      lastAt: new Date(now),
      weeklyCount: offsets.length,
      count: offsets.length,
    });

    const { data } = await buildAntiCartelFeedCursor(viewer._id, { limit: 10 });
    const item = data.find((p) => String(p._id) === String(post._id));
    expect(item).toBeTruthy();
    expect(item.score).toBeCloseTo(4.2, 5);
  });

  it('count7d>5 (ma count24h<15) → antiCartelPenalty=-1', async () => {
    const now = Date.now();
    const viewer = await User.create({
      username: 'viewer_p1',
      email: 'viewer_p1@example.com',
      password: 'Password123!',
    });
    const author = await User.create({
      username: 'author_p1',
      email: 'author_p1@example.com',
      password: 'Password123!',
    });
    const post = await Post.create({
      author: author._id,
      content: 'p1',
      engagementScore: 10,
      status: 'published',
    });

    const offsets = [days(2), days(2.2), days(2.4), days(3), days(4), days(5)];

    await InteractionHistory.create({
      userId: viewer._id,
      targetUserId: author._id,
      events: makeEventsFromOffsets(now, offsets),
      lastAt: new Date(now),
      weeklyCount: offsets.length,
      count: offsets.length,
    });

    const { data } = await buildAntiCartelFeedCursor(viewer._id, { limit: 10 });
    const item = data.find((p) => String(p._id) === String(post._id));
    expect(item).toBeTruthy();
    expect(item.score).toBeCloseTo(6.3, 5);
  });

  it('count7d>10 → diversityScore=-1 e antiCartelPenalty=-1 (totale -2)', async () => {
    const now = Date.now();
    const viewer = await User.create({
      username: 'viewer_heavy',
      email: 'viewer_heavy@example.com',
      password: 'Password123!',
    });
    const author = await User.create({
      username: 'author_heavy',
      email: 'author_heavy@example.com',
      password: 'Password123!',
    });
    const post = await Post.create({
      author: author._id,
      content: 'heavy',
      engagementScore: 10,
      status: 'published',
    });

    const offsets = Array.from({ length: 11 }, (_, i) => days(2) + i * minutes(10));

    await InteractionHistory.create({
      userId: viewer._id,
      targetUserId: author._id,
      events: makeEventsFromOffsets(now, offsets),
      lastAt: new Date(now),
      weeklyCount: offsets.length,
      count: offsets.length,
    });

    const { data } = await buildAntiCartelFeedCursor(viewer._id, { limit: 10 });
    const item = data.find((p) => String(p._id) === String(post._id));
    expect(item).toBeTruthy();
    expect(item.score).toBeCloseTo(5.6, 5);
  });
});
