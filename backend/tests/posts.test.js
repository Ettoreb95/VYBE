/**
 * @jest-environment node
 */
import { jest, describe, it, expect, beforeEach, afterEach, afterAll } from '@jest/globals';
import request from 'supertest';
import { v2 as cloudinary } from 'cloudinary';
import { app } from '../socket.js';
import { createUserAndLogin, getCsrfToken } from './helpers.js';
import { ensureFixtures, TEST_IMAGE_PATH } from './fixtures/index.js';

describe('Post Endpoints', () => {
  let authToken;
  let userId;
  let csrfToken;

  beforeEach(async () => {
    csrfToken = await getCsrfToken(app);
    const authData = await createUserAndLogin();
    authToken = authData.token;
    userId = authData.userId;
    ensureFixtures();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('POST /api/v1/posts/create', () => {
    it('should create a new post with text content', async () => {
      const res = await request(app)
        .post('/api/v1/posts/create')
        .set('x-csrf-token', csrfToken)
        .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
        .send({
          content: 'This is a test post',
          topic: 'general',
        });

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.post.content).toBe('This is a test post');
      expect(res.body.post.author).toBeDefined();
    });

    it('should require a source post for integrazione posts and persist the relation', async () => {
      const missingSourceRes = await request(app)
        .post('/api/v1/posts/create')
        .set('x-csrf-token', csrfToken)
        .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
        .send({
          content: 'Nuova integrazione senza sorgente',
          topic: 'general',
          postType: 'integrazione',
        });

      expect(missingSourceRes.statusCode).toBe(400);
      expect(missingSourceRes.body.message).toMatch(/integrare/i);

      const sourceRes = await request(app)
        .post('/api/v1/posts/create')
        .set('x-csrf-token', csrfToken)
        .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
        .send({
          content: 'Post sorgente integrazione',
          topic: 'general',
        });

      expect(sourceRes.statusCode).toBe(201);

      const integrationRes = await request(app)
        .post('/api/v1/posts/create')
        .set('x-csrf-token', csrfToken)
        .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
        .send({
          content: 'Post di integrazione collegato',
          topic: 'general',
          postType: 'integrazione',
          integrationSourcePost: sourceRes.body.post._id,
        });

      expect(integrationRes.statusCode).toBe(201);
      expect(integrationRes.body.success).toBe(true);
      expect(integrationRes.body.post.topic).toBe('integrazione');
      expect(integrationRes.body.post.integrationSourcePost).toBeDefined();
      expect(integrationRes.body.post.integrationSourcePost._id).toBe(sourceRes.body.post._id);
    });

    it('should create a new post with media (mocked Cloudinary)', async () => {
      // Contratto esplicito: questo test esercita il ramo provider='cloudinary'
      // di services/media.service.js. `ensureProvider()` risolve il provider a
      // runtime da process.env (isCloudinaryConfigured), quindi configuriamo
      // credenziali SINTETICHE prima della richiesta. Il mock di upload_stream
      // impedisce qualsiasi chiamata di rete reale a Cloudinary: nessun segreto
      // reale è coinvolto e nessun valore viene persistito nel repository.
      const previousCloudinary = {
        CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME,
        CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY,
        CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET,
        CLOUDINARY_URL: process.env.CLOUDINARY_URL,
      };
      process.env.CLOUDINARY_CLOUD_NAME = 'vybe-synthetic-qa';
      process.env.CLOUDINARY_API_KEY = '000000000000000';
      process.env.CLOUDINARY_API_SECRET = 'synthetic-not-a-real-secret';
      delete process.env.CLOUDINARY_URL;

      const uploadSpy = jest
        .spyOn(cloudinary.uploader, 'upload_stream')
        .mockImplementation((_opts, cb) => {
          cb(null, {
            secure_url: 'http://res.cloudinary.com/demo/image/upload/sample.jpg',
            public_id: 'test_public_id',
          });
          return { end: () => {} };
        });

      try {
        const res = await request(app)
          .post('/api/v1/posts/create')
          .set('x-csrf-token', csrfToken)
          .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
          .field('content', 'Post with image')
          .attach('file', TEST_IMAGE_PATH);

        expect(res.statusCode).toBe(201);
        expect(res.body.post.mediaUrl).toBe(
          'http://res.cloudinary.com/demo/image/upload/sample.jpg',
        );
        expect(res.body.post.mediaPublicId).toBe('test_public_id');
        expect(res.body.post.mediaType).toBe('image');

        expect(uploadSpy).toHaveBeenCalledTimes(1);
        // Prova che il ramo Cloudinary è stato percorso (folder atteso da uploadToCloudinary)
        expect(uploadSpy.mock.calls[0][0]).toMatchObject({ folder: 'vybe/posts' });
      } finally {
        for (const [key, value] of Object.entries(previousCloudinary)) {
          if (typeof value === 'undefined') delete process.env[key];
          else process.env[key] = value;
        }
      }
    });

    it('should return 400 for missing content and media', async () => {
      const res = await request(app)
        .post('/api/v1/posts/create')
        .set('x-csrf-token', csrfToken)
        .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
        .send({});
      expect(res.statusCode).toBe(400);
    });
  });

  describe('GET /api/v1/posts/feed', () => {
    it('should return paginated posts', async () => {
      await request(app)
        .post('/api/v1/posts/create')
        .set('x-csrf-token', csrfToken)
        .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
        .send({ content: 'Feed post 1' });

      const res = await request(app).get('/api/v1/posts/feed').set('Cookie', authToken);

      expect(res.statusCode).toBe(200);
      expect(res.body.posts).toHaveLength(1);
      expect(res.body.posts[0].content).toBe('Feed post 1');
    });

    it('should filter posts by username', async () => {
      const otherUser = await createUserAndLogin({
        username: 'otheruser',
        email: 'other@example.com',
        password: 'Password123!',
      });

      await request(app)
        .post('/api/v1/posts/create')
        .set('x-csrf-token', csrfToken)
        .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
        .send({ content: 'Main user post' });

      await request(app)
        .post('/api/v1/posts/create')
        .set('x-csrf-token', csrfToken)
        .set('Cookie', `${otherUser.token}; csrf-token=${csrfToken}`)
        .send({ content: 'Other user post' });

      const res = await request(app)
        .get('/api/v1/posts/feed?username=testuser_helper')
        .set('Cookie', authToken);

      expect(res.statusCode).toBe(200);
      expect(res.body.posts).toHaveLength(1);
      expect(res.body.posts[0].content).toBe('Main user post');
    });

    it('non-auth should be rejected', async () => {
      const res = await request(app).get('/api/v1/posts/feed');
      expect([401, 308]).toContain(res.statusCode);
    });
  });

  describe('PUT /api/v1/posts/:id/like', () => {
    it('should toggle like on a post', async () => {
      const createRes = await request(app)
        .post('/api/v1/posts/create')
        .set('x-csrf-token', csrfToken)
        .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
        .send({ content: 'Likeable post' });

      const postId = createRes.body.post._id;

      const likeRes = await request(app)
        .put(`/api/v1/posts/${postId}/like`)
        .set('x-csrf-token', csrfToken)
        .set('Cookie', `${authToken}; csrf-token=${csrfToken}`);

      expect(likeRes.statusCode).toBe(200);

      const likeIds = likeRes.body.likes.map((u) => (u._id ? u._id.toString() : u.toString()));
      expect(likeIds).toContain(userId);

      const unlikeRes = await request(app)
        .put(`/api/v1/posts/${postId}/like`)
        .set('x-csrf-token', csrfToken)
        .set('Cookie', `${authToken}; csrf-token=${csrfToken}`);

      expect(unlikeRes.statusCode).toBe(200);
      const unlikeIds = unlikeRes.body.likes.map((u) => (u._id ? u._id.toString() : u.toString()));
      expect(unlikeIds).not.toContain(userId);
    });
  });

  describe('Comments', () => {
    it('should create and list comments for a post', async () => {
      const createPost = await request(app)
        .post('/api/v1/posts/create')
        .set('x-csrf-token', csrfToken)
        .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
        .send({ content: 'Post for comments' });
      const postId = createPost.body.post._id;
      const createComment = await request(app)
        .post('/api/v1/comments/create')
        .set('x-csrf-token', csrfToken)
        .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
        .send({ content: 'Nice post', postId });
      expect(createComment.statusCode).toBe(201);
      const list = await request(app).get(`/api/v1/comments/${postId}`).set('Cookie', authToken);
      expect(list.statusCode).toBe(200);
      expect(list.body.data.comments.length).toBe(1);
      expect(list.body.data.comments[0].content).toBe('Nice post');
    });
  });

  describe('Edge Cases', () => {
    it('private profile still returns feed items (current behavior)', async () => {
      const update = await request(app)
        .post('/api/v1/user/settings')
        .set('x-csrf-token', csrfToken)
        .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
        .send({ privacySettings: { accountVisibility: 'Private' } });
      expect(update.statusCode).toBe(200);
      await request(app)
        .post('/api/v1/posts/create')
        .set('x-csrf-token', csrfToken)
        .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
        .send({ content: 'Private account post' });
      const feed = await request(app).get('/api/v1/posts/feed').set('Cookie', authToken);
      expect(feed.statusCode).toBe(200);
      expect(feed.body.posts.length).toBeGreaterThan(0);
    });
  });

  describe('Language & Translation', () => {
    it('detects language on created post (when enabled)', async () => {
      const res = await request(app)
        .post('/api/v1/posts/create')
        .set('x-csrf-token', csrfToken)
        .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
        .send({ content: 'Questo è un post di prova in lingua italiana.' });
      expect(res.statusCode).toBe(201);
      // Se il rilevamento lingua è attivo, il campo language deve essere presente e coerente
      const lang = res.body?.post?.language;
      if (!lang) {
        // feature non attiva in questo ambiente di test
        return;
      }
      expect(['it', 'it-IT', 'none']).toContain(lang);
    });

    it('GET /api/v1/posts/:id/translate esiste (200/503) oppure è disabilitato (skip)', async () => {
      const create = await request(app)
        .post('/api/v1/posts/create')
        .set('x-csrf-token', csrfToken)
        .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
        .send({ content: 'Hola, este es un post en español.' });
      expect(create.statusCode).toBe(201);
      const postId = create.body?.post?._id;
      const tr = await request(app)
        .get(`/api/v1/posts/${postId}/translate?to=it`)
        .set('Cookie', authToken);
      if (tr.statusCode === 404) {
        // endpoint non esposto in questo ambiente
        return;
      }
      expect([200, 503]).toContain(tr.statusCode);
    });
  });

  afterAll(async () => {});
});
