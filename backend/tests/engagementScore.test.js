/**
 * @jest-environment node
 */
jest.unmock('../services/engagementScore.js');
import { describe, it, expect } from '@jest/globals';
import User from '../models/user.model.js';
import Post from '../models/post.model.js';
import { buildAntiCartelFeed } from '../services/engagementScore.js';

describe('Engagement Score Pipeline', () => {
  it('post di autore mai visto → score = engagementScore + 2', async () => {
    const viewer = await User.create({
      username: 'viewer_es',
      email: 'viewer_es@example.com',
      password: 'Password123!',
    });
    const author = await User.create({
      username: 'author_es',
      email: 'author_es@example.com',
      password: 'Password123!',
    });
    const post = await Post.create({
      author: author._id,
      content: 'Anti-cartel test content',
      engagementScore: 10,
      status: 'published',
    });
    const feed = await buildAntiCartelFeed(viewer._id, 1, 1);
    expect(Array.isArray(feed)).toBe(true);
    expect(feed.length).toBeGreaterThanOrEqual(1);
    const item = feed.find((p) => String(p._id) === String(post._id)) || feed[0];
    // diversityScore = 2 (autore mai visto), antiCartelPenalty = 0 → score = 10 + 2
    expect(item.score).toBe(12);
  });
});
