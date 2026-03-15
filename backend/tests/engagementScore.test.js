/**
 * @jest-environment node
 */
import { jest, describe, it, expect } from '@jest/globals';
jest.unmock('../services/engagementScore.js');
import User from '../models/user.model.js';
import Post from '../models/post.model.js';
import { buildAntiCartelFeedCursor } from '../services/engagementScore.js';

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
    const { data } = await buildAntiCartelFeedCursor(viewer._id, { limit: 1 });
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBeGreaterThanOrEqual(1);
    const item = data.find((p) => String(p._id) === String(post._id)) || data[0];
    // diversityScore = 2 (autore mai visto), antiCartelPenalty = 0 → score = 10 + 2
    expect(item.score).toBe(12);
  });
});
