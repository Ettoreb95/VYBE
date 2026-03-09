import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import request from 'supertest';
import { v2 as cloudinary } from 'cloudinary';
import { app } from '../socket.js';
import { createUserAndLogin } from './helpers.js';

describe('Post Endpoints', () => {
    let authToken;
    let userId;
    let csrfToken;

    beforeEach(async () => {
        const csrf = await request(app).get('/api/auth/csrf-token');
        csrfToken = csrf.body?.data?.token;
        const authData = await createUserAndLogin();
        authToken = authData.token;
        userId = authData.userId;
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    describe('POST /api/posts/create', () => {
        it('should create a new post with text content', async () => {
            const res = await request(app)
                .post('/api/posts/create')
                .set('x-csrf-token', csrfToken)
                .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
                .send({
                    content: 'This is a test post',
                    topic: 'general'
                });

            expect(res.statusCode).toBe(201);
            expect(res.body.success).toBe(true);
            expect(res.body.post.content).toBe('This is a test post');
            expect(res.body.post.author).toBeDefined();
        });

        it('should create a new post with media (mocked Cloudinary)', async () => {
            const uploadSpy = jest.spyOn(cloudinary.uploader, 'upload').mockResolvedValue({
                secure_url: 'http://res.cloudinary.com/demo/image/upload/sample.jpg',
                resource_type: 'image'
            });

            const buffer = Buffer.from('fake image data');
            
            const res = await request(app)
                .post('/api/posts/create')
                .set('x-csrf-token', csrfToken)
                .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
                .field('content', 'Post with image')
                .attach('file', buffer, 'test_image.jpg');

            if (res.statusCode !== 201) {
                console.log('Error details:', res.body);
            }

            expect(res.statusCode).toBe(201);
            expect(res.body.post.mediaUrl).toBe('http://res.cloudinary.com/demo/image/upload/sample.jpg');
            expect(res.body.post.mediaType).toBe('image');
            
            expect(uploadSpy).toHaveBeenCalled();
        });

        it('should return 400 for missing content and media', async () => {
            const res = await request(app)
                .post('/api/posts/create')
                .set('x-csrf-token', csrfToken)
                .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
                .send({});
            expect(res.statusCode).toBe(400);
        });
    });

    describe('GET /api/posts/feed', () => {
        it('should return paginated posts', async () => {
            await request(app)
                .post('/api/posts/create')
                .set('x-csrf-token', csrfToken)
                .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
                .send({ content: 'Feed post 1' });

            const res = await request(app)
                .get('/api/posts/feed')
                .set('Cookie', authToken);

            expect(res.statusCode).toBe(200);
            expect(res.body.posts).toHaveLength(1);
            expect(res.body.posts[0].content).toBe('Feed post 1');
        });

        it('should filter posts by username', async () => {
            const otherUser = await createUserAndLogin({
                username: 'otheruser',
                email: 'other@example.com',
                password: 'Password123!'
            });

            await request(app)
                .post('/api/posts/create')
                .set('x-csrf-token', csrfToken)
                .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
                .send({ content: 'Main user post' });

            await request(app)
                .post('/api/posts/create')
                .set('x-csrf-token', csrfToken)
                .set('Cookie', `${otherUser.token}; csrf-token=${csrfToken}`)
                .send({ content: 'Other user post' });

            const res = await request(app)
                .get('/api/posts/feed?username=testuser_helper')
                .set('Cookie', authToken);

            expect(res.statusCode).toBe(200);
            expect(res.body.posts).toHaveLength(1);
            expect(res.body.posts[0].content).toBe('Main user post');
        });

        it('non-auth should be rejected', async () => {
            const res = await request(app).get('/api/posts/feed');
            expect([401, 308]).toContain(res.statusCode);
        });
    });

    describe('PUT /api/posts/:id/like', () => {
        it('should toggle like on a post', async () => {
            const createRes = await request(app)
                .post('/api/posts/create')
                .set('x-csrf-token', csrfToken)
                .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
                .send({ content: 'Likeable post' });
            
            const postId = createRes.body.post._id;

            const likeRes = await request(app)
                .put(`/api/posts/${postId}/like`)
                .set('x-csrf-token', csrfToken)
                .set('Cookie', `${authToken}; csrf-token=${csrfToken}`);
            
            expect(likeRes.statusCode).toBe(200);
            
            const likeIds = likeRes.body.likes.map(u => u._id ? u._id.toString() : u.toString());
            expect(likeIds).toContain(userId);

            const unlikeRes = await request(app)
                .put(`/api/posts/${postId}/like`)
                .set('x-csrf-token', csrfToken)
                .set('Cookie', `${authToken}; csrf-token=${csrfToken}`);
            
            expect(unlikeRes.statusCode).toBe(200);
            const unlikeIds = unlikeRes.body.likes.map(u => u._id ? u._id.toString() : u.toString());
            expect(unlikeIds).not.toContain(userId);
        });
    });

    describe('Comments', () => {
        it('should create and list comments for a post', async () => {
            const createPost = await request(app)
                .post('/api/posts/create')
                .set('x-csrf-token', csrfToken)
                .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
                .send({ content: 'Post for comments' });
            const postId = createPost.body.post._id;
            const createComment = await request(app)
                .post('/api/comments/create')
                .set('x-csrf-token', csrfToken)
                .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
                .send({ content: 'Nice post', postId });
            expect(createComment.statusCode).toBe(201);
            const list = await request(app)
                .get(`/api/comments/${postId}`)
                .set('Cookie', authToken);
            expect(list.statusCode).toBe(200);
            expect(list.body.comments.length).toBe(1);
            expect(list.body.comments[0].content).toBe('Nice post');
        });
    });

    describe('Edge Cases', () => {
        it('private profile still returns feed items (current behavior)', async () => {
            const update = await request(app)
                .post('/api/user/settings')
                .set('x-csrf-token', csrfToken)
                .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
                .send({ privacySettings: { accountVisibility: 'Private' } });
            expect(update.statusCode).toBe(200);
            await request(app)
                .post('/api/posts/create')
                .set('x-csrf-token', csrfToken)
                .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
                .send({ content: 'Private account post' });
            const feed = await request(app)
                .get('/api/posts/feed')
                .set('Cookie', authToken);
            expect(feed.statusCode).toBe(200);
            expect(feed.body.posts.length).toBeGreaterThan(0);
        });
    });
});
