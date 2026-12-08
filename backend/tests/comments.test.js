/**
 * @jest-environment node
 */
import request from 'supertest';
import { app } from '../socket.js';
import { createUserAndLogin, getCsrfToken } from './helpers.js';
import Comment from '../models/comment.model.js';
import User from '../models/user.model.js';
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

    it('should prevent non-author from deleting', async () => {
      // Commento di proprietà dell'utente corrente (A)
      const createRes = await request(app)
        .post('/api/v1/comments/create')
        .set('x-csrf-token', csrfToken)
        .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
        .send({
          content: 'Owned content',
          postId: postId,
        });
      const commentId = createRes.body.comment._id;

      // Un altro utente (B) tenta di eliminare il commento di A
      const otherUser = await createUserAndLogin({
        username: 'intruder',
        email: 'intruder@example.com',
        password: 'Password123!',
      });

      const res = await request(app)
        .delete(`/api/v1/comments/${commentId}`)
        .set('x-csrf-token', otherUser.csrfToken)
        .set('Cookie', `${otherUser.token}; csrf-token=${otherUser.csrfToken}`);

      expect(res.statusCode).toBe(403);

      // Il commento di A è ancora presente e immutato
      const still = await Comment.findById(commentId);
      expect(still).not.toBeNull();
      expect(still.content).toBe('Owned content');
    });
  });

  /* ── Gate reale del topic (bypass di test disattivato) ──
   * La DELETE deriva il topic dalla risorsa (commento → post) tramite
   * `resolveCommentTopicContext`: il client non deve più inviarlo, e un topic
   * diverso non deve consentire di aggirare il gate di membership.
   * Il bypass è disattivato per-test (try/finally) per non alterare gli altri
   * casi di questo file, che si appoggiano al bypass. */
  describe('DELETE /api/v1/comments/:id — gate reale senza bypass', () => {
    const withRealTopicGate = async (fn) => {
      const previous = process.env.TOPIC_ACCESS_TEST_BYPASS;
      process.env.TOPIC_ACCESS_TEST_BYPASS = 'false';
      try {
        return await fn();
      } finally {
        process.env.TOPIC_ACCESS_TEST_BYPASS = previous;
      }
    };

    const joinTopic = async (user, topic) => {
      const res = await request(app)
        .post(`/api/v1/topics/${topic}/join`)
        .set('x-csrf-token', user.csrfToken)
        .set('Cookie', `${user.token}; csrf-token=${user.csrfToken}`);
      expect(res.statusCode).toBe(200);
    };

    // Post e commento creati con il bypass attivo: setup, non oggetto del test.
    const seedPostAndComment = async (author, topic) => {
      const postRes = await request(app)
        .post('/api/v1/posts/create')
        .set('x-csrf-token', author.csrfToken)
        .set('Cookie', `${author.token}; csrf-token=${author.csrfToken}`)
        .send({ content: 'Post per delete reale', topic });
      const postId = postRes.body.post._id;

      const commentRes = await request(app)
        .post('/api/v1/comments/create')
        .set('x-csrf-token', author.csrfToken)
        .set('Cookie', `${author.token}; csrf-token=${author.csrfToken}`)
        .send({ content: 'Commento da eliminare', postId });
      return { postId, commentId: commentRes.body.comment._id };
    };

    it('A — l’autore elimina il proprio commento (topic client coincidente)', async () => {
      const author = await createUserAndLogin({ username: 'del_a', email: 'del_a@example.com' });
      await joinTopic(author, 'insight');
      const { commentId } = await seedPostAndComment(author, 'insight');

      const res = await withRealTopicGate(() =>
        request(app)
          .delete(`/api/v1/comments/${commentId}?topic=insight`)
          .set('x-csrf-token', author.csrfToken)
          .set('Cookie', `${author.token}; csrf-token=${author.csrfToken}`),
      );

      expect(res.statusCode).toBe(200);
      expect(await Comment.findById(commentId)).toBeNull();
    });

    it('D — topic assente: derivato dalla risorsa, la DELETE riesce', async () => {
      const author = await createUserAndLogin({ username: 'del_d', email: 'del_d@example.com' });
      await joinTopic(author, 'insight');
      const { commentId } = await seedPostAndComment(author, 'insight');

      const res = await withRealTopicGate(() =>
        request(app)
          .delete(`/api/v1/comments/${commentId}`)
          .set('x-csrf-token', author.csrfToken)
          .set('Cookie', `${author.token}; csrf-token=${author.csrfToken}`),
      );

      expect(res.statusCode).toBe(200);
      expect(await Comment.findById(commentId)).toBeNull();
    });

    it('C — topic client diverso da quello del post → 403, commento invariato', async () => {
      const author = await createUserAndLogin({ username: 'del_c', email: 'del_c@example.com' });
      // Membro SOLO del topic sbagliato: un topic diverso non deve autorizzare.
      await joinTopic(author, 'geopolitica');
      const { commentId } = await seedPostAndComment(author, 'insight');

      const res = await withRealTopicGate(() =>
        request(app)
          .delete(`/api/v1/comments/${commentId}?topic=geopolitica`)
          .set('x-csrf-token', author.csrfToken)
          .set('Cookie', `${author.token}; csrf-token=${author.csrfToken}`),
      );

      expect(res.statusCode).toBe(403);
      expect(await Comment.findById(commentId)).not.toBeNull();
    });

    it('B — un non-autore (membro del topic) non può eliminare: 403 e documento invariato', async () => {
      const author = await createUserAndLogin({
        username: 'del_b_a',
        email: 'del_b_a@example.com',
      });
      const intruder = await createUserAndLogin({
        username: 'del_b_i',
        email: 'del_b_i@example.com',
      });
      await joinTopic(author, 'insight');
      await joinTopic(intruder, 'insight');
      const { commentId } = await seedPostAndComment(author, 'insight');

      const res = await withRealTopicGate(() =>
        request(app)
          .delete(`/api/v1/comments/${commentId}`)
          .set('x-csrf-token', intruder.csrfToken)
          .set('Cookie', `${intruder.token}; csrf-token=${intruder.csrfToken}`),
      );

      expect(res.statusCode).toBe(403);
      const still = await Comment.findById(commentId);
      expect(still).not.toBeNull();
      expect(still.content).toBe('Commento da eliminare');
    });

    it('G — autore non membro del topic → 403 NOT_MEMBER, commento invariato', async () => {
      const author = await createUserAndLogin({ username: 'del_g', email: 'del_g@example.com' });
      // Nessuna join: l'autore non è membro del topic del proprio commento.
      const { commentId } = await seedPostAndComment(author, 'insight');

      const res = await withRealTopicGate(() =>
        request(app)
          .delete(`/api/v1/comments/${commentId}`)
          .set('x-csrf-token', author.csrfToken)
          .set('Cookie', `${author.token}; csrf-token=${author.csrfToken}`),
      );

      expect(res.statusCode).toBe(403);
      expect(res.body?.code).toBe('NOT_MEMBER');
      expect(await Comment.findById(commentId)).not.toBeNull();
    });

    it('F — nessuna eccezione admin sulla route utente: 403 per commento altrui', async () => {
      const author = await createUserAndLogin({
        username: 'del_f_a',
        email: 'del_f_a@example.com',
      });
      const admin = await createUserAndLogin({
        username: 'del_f_admin',
        email: 'del_f_admin@example.com',
      });
      await User.updateOne({ _id: admin.userId }, { $set: { role: 'admin' } });
      await joinTopic(author, 'insight');
      await joinTopic(admin, 'insight');
      const { commentId } = await seedPostAndComment(author, 'insight');

      const res = await withRealTopicGate(() =>
        request(app)
          .delete(`/api/v1/comments/${commentId}`)
          .set('x-csrf-token', admin.csrfToken)
          .set('Cookie', `${admin.token}; csrf-token=${admin.csrfToken}`),
      );

      expect(res.statusCode).toBe(403);
      expect(await Comment.findById(commentId)).not.toBeNull();
    });

    it('E — id malformato → 400; commento inesistente → 404', async () => {
      const author = await createUserAndLogin({ username: 'del_e', email: 'del_e@example.com' });

      const malformed = await withRealTopicGate(() =>
        request(app)
          .delete('/api/v1/comments/not-an-object-id')
          .set('x-csrf-token', author.csrfToken)
          .set('Cookie', `${author.token}; csrf-token=${author.csrfToken}`),
      );
      expect(malformed.statusCode).toBe(400);
      expect(malformed.body?.code).toBe('VALIDATION_ERROR');

      const missing = await withRealTopicGate(() =>
        request(app)
          .delete('/api/v1/comments/6623ad9f5f16ab39c0ff0001')
          .set('x-csrf-token', author.csrfToken)
          .set('Cookie', `${author.token}; csrf-token=${author.csrfToken}`),
      );
      expect(missing.statusCode).toBe(404);
      expect(missing.body?.code).toBe('NOT_FOUND');
    });
  });

  afterAll(async () => {});
});
