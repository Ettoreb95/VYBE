import request from 'supertest';
import { app } from '../socket.js';
import User from '../models/user.model.js';
import { describe, it, expect, beforeEach } from '@jest/globals';
import bcrypt from 'bcryptjs';

describe('Password Reset Flow', () => {
    let userEmail = 'reset_test@example.com';
    let userPassword = 'OldPassword123!';
    let userId;

    beforeEach(async () => {
        // Clean up and create a fresh user
        await User.deleteMany({});
        
        const hashedPassword = await bcrypt.hash(userPassword, 10);
        const user = await User.create({
            username: 'reset_user',
            email: userEmail,
            password: hashedPassword
        });
        userId = user._id;
    });

    describe('POST /api/auth/request-reset', () => {
        it('should generate OTP and return it in dev/test env', async () => {
            const res = await request(app)
                .post('/api/auth/request-reset')
                .send({ email: userEmail });

            expect(res.statusCode).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.debugOtp).toBeDefined(); // Should be present in test env
            expect(res.body.debugOtp).toMatch(/^\d{6}$/);

            // Verify DB update
            const updatedUser = await User.findById(userId);
            expect(updatedUser.resetOtp).toBeDefined();
            expect(updatedUser.resetOtpExpires).toBeDefined();
        });

        it('should return 200 even if email not found (security)', async () => {
            const res = await request(app)
                .post('/api/auth/request-reset')
                .send({ email: 'nonexistent@example.com' });

            expect(res.statusCode).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.debugOtp).toBeUndefined(); // No OTP for non-existent user
        });
    });

    describe('POST /api/auth/confirm-reset', () => {
        it('should reset password with valid OTP', async () => {
            // 1. Request Reset
            const reqRes = await request(app)
                .post('/api/auth/request-reset')
                .send({ email: userEmail });
            
            const otp = reqRes.body.debugOtp;
            const newPassword = 'NewPassword123!';

            // 2. Confirm Reset
            const confirmRes = await request(app)
                .post('/api/auth/confirm-reset')
                .send({
                    email: userEmail,
                    otp: otp,
                    newPassword: newPassword
                });

            expect(confirmRes.statusCode).toBe(200);
            expect(confirmRes.body.success).toBe(true);

            // 3. Verify login with new password
            const loginRes = await request(app)
                .post('/api/auth/signin')
                .send({
                    email: userEmail,
                    password: newPassword
                });
            
            expect(loginRes.statusCode).toBe(200);
            expect(loginRes.body.success).toBe(true);

            // 4. Verify OTP fields cleared
            const updatedUser = await User.findById(userId);
            expect(updatedUser.resetOtp).toBeUndefined();
            expect(updatedUser.resetOtpExpires).toBeUndefined();
        });

        it('should fail with invalid OTP', async () => {
            // 1. Request Reset
            await request(app)
                .post('/api/auth/request-reset')
                .send({ email: userEmail });
            
            // 2. Confirm with wrong OTP
            const res = await request(app)
                .post('/api/auth/confirm-reset')
                .send({
                    email: userEmail,
                    otp: '000000',
                    newPassword: 'NewPassword123!'
                });

            expect(res.statusCode).toBe(400);
            expect(res.body.message).toMatch(/Invalid reset code/i); // Matches "INVALID_OTP" usually mapped to message
        });

        it('should fail with expired OTP', async () => {
            // 1. Request Reset
            const reqRes = await request(app)
                .post('/api/auth/request-reset')
                .send({ email: userEmail });
            
            const otp = reqRes.body.debugOtp;

            // 2. Manually expire OTP in DB
            await User.findByIdAndUpdate(userId, {
                resetOtpExpires: Date.now() - 1000 // Expired 1s ago
            });

            // 3. Confirm
            const res = await request(app)
                .post('/api/auth/confirm-reset')
                .send({
                    email: userEmail,
                    otp: otp,
                    newPassword: 'NewPassword123!'
                });

            expect(res.statusCode).toBe(400);
            expect(res.body.message).toMatch(/Reset code expired/i);
        });

        it('should fail if user not found', async () => {
            const res = await request(app)
                .post('/api/auth/confirm-reset')
                .send({
                    email: 'nonexistent@example.com',
                    otp: '123456',
                    newPassword: 'NewPassword123!'
                });

            expect(res.statusCode).toBe(404);
            expect(res.body.message).toMatch(/User not found/i);
        });
    });
});
