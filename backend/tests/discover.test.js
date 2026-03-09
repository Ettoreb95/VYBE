/**
 * @jest-environment node
 */
import request from 'supertest';
import { app } from '../socket.js';
import { createUserAndLogin } from './helpers.js';
import User from '../models/user.model.js';
import mongoose from 'mongoose';
import { describe, it, expect, beforeEach } from '@jest/globals';

describe('Discover Users Endpoint', () => {
    let authToken;
    let myUserId;
    let user1, user2, user3, user4;

    beforeEach(async () => {
        // 1. Create logged in user
        const authData = await createUserAndLogin({
            username: 'myself',
            email: 'me@example.com',
            password: 'Password123!'
        });
        authToken = authData.token;
        myUserId = authData.userId;

        // 2. Create other users
        user1 = await User.create({
            username: 'user1',
            email: 'user1@example.com',
            password: 'Password123!',
            name: 'User One',
            followers: []
        });

        user2 = await User.create({
            username: 'user2',
            email: 'user2@example.com',
            password: 'Password123!',
            name: 'User Two',
            followers: [new mongoose.Types.ObjectId()] // 1 follower
        });

        user3 = await User.create({
            username: 'user3',
            email: 'user3@example.com',
            password: 'Password123!',
            name: 'User Three',
            followers: [new mongoose.Types.ObjectId(), new mongoose.Types.ObjectId()] // 2 followers
        });

        user4 = await User.create({
            username: 'user4',
            email: 'user4@example.com',
            password: 'Password123!',
            name: 'User Four',
            followers: [myUserId] // Followed by me (conceptually, though here it just says I am a follower)
        });
        
        // Update my user to follow user4
        await User.findByIdAndUpdate(myUserId, {
            $push: { following: user4._id }
        });
    });

    it('should return 401 if not authenticated', async () => {
        const res = await request(app).get('/api/v1/user/discover');
        expect(res.statusCode).toBe(401);
    });

    it('should return users sorted by popularity excluding self and followed users', async () => {
        const res = await request(app)
            .get('/api/v1/user/discover')
            .set('Cookie', authToken);

        expect(res.statusCode).toBe(200);
        expect(res.body.success).toBe(true);
        
        const users = res.body.users;
        
        // Should exclude 'me'
        const meInList = users.find(u => u._id === myUserId);
        expect(meInList).toBeUndefined();

        // Should exclude 'user4' (followed)
        const user4InList = users.find(u => u._id === user4._id.toString());
        expect(user4InList).toBeUndefined();

        // Should include user3, user2, user1
        expect(users).toHaveLength(3);

        // Should be sorted by followers count descending
        expect(users[0].username).toBe('user3'); // 2 followers
        expect(users[1].username).toBe('user2'); // 1 follower
        expect(users[2].username).toBe('user1'); // 0 followers
    });

    it('should support pagination', async () => {
        // limit=2, page=1 -> should get user3, user2
        const res1 = await request(app)
            .get('/api/v1/user/discover?page=1&limit=2')
            .set('Cookie', authToken);

        expect(res1.statusCode).toBe(200);
        expect(res1.body.users).toHaveLength(2);
        expect(res1.body.users[0].username).toBe('user3');
        expect(res1.body.users[1].username).toBe('user2');
        expect(res1.body.hasMore).toBe(true);

        // limit=2, page=2 -> should get user1
        const res2 = await request(app)
            .get('/api/v1/user/discover?page=2&limit=2')
            .set('Cookie', authToken);

        expect(res2.statusCode).toBe(200);
        expect(res2.body.users).toHaveLength(1);
        expect(res2.body.users[0].username).toBe('user1');
        expect(res2.body.hasMore).toBe(false);
    });
});
