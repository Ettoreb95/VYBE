/**
 * @jest-environment node
 */
import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import request from 'supertest';
import { app } from '../socket.js';
import { ensureFixtures, TEST_IMAGE_PATH } from './fixtures/index.js';
import * as mediaQueueModule from '../queues/mediaUploadQueue.js';
import { getCsrfToken, createUserAndLogin } from './helpers.js';

describe('Media Upload Queue (async)', () => {
  let authCookie;
  let csrfToken;
  let authToken;
  let restoreEnv;

  beforeEach(async () => {
    // Enable async upload for these tests
    restoreEnv = process.env.ASYNC_UPLOAD;
    process.env.ASYNC_UPLOAD = 'true';
    ensureFixtures();
    // Usa helper standard per creare utente e login (ritorna token formattato)
    const auth = await createUserAndLogin(
      {
        username: 'async_user',
        email: 'async_user@example.com',
        password: 'Password123!',
        name: 'Async',
        surname: 'User',
      },
      { server: app },
    );
    authToken = auth.token;
    authCookie = auth.rawSetCookie;
    // CSRF da endpoint dedicato
    csrfToken = auth.csrfToken || (await getCsrfToken(app));
  });

  afterEach(() => {
    jest.restoreAllMocks();
    process.env.ASYNC_UPLOAD = restoreEnv;
  });

  it('POST /api/v1/posts/create enqueues media upload and returns 202', async () => {
    const addSpy = jest
      .spyOn(mediaQueueModule.mediaUploadQueue, 'add')
      .mockResolvedValue({ id: 'job-123' });

    const res = await request(app)
      .post('/api/v1/posts/create')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
      .field('content', 'Async upload post')
      .attach('file', TEST_IMAGE_PATH);

    expect(res.statusCode).toBe(202);
    expect(res.body.success).toBe(true);
    expect(res.body.status).toBe('processing');
    expect(res.body.jobId).toBe('job-123');
    expect(res.body.postId).toBeDefined();
    expect(addSpy).toHaveBeenCalledTimes(1);
    const [, data, opts] = addSpy.mock.calls[0];
    expect(data).toHaveProperty('fileBuffer');
    expect(typeof data.fileBuffer).toBe('string'); // base64 serialized
    expect(opts).toMatchObject({
      attempts: 3,
      backoff: { type: 'exponential', delay: 2000 },
    });
  });

  it('GET /api/v1/posts/:id/upload-status returns job state', async () => {
    // First, create an async post to get an id
    jest.spyOn(mediaQueueModule.mediaUploadQueue, 'add').mockResolvedValue({ id: 'job-xyz' });
    const create = await request(app)
      .post('/api/v1/posts/create')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
      .field('content', 'Status check post')
      .attach('file', TEST_IMAGE_PATH);
    expect(create.statusCode).toBe(202);
    const postId = create.body.postId;

    // Mock queue.getJob to return a fake BullMQ job
    jest.spyOn(mediaQueueModule.mediaUploadQueue, 'getJob').mockResolvedValue({
      id: postId,
      getState: async () => 'waiting',
    });

    const statusRes = await request(app)
      .get(`/api/v1/posts/${postId}/upload-status`)
      .set('Cookie', authCookie);

    expect(statusRes.statusCode).toBe(200);
    expect(statusRes.body).toMatchObject({ success: true, status: 'waiting', postId });
  });
});
