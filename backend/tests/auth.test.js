/**
 * @jest-environment node
 */
import request from 'supertest';
import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { app } from '../socket.js';
import QRCode from 'qrcode';
import speakeasy from 'speakeasy';
import { getCsrfToken } from './helpers.js';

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

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('POST /api/v1/auth/signup', () => {
    it('crea un nuovo utente con dati validi', async () => {
      const csrf = await getCsrfToken(app);
      const res = await request(app)
        .post('/api/v1/auth/signup')
        .set('x-csrf-token', csrf)
        .set('Cookie', `csrf-token=${csrf}`)
        .send(validUser);
      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.user).toHaveProperty('username', validUser.username);
      expect(res.body.user).toHaveProperty('email', validUser.email);
      expect(res.body.user).not.toHaveProperty('password');
    });

    it('400 se email già in uso', async () => {
      const csrf1 = await getCsrfToken(app);
      await request(app)
        .post('/api/v1/auth/signup')
        .set('x-csrf-token', csrf1)
        .set('Cookie', `csrf-token=${csrf1}`)
        .send(validUser);
      const csrf2 = await getCsrfToken(app);
      const res = await request(app)
        .post('/api/v1/auth/signup')
        .set('x-csrf-token', csrf2)
        .set('Cookie', `csrf-token=${csrf2}`)
        .send(validUser);
      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('400 se password troppo corta', async () => {
      const csrf = await getCsrfToken(app);
      const res = await request(app)
        .post('/api/v1/auth/signup')
        .set('x-csrf-token', csrf)
        .set('Cookie', `csrf-token=${csrf}`)
        .send({ ...validUser, password: '123' });
      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/v1/auth/signin', () => {
    it('login con credenziali valide', async () => {
      const csrf1 = await getCsrfToken(app);
      await request(app)
        .post('/api/v1/auth/signup')
        .set('x-csrf-token', csrf1)
        .set('Cookie', `csrf-token=${csrf1}`)
        .send(validUser);
      const csrf2 = await getCsrfToken(app);
      const res = await request(app)
        .post('/api/v1/auth/signin')
        .set('x-csrf-token', csrf2)
        .set('Cookie', `csrf-token=${csrf2}`)
        .send({ email: validUser.email, password: validUser.password });
      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      const cookies = res.headers['set-cookie'];
      expect(cookies).toBeDefined();
      expect(cookies.join(';')).toMatch(/token=/);
      expect(cookies.join(';')).toMatch(/HttpOnly/);
    });

    it('400 con password invalida', async () => {
      const csrf1 = await getCsrfToken(app);
      await request(app)
        .post('/api/v1/auth/signup')
        .set('x-csrf-token', csrf1)
        .set('Cookie', `csrf-token=${csrf1}`)
        .send(validUser);
      const csrf2 = await getCsrfToken(app);
      const res = await request(app)
        .post('/api/v1/auth/signin')
        .set('x-csrf-token', csrf2)
        .set('Cookie', `csrf-token=${csrf2}`)
        .send({ email: validUser.email, password: 'WrongPassword1!' });
      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('POST /api/v1/auth/logout', () => {
    it('logout invalida il token e pulisce i cookie', async () => {
      const csrf1 = await getCsrfToken(app);
      await request(app)
        .post('/api/v1/auth/signup')
        .set('x-csrf-token', csrf1)
        .set('Cookie', `csrf-token=${csrf1}`)
        .send(validUser);
      const csrf2 = await getCsrfToken(app);
      const signin = await request(app)
        .post('/api/v1/auth/signin')
        .set('x-csrf-token', csrf2)
        .set('Cookie', `csrf-token=${csrf2}`)
        .send({ email: validUser.email, password: validUser.password });
      const authCookie = signin.headers['set-cookie'].find(c => c.includes('token='));
      const csrf3 = await getCsrfToken(app);
      const res = await request(app)
        .post('/api/v1/auth/logout')
        .set('x-csrf-token', csrf3)
        .set('Cookie', `${authCookie}; csrf-token=${csrf3}`);
      expect(res.statusCode).toBe(200);
      const protectedRes = await request(app).get('/api/v1/user/settings');
      expect(protectedRes.statusCode).toBe(401);
    });
  });

  describe('POST /api/v1/auth/refresh', () => {
    it('ruota i token con refresh valido', async () => {
      const csrf1 = await getCsrfToken(app);
      await request(app)
        .post('/api/v1/auth/signup')
        .set('x-csrf-token', csrf1)
        .set('Cookie', `csrf-token=${csrf1}`)
        .send(validUser);
      const csrf2 = await getCsrfToken(app);
      const signin = await request(app)
        .post('/api/v1/auth/signin')
        .set('x-csrf-token', csrf2)
        .set('Cookie', `csrf-token=${csrf2}`)
        .send({ email: validUser.email, password: validUser.password });
      const refreshCookie = signin.headers['set-cookie'].find(c => c.includes('refresh_token='));
      const res = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', refreshCookie);
      expect(res.statusCode).toBe(200);
      const cookies = res.headers['set-cookie'];
      expect(cookies.join(';')).toMatch(/token=/);
      expect(cookies.join(';')).toMatch(/refresh_token=/);
    });

    it('401 senza refresh token', async () => {
      const res = await request(app).post('/api/v1/auth/refresh');
      expect(res.statusCode).toBe(401);
    });
  });

  describe('2FA', () => {
    it('setup e verifica 2FA', async () => {
      const csrf1 = await getCsrfToken(app);
      await request(app)
        .post('/api/v1/auth/signup')
        .set('x-csrf-token', csrf1)
        .set('Cookie', `csrf-token=${csrf1}`)
        .send(validUser);
      const csrf2 = await getCsrfToken(app);
      const signin = await request(app)
        .post('/api/v1/auth/signin')
        .set('x-csrf-token', csrf2)
        .set('Cookie', `csrf-token=${csrf2}`)
        .send({ email: validUser.email, password: validUser.password });
      const authCookie = signin.headers['set-cookie'].find(c => c.includes('token='));
      const spy = jest.spyOn(QRCode, 'toDataURL').mockResolvedValue('data:image/png;base64,AAA');
      const csrf3 = await getCsrfToken(app);
      const setup = await request(app)
        .post('/api/v1/auth/2fa/setup')
        .set('x-csrf-token', csrf3)
        .set('Cookie', `${authCookie}; csrf-token=${csrf3}`);
      expect(setup.statusCode).toBe(200);
      const secret = setup.body.secret;
      const token = speakeasy.totp({ secret, encoding: 'base32' });
      const csrf4 = await getCsrfToken(app);
      const verify = await request(app)
        .post('/api/v1/auth/2fa/verify')
        .set('x-csrf-token', csrf4)
        .set('Cookie', `${authCookie}; csrf-token=${csrf4}`)
        .send({ token });
      expect(verify.statusCode).toBe(200);
      expect(spy).toHaveBeenCalled();
    });

    it('verifica 2FA fallisce con codice errato', async () => {
      const csrf1 = await getCsrfToken(app);
      await request(app)
        .post('/api/v1/auth/signup')
        .set('x-csrf-token', csrf1)
        .set('Cookie', `csrf-token=${csrf1}`)
        .send({ ...validUser, email: 't2@example.com', username: 'testuser2' });
      const csrf2 = await getCsrfToken(app);
      const signin = await request(app)
        .post('/api/v1/auth/signin')
        .set('x-csrf-token', csrf2)
        .set('Cookie', `csrf-token=${csrf2}`)
        .send({ email: 't2@example.com', password: validUser.password });
      const authCookie = signin.headers['set-cookie'].find(c => c.includes('token='));
      jest.spyOn(QRCode, 'toDataURL').mockResolvedValue('data:image/png;base64,BBB');
      const csrf3 = await getCsrfToken(app);
      await request(app)
        .post('/api/v1/auth/2fa/setup')
        .set('x-csrf-token', csrf3)
        .set('Cookie', `${authCookie}; csrf-token=${csrf3}`);
      const csrf4 = await getCsrfToken(app);
      const verify = await request(app)
        .post('/api/v1/auth/2fa/verify')
        .set('x-csrf-token', csrf4)
        .set('Cookie', `${authCookie}; csrf-token=${csrf4}`)
        .send({ token: '000000' });
      expect(verify.statusCode).toBe(400);
    });
  });
});
