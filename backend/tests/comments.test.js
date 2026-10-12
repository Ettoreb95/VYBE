/**
 * @jest-environment node
 */
import request from 'supertest';
import { app } from '../socket.js';
import { createUserAndLogin, getCsrfToken } from './helpers.js';
import Comment from '../models/comment.model.js';
import { describe, it, expect, beforeEach, afterAll } from '@jest/globals';

describe('Comment Endpoints', () => {
  let authToken;
  let postId;
  let csrfToken;

  beforeEach(async () => {
    csrfToken = await getCsrfToken(app);
    const authData = await createUserAndLogin();
    authToken = authData.token;

    // Create a post to comment on
    const postRes = await request(app)
      .post('/api/v1/posts/create')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
      .send({ content: 'Post for comments' });

    postId =
      (postRes.body.post && postRes.body.post._id) ||
      (postRes.body.data && postRes.body.data.post && postRes.body.data.post._id) ||
      (postRes.body.data && postRes.body.data._id) ||
      postRes.body._id ||
      postRes.body.postId;
  });

  describe('POST /api/v1/comments/create', () => {
    it('should create a valid comment', async () => {
      const res = await request(app)
        .post('/api/v1/comments/create')
        .set('x-csrf-token', csrfToken)
        .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
        .send({
          content: 'This is a comment',
          postId: postId,
          category: 'integrazione',
        });

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.comment.content).toBe('This is a comment');
      expect(res.body.comment.post).toBe(postId);
    });

    it('ritorna 404 se postId non esiste e non crea documento', async () => {
      const fakePostId = '6623ad9f5f16ab39c0ff0001';
      const beforeCount = await Comment.countDocuments({});
      const res = await request(app)
        .post('/api/v1/comments/create')
        .set('x-csrf-token', csrfToken)
        .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
        .send({
          content: 'Zombie comment attempt',
          postId: fakePostId,
        });
      const afterCount = await Comment.countDocuments({});
      expect(res.statusCode).toBe(404);
      expect(afterCount).toBe(beforeCount);
    });
  });

  describe('GET /api/v1/comments/:postId', () => {
    it('should return comments for a post', async () => {
      // Create comment first
      await request(app)
        .post('/api/v1/comments/create')
        .set('x-csrf-token', csrfToken)
        .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
        .send({
          content: 'Comment to fetch',
          postId: postId,
        });

      const res = await request(app).get(`/api/v1/comments/${postId}`).set('Cookie', authToken);

      expect(res.statusCode).toBe(200);
      expect(res.body.data.comments).toHaveLength(1);
      expect(res.body.data.comments[0].content).toBe('Comment to fetch');
    });

    it('should return paginated comments', async () => {
      // Create 15 comments
      for (let i = 0; i < 15; i++) {
        await request(app)
          .post('/api/v1/comments/create')
          .set('x-csrf-token', csrfToken)
          .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
          .send({
            content: `Comment ${i}`,
            postId: postId,
          });
      }

      // Get page 1 (limit 10 default usually, or specified)
      const res1 = await request(app)
        .get(`/api/v1/comments/${postId}?page=1&limit=10`)
        .set('Cookie', authToken);

      expect(res1.statusCode).toBe(200);
      expect(res1.body.data.comments).toHaveLength(10);

      // Get page 2
      const res2 = await request(app)
        .get(`/api/v1/comments/${postId}?page=2&limit=10`)
        .set('Cookie', authToken);

      expect(res2.statusCode).toBe(200);
      expect(res2.body.data.comments).toHaveLength(5);
    });
  });

  describe('PUT /api/v1/comments/:id', () => {
    it('should allow author to edit comment', async () => {
      // Create comment
      const createRes = await request(app)
        .post('/api/v1/comments/create')
        .set('x-csrf-token', csrfToken)
        .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
        .send({
          content: 'Original content',
          postId: postId,
        });
      const commentId = createRes.body.comment._id;

      // Edit
      const res = await request(app)
        .put(`/api/v1/comments/${commentId}`)
        .set('x-csrf-token', csrfToken)
        .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
        .send({ content: 'Updated content' });

      expect(res.statusCode).toBe(200);
      expect(res.body.comment.content).toBe('Updated content');
    });

    it('should prevent non-author from editing', async () => {
      // Create comment
      const createRes = await request(app)
        .post('/api/v1/comments/create')
        .set('x-csrf-token', csrfToken)
        .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
        .send({
          content: 'Original content',
          postId: postId,
        });
      const commentId = createRes.body.comment._id;

      // Create another user
      const otherUser = await createUserAndLogin({
        username: 'hacker',
        email: 'hacker@example.com',
        password: 'Password123!',
      });

      // Attempt edit
      const res = await request(app)
        .put(`/api/v1/comments/${commentId}`)
        .set('x-csrf-token', otherUser.csrfToken)
        .set('Cookie', `${otherUser.token}; csrf-token=${otherUser.csrfToken}`)
        .send({ content: 'Hacked content' });

      expect(res.statusCode).toBe(403);
    });
  });

  describe('DELETE /api/v1/comments/:id', () => {
    it('should allow author to delete comment', async () => {
      // Create comment
      const createRes = await request(app)
        .post('/api/v1/comments/create')
        .set('x-csrf-token', csrfToken)
        .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
        .send({
          content: 'To be deleted',
          postId: postId,
        });
      const commentId = createRes.body.comment._id;

      // Delete
      const res = await request(app)
        .delete(`/api/v1/comments/${commentId}`)
        .set('x-csrf-token', csrfToken)
        .set('Cookie', `${authToken}; csrf-token=${csrfToken}`);

      expect(res.statusCode).toBe(200);

      // Verify deleted
      const fetchRes = await request(app)
        .get(`/api/v1/comments/${postId}`)
        .set('Cookie', authToken);

      const found = fetchRes.body.data.comments.find((c) => c._id === commentId);
      expect(found).toBeUndefined();
    });
  });

  afterAll(async () => {});
});
