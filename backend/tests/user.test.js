import request from 'supertest';
import { app } from '../socket.js';
import { createUserAndLogin } from './helpers.js';
import { describe, it, expect, beforeEach } from '@jest/globals';

describe('User Endpoints', () => {
    let authToken;
    let userId;

    beforeEach(async () => {
        const authData = await createUserAndLogin();
        authToken = authData.token;
        userId = authData.userId;
    });

    describe('GET /api/user/settings', () => {
        it('should return default settings', async () => {
            const res = await request(app)
                .get('/api/user/settings')
                .set('Cookie', authToken);

            expect(res.statusCode).toBe(200);
            expect(res.body.settings).toHaveProperty('privacySettings');
            expect(res.body.settings).toHaveProperty('notificationSettings');
        });
    });

    describe('POST /api/user/settings', () => {
        it('should update user settings', async () => {
            const newSettings = {
                uiPrefs: { darkMode: 'On' }
            };

            const res = await request(app)
                .post('/api/user/settings')
                .set('Cookie', authToken)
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
                .post(`/api/user/follow/${otherUserId}`)
                .set('Cookie', authToken);

            expect(res.statusCode).toBe(200);
            expect(res.body.success).toBe(true);

            // Verify following list
            const profileRes = await request(app)
                .get(`/api/user/targetuser`)
                .set('Cookie', authToken);
            
            expect(profileRes.body.isFollowing).toBe(true);
        });

        it('should unfollow a user', async () => {
            // Follow first
            await request(app)
                .post(`/api/user/follow/${otherUserId}`)
                .set('Cookie', authToken);

            // Unfollow
            const res = await request(app)
                .post(`/api/user/unfollow/${otherUserId}`)
                .set('Cookie', authToken);

            expect(res.statusCode).toBe(200);
            expect(res.body.success).toBe(true);

            // Verify not following
            const profileRes = await request(app)
                .get(`/api/user/targetuser`)
                .set('Cookie', authToken);
            
            expect(profileRes.body.isFollowing).toBe(false);
        });
    });
});
