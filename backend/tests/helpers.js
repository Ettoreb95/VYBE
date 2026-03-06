import request from 'supertest';
import { app } from '../socket.js';

export const createUserAndLogin = async (customData = {}) => {
    const defaultData = {
        username: 'testuser_helper',
        email: 'test_helper@example.com',
        password: 'Password123!',
        name: 'Test',
        surname: 'Helper',
        age: 25,
        country: 'IT',
        sex: 'M'
    };
    
    const userData = { ...defaultData, ...customData };

    // Signup
    const signupRes = await request(app).post('/api/auth/signup').send(userData);
    if (signupRes.status !== 201) {
        throw new Error('Signup failed: ' + JSON.stringify(signupRes.body));
    }
    
    // Signin
    const res = await request(app).post('/api/auth/signin').send({
        email: userData.email,
        password: userData.password
    });

    // Extract cookie
    const cookies = res.headers['set-cookie'];
    const token = cookies ? cookies[0] : null;
    
    if (!res.body.user) {
        throw new Error('Login failed: ' + JSON.stringify(res.body));
    }
    
    const userId = res.body.user._id;

    return { token, userId, userData };
};
