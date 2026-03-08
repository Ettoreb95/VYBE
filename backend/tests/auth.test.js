import request from 'supertest';
import { app } from '../socket.js'; // Importiamo app configurata da setup.js
import { describe, it, expect } from '@jest/globals';

describe('Auth Endpoints', () => {
    
    const validUser = {
        username: 'testuser',
        email: 'test@example.com',
        password: 'Password123!',
        name: 'Test',
        surname: 'User',
        age: 25,
        country: 'IT',
        sex: 'M'
    };

    describe('POST /api/auth/signup', () => {
        it('should create a new user with valid data (201)', async () => {
            const res = await request(app)
                .post('/api/auth/signup')
                .send(validUser);
            
            expect(res.statusCode).toBe(201);
            expect(res.body.success).toBe(true);
            expect(res.body.user).toHaveProperty('username', validUser.username);
            expect(res.body.user).toHaveProperty('email', validUser.email);
            // Non deve ritornare la password
            expect(res.body.user).not.toHaveProperty('password');
        });

        it('should return 400 if email is already in use', async () => {
            // Primo signup
            await request(app).post('/api/auth/signup').send(validUser);

            // Secondo signup con stessa email
            const res = await request(app)
                .post('/api/auth/signup')
                .send(validUser);

            expect(res.statusCode).toBe(400);
            expect(res.body.success).toBe(false);
            expect(res.body.message).toMatch(/Email già registrata/i);
        });

        it('should return 400 if password is too short (< 8 chars)', async () => {
            const shortPassUser = { ...validUser, password: '123' };
            const res = await request(app)
                .post('/api/auth/signup')
                .send(shortPassUser);

            expect(res.statusCode).toBe(400);
            expect(res.body.success).toBe(false);
            expect(res.body.code).toBe('VALIDATION_ERROR');
        });
    });

    describe('POST /api/auth/signin', () => {
        it('should login successfully with valid credentials (200)', async () => {
            // Setup: crea utente
            await request(app).post('/api/auth/signup').send(validUser);

            const res = await request(app)
                .post('/api/auth/signin')
                .send({
                    email: validUser.email,
                    password: validUser.password
                });

            expect(res.statusCode).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.user).toHaveProperty('_id');
            expect(res.body.user.username).toBe(validUser.username);
            
            // Verifica cookie httpOnly
            const cookies = res.headers['set-cookie'];
            expect(cookies).toBeDefined();
            expect(cookies[0]).toMatch(/token=/);
            expect(cookies[0]).toMatch(/HttpOnly/);
        });

        it('should return 400 with invalid password', async () => {
            // Setup: crea utente
            await request(app).post('/api/auth/signup').send(validUser);

            const res = await request(app)
                .post('/api/auth/signin')
                .send({
                    email: validUser.email,
                    password: 'WrongPassword1!'
                });

            expect(res.statusCode).toBe(400);
            expect(res.body.success).toBe(false);
            expect(res.body.message).toMatch(/Invalid credentials/i);
        });
    });
});
