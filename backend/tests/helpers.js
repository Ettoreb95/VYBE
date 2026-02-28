import request from 'supertest';
import { app } from '../socket.js';

export const createUserAndLogin = async (userData = {
    username: 'testuser_helper',
    email: 'test_helper@example.com',
    password: 'Password123!'
}) => {
    // Signup
    await request(app).post('/api/auth/signup').send(userData);
    
    // Signin
    const res = await request(app).post('/api/auth/signin').send({
        email: userData.email,
        password: userData.password
    });

    // Extract cookie
    const cookies = res.headers['set-cookie'];
    const token = cookies ? cookies[0] : null;
    const userId = res.body.user._id;

    return { token, userId, userData };
};
