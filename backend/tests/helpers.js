import request from 'supertest';
import { app } from '../socket.js';

export const getCsrfToken = async (app) => {
    const res = await request(app).get('/api/v1/auth/csrf-token');
    
    // Debug info if status is not 200
    if (res.status !== 200) {
        console.error('getCsrfToken failed:', res.status, res.body);
    }

    // Try reading from cookie first
    const cookies = res.headers['set-cookie'];
    const cookie = cookies?.find(c => c.startsWith('csrf-token='));
    let tokenFromCookie = null;
    if (cookie) {
        tokenFromCookie = decodeURIComponent(cookie.split(';')[0].split('=')[1]);
    }
    
    // Fallback to body
    const token = tokenFromCookie || res.body?.data?.token || res.body?.csrfToken;
    
    if (!token) {
        console.error('getCsrfToken returned undefined. Response:', res.body, 'Headers:', res.headers);
        // We throw here to fail fast and give visibility
        throw new Error('Failed to retrieve CSRF token');
    }

    return token;
};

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
    const csrf = await getCsrfToken(app);

    // Signup
    const signupRes = await request(app)
        .post('/api/v1/auth/signup')
        .set('x-csrf-token', csrf)
        .set('Cookie', `csrf-token=${csrf}`)
        .send(userData);

    if (signupRes.status !== 201) {
        // If user already exists (400), we proceed to login
        if (signupRes.status !== 400) {
             throw new Error('Signup failed: ' + JSON.stringify(signupRes.body));
        }
    }
    
    // Signin
    const res = await request(app)
        .post('/api/v1/auth/signin')
        .set('x-csrf-token', csrf)
        .set('Cookie', `csrf-token=${csrf}`)
        .send({
            email: userData.email,
            password: userData.password
        });

    // Extract cookie
    const cookies = res.headers['set-cookie'];
    // We want the jwt token. It's usually the one starting with 'token='
    // But cookies is an array.
    const token = cookies ? cookies.find(c => c.startsWith('token=')) : null;
    
    if (!res.body.user) {
        throw new Error('Login failed: ' + JSON.stringify(res.body));
    }
    
    const userId = res.body.user._id;

    return { token, userId, userData, csrfToken: csrf };
};
