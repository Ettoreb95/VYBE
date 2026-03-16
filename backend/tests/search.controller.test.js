import { jest } from '@jest/globals';
jest.mock('bcrypt', () => ({
  compareSync: () => true,
}));
await jest.unstable_mockModule('../middlewares/swaggerBasicAuth.js', () => ({
  default: () => (req, res, next) => next(),
}));
await jest.unstable_mockModule('../middlewares/isAuth.js', () => ({
  isAuth: (req, res, next) => {
    req.userId = 'test-user';
    next();
  },
}));
import request from 'supertest';
import User from '../models/user.model.js';
import Post from '../models/post.model.js';
import meiliClient from '../config/meilisearch.js';

describe('Search Controller', () => {
  let app;
  let authCookie = '';
  let csrfToken = '';
  let user1;
  let user2;
  let post1;
  let post2;

  beforeAll(async () => {
    const mod = await import('../socket.js');
    app = mod.app;
    const res = await request(app).get('/api/v1/auth/csrf-token');
    const cookies = res.headers['set-cookie'] || [];
    const cookie = cookies.find((c) => c.startsWith('csrf-token='));
    csrfToken = cookie
      ? decodeURIComponent(cookie.split(';')[0].split('=')[1])
      : res.body?.data?.token || res.body?.csrfToken;
    authCookie = `csrf-token=${csrfToken}`;
  });

  beforeEach(async () => {
    await User.deleteMany({});
    await Post.deleteMany({});

    user1 = await User.create({
      username: 'alice',
      email: 'alice@example.com',
      password: 'Password123!',
      name: 'Alice',
      privacy: { indexableBySearch: true },
    });
    user2 = await User.create({
      username: 'bob',
      email: 'bob@example.com',
      password: 'Password123!',
      name: 'Bob',
      privacy: { indexableBySearch: true },
    });

    post1 = await Post.create({
      author: user1._id,
      content: 'Hello world about search',
      topic: 'dev',
      title: 'Search Engines',
      engagementScore: 50,
      status: 'published',
      language: 'english',
    });
    post2 = await Post.create({
      author: user2._id,
      content: 'Another post on search and dev',
      topic: 'dev',
      title: 'Meili vs Mongo',
      engagementScore: 10,
      status: 'published',
      language: 'english',
    });
  });

  test('Meilisearch up: users search respects limit/page', async () => {
    const usersHits = {
      hits: [
        {
          id: user1._id.toString(),
          username: user1.username,
          name: user1.name,
          profession: '',
          profileImage: '',
        },
        {
          id: user2._id.toString(),
          username: user2.username,
          name: user2.name,
          profession: '',
          profileImage: '',
        },
      ],
    };

    const spyIndex = jest.spyOn(meiliClient, 'index');
    spyIndex.mockImplementation((name) => {
      if (name === 'users') {
        return { search: jest.fn().mockResolvedValue(usersHits) };
      }
      return { search: jest.fn().mockResolvedValue({ hits: [] }) };
    });

    const res = await request(app)
      .get('/api/v1/search')
      .query({ q: 'a', type: 'users', limit: 10, page: 1 })
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `csrf-token=${csrfToken}; ${authCookie}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.users)).toBe(true);
    expect(res.body.users.length).toBeGreaterThan(0);
    expect(res.body.users[0]).toHaveProperty('username');
    expect(res.body.type).toBe('users');
    spyIndex.mockRestore();
  });

  test('Meilisearch up: posts ordered by engagementScore/createdAt', async () => {
    const postsHits = {
      hits: [
        {
          id: post1._id.toString(),
          topic: post1.topic,
        },
        {
          id: post2._id.toString(),
          topic: post2.topic,
        },
      ],
    };
    const spyIndex = jest.spyOn(meiliClient, 'index');
    spyIndex.mockImplementation((name) => {
      if (name === 'posts') {
        return { search: jest.fn().mockResolvedValue(postsHits) };
      }
      return { search: jest.fn().mockResolvedValue({ hits: [] }) };
    });

    const res = await request(app)
      .get('/api/v1/search')
      .query({ q: 'search', type: 'threads', limit: 10, page: 1 })
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `csrf-token=${csrfToken}; ${authCookie}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.threads)).toBe(true);
    expect(res.body.threads.length).toBe(2);
    expect(res.body.threads[0]._id).toBe(post1._id.toString());
    spyIndex.mockRestore();
  });

  test('Meilisearch up: type=posts alias returns threads', async () => {
    const postsHits = {
      hits: [
        { id: post1._id.toString(), topic: post1.topic },
        { id: post2._id.toString(), topic: post2.topic },
      ],
    };
    const spyIndex = jest.spyOn(meiliClient, 'index');
    spyIndex.mockImplementation((name) => {
      if (name === 'posts') {
        return { search: jest.fn().mockResolvedValue(postsHits) };
      }
      return { search: jest.fn().mockResolvedValue({ hits: [] }) };
    });
    const res = await request(app)
      .get('/api/v1/search')
      .query({ q: 'search', type: 'posts', limit: 10, page: 1 })
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `csrf-token=${csrfToken}; ${authCookie}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.threads)).toBe(true);
    expect(res.body.threads.length).toBe(2);
    spyIndex.mockRestore();
  });

  test('Meilisearch down: falls back to Mongo with limits', async () => {
    const spyHealth = jest.spyOn(meiliClient, 'health').mockRejectedValue(new Error('down'));

    const res = await request(app)
      .get('/api/v1/search')
      .query({ q: 'search', type: 'threads', limit: 10, page: 1 })
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `csrf-token=${csrfToken}; ${authCookie}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.threads)).toBe(true);
    expect(res.body.threads.length).toBeGreaterThan(0);
    spyHealth.mockRestore();
  });

  test('Invalid inputs return 400', async () => {
    const res1 = await request(app)
      .get('/api/v1/search')
      .query({ q: '', type: 'users' })
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `csrf-token=${csrfToken}; ${authCookie}`);
    expect(res1.status).toBe(400);

    const res2 = await request(app)
      .get('/api/v1/search')
      .query({ q: 'a'.repeat(101), type: 'users' })
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `csrf-token=${csrfToken}; ${authCookie}`);
    expect(res2.status).toBe(400);

    const res3 = await request(app)
      .get('/api/v1/search')
      .query({ q: 'search', type: 'invalid', limit: 5, page: 0 })
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `csrf-token=${csrfToken}; ${authCookie}`);
    expect(res3.status).toBe(400);
  });
});
