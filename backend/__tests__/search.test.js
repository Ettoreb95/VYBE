import { jest } from '@jest/globals';
import request from 'supertest';

await jest.unstable_mockModule('../middlewares/swaggerBasicAuth.js', () => ({
  default: () => (req, res, next) => next(),
}));

await jest.unstable_mockModule('../middlewares/isAuth.js', () => ({
  isAuth: (req, res, next) => {
    req.userId = '507f1f77bcf86cd799439011';
    next();
  },
}));

describe('Search (Mongo $text) endpoint', () => {
  let app;
  let postId;

  beforeAll(async () => {
    const mod = await import('../socket.js');
    app = mod.app;
    const { default: User } = await import('../models/user.model.js');
    const { default: Post } = await import('../models/post.model.js');
    await User.deleteMany({});
    await Post.deleteMany({});
    await Promise.all([User.syncIndexes(), Post.syncIndexes()]);
    const user = await User.create({
      username: 'searcher',
      email: 'searcher@example.com',
      password: 'Password123!',
      name: 'Searcher',
      privacy: { indexableBySearch: true },
    });
    const post = await Post.create({
      author: user._id,
      content: 'Full text search should highlight terms',
      topic: 'dev',
      title: 'Search Highlight',
      engagementScore: 10,
      status: 'published',
      moderationFlag: false,
    });
    postId = post._id.toString();
  });

  test('GET /api/v1/search returns highlighted results', async () => {
    const res = await request(app)
      .get('/api/v1/search')
      .query({ q: 'highlight', type: 'threads', limit: 5, page: 1 });
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.threads)).toBe(true);
    const hit = res.body.threads.find((t) => t._id === postId);
    expect(hit).toBeTruthy();
    expect(hit._highlight).toBeTruthy();
    expect(hit._highlight.title || hit._highlight.content).toMatch(/<mark>/);
  });
});
