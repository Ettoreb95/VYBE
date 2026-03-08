import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import request from 'supertest';
import { v2 as cloudinary } from 'cloudinary';
import { app } from '../socket.js';
import { createUserAndLogin } from './helpers.js';

describe('Post Endpoints', () => {
    let authToken;
    let userId;

    beforeEach(async () => {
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
                .set('Cookie', authToken)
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
            // Spy on Cloudinary uploader
            const uploadSpy = jest.spyOn(cloudinary.uploader, 'upload').mockResolvedValue({
                secure_url: 'http://res.cloudinary.com/demo/image/upload/sample.jpg',
                resource_type: 'image'
            });

            // Simulate file upload
            const buffer = Buffer.from('fake image data');
            
            const res = await request(app)
                .post('/api/posts/create')
                .set('Cookie', authToken)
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
    });

    describe('GET /api/posts/feed', () => {
        it('should return paginated posts', async () => {
            // Create a post first
            await request(app)
                .post('/api/posts/create')
                .set('Cookie', authToken)
                .send({ content: 'Feed post 1' });

            const res = await request(app)
                .get('/api/posts/feed')
                .set('Cookie', authToken);

            expect(res.statusCode).toBe(200);
            expect(res.body.posts).toHaveLength(1);
            expect(res.body.posts[0].content).toBe('Feed post 1');
        });

        it('should filter posts by username', async () => {
            // Create another user
            const otherUser = await createUserAndLogin({
                username: 'otheruser',
                email: 'other@example.com',
                password: 'Password123!'
            });

            // Post by main user
            await request(app)
                .post('/api/posts/create')
                .set('Cookie', authToken)
                .send({ content: 'Main user post' });

            // Post by other user
            await request(app)
                .post('/api/posts/create')
                .set('Cookie', otherUser.token)
                .send({ content: 'Other user post' });

            // Fetch main user posts
            const res = await request(app)
                .get('/api/posts/feed?username=testuser_helper')
                .set('Cookie', authToken);

            expect(res.statusCode).toBe(200);
            expect(res.body.posts).toHaveLength(1);
            expect(res.body.posts[0].content).toBe('Main user post');
        });
    });

    describe('PUT /api/posts/:id/like', () => {
        it('should toggle like on a post', async () => {
            // Create post
            const createRes = await request(app)
                .post('/api/posts/create')
                .set('Cookie', authToken)
                .send({ content: 'Likeable post' });
            
            const postId = createRes.body.post._id;

            // First like
            const likeRes = await request(app)
                .put(`/api/posts/${postId}/like`)
                .set('Cookie', authToken);
            
            expect(likeRes.statusCode).toBe(200);
            
            // Handle populated likes or ID array
            const likeIds = likeRes.body.likes.map(u => u._id ? u._id.toString() : u.toString());
            expect(likeIds).toContain(userId);

            // Unlike (toggle)
            const unlikeRes = await request(app)
                .put(`/api/posts/${postId}/like`)
                .set('Cookie', authToken);
            
            expect(unlikeRes.statusCode).toBe(200);
            const unlikeIds = unlikeRes.body.likes.map(u => u._id ? u._id.toString() : u.toString());
            expect(unlikeIds).not.toContain(userId);
        });
    });
});
