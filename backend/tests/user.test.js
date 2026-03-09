/**
 * @jest-environment node
 */
import request from 'supertest';
import { app } from '../socket.js';
import { createUserAndLogin, getCsrfToken } from './helpers.js';
import { describe, it, expect, beforeEach } from '@jest/globals';

describe('User Endpoints', () => {
    let authToken;
    let userId;
    let csrfToken;

    beforeEach(async () => {
        csrfToken = await getCsrfToken(app);
        const authData = await createUserAndLogin();
        authToken = authData.token;
        userId = authData.userId;
    });

    describe('GET /api/v1/user/settings', () => {
        it('should return default settings', async () => {
            const res = await request(app)
                .get('/api/v1/user/settings')
                .set('Cookie', authToken);

            expect(res.statusCode).toBe(200);
            expect(res.body.settings).toHaveProperty('privacySettings');
            expect(res.body.settings).toHaveProperty('notificationSettings');
        });
        it('should reject unauthenticated', async () => {
            const res = await request(app).get('/api/v1/user/settings');
            expect([401, 308]).toContain(res.statusCode);
        });
    });

    describe('POST /api/v1/user/settings', () => {
        it('should update user settings', async () => {
            const newSettings = {
                uiPrefs: { darkMode: 'On' }
            };

            const res = await request(app)
                .post('/api/v1/user/settings')
                .set('x-csrf-token', csrfToken)
                .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
                .send(newSettings);

            expect(res.statusCode).toBe(200);
            expect(res.body.settings.uiPrefs.darkMode).toBe('On');
        });
    });

    describe('Follow System', () => {
        let otherUserId;
        let otherUserToken;

        beforeEach(async () => {
            const otherUser = await createUserAndLogin({
                username: 'targetuser',
                email: 'target@example.com',
                password: 'Password123!'
            });
            otherUserId = otherUser.userId;
            otherUserToken = otherUser.token;
        });

        it('should follow a user', async () => {
            const res = await request(app)
                .post(`/api/v1/user/follow/${otherUserId}`)
                .set('x-csrf-token', csrfToken)
                .set('Cookie', `${authToken}; csrf-token=${csrfToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body.success).toBe(true);

            const profileRes = await request(app)
                .get(`/api/v1/user/targetuser`)
                .set('Cookie', authToken);
            
            expect(profileRes.body.isFollowing).toBe(true);
        });

        it('should unfollow a user', async () => {
            await request(app)
                .post(`/api/v1/user/follow/${otherUserId}`)
                .set('x-csrf-token', csrfToken)
                .set('Cookie', `${authToken}; csrf-token=${csrfToken}`);

            const res = await request(app)
                .post(`/api/v1/user/unfollow/${otherUserId}`)
                .set('x-csrf-token', csrfToken)
                .set('Cookie', `${authToken}; csrf-token=${csrfToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body.success).toBe(true);

            const profileRes = await request(app)
                .get(`/api/v1/user/targetuser`)
                .set('Cookie', authToken);
            
            expect(profileRes.body.isFollowing).toBe(false);
        });
    });

    describe('Profile & Search', () => {
        it('should return user profile', async () => {
            const res = await request(app)
                .get('/api/v1/user/testuser_helper')
                .set('Cookie', authToken);
            expect(res.statusCode).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.user).toHaveProperty('username', 'testuser_helper');
        });

        it('should search users by query', async () => {
            const res = await request(app)
                .get('/api/v1/user/search?q=test')
                .set('Cookie', authToken);
            expect(res.statusCode).toBe(200);
            expect(Array.isArray(res.body.users)).toBe(true);
        });

        it('should return 400 if query missing', async () => {
            const res = await request(app)
                .get('/api/v1/user/search')
                .set('Cookie', authToken);
            expect(res.statusCode).toBe(400);
        });
    });

    describe('Edge Cases', () => {
        it('private profile still accessible (current behavior)', async () => {
            const update = await request(app)
                .post('/api/v1/user/settings')
                .set('x-csrf-token', csrfToken)
                .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
                .send({ privacySettings: { accountVisibility: 'Private' } });
            expect(update.statusCode).toBe(200);
            const profile = await request(app)
                .get('/api/v1/user/testuser_helper')
                .set('Cookie', authToken);
            expect(profile.statusCode).toBe(200);
        });
    });
});
