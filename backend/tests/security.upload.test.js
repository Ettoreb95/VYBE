/**
 * @jest-environment node
 *
 * Security hardening — upload, cookie e CORS.
 *
 * - Upload: whitelist MIME server-side e rifiuto della doppia estensione.
 * - Cookie: Secure + HttpOnly + SameSite in produzione, HttpOnly sempre.
 * - CORS: nessun wildcard/onrender in produzione, allowlist rispettata.
 */
import request from 'supertest';
import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import mongoose from 'mongoose';
import { app } from '../socket.js';
import { createUserAndLogin, getCsrfToken } from './helpers.js';

const withEnv = async (env, fn) => {
  const prev = process.env.NODE_ENV;
  process.env.NODE_ENV = env;
  try {
    return await fn();
  } finally {
    process.env.NODE_ENV = prev;
  }
};

describe('Security — upload, cookie e CORS', () => {
  let csrfToken;
  let user;

  beforeEach(async () => {
    csrfToken = await getCsrfToken(app);
    user = await createUserAndLogin({ username: 'sec_up', email: 'sec_up@example.com' });
  });

  const authCookie = () => `${user.token}; csrf-token=${csrfToken}`;

  it('Upload: /media/upload/image richiede autenticazione (401 senza cookie)', async () => {
    // CSRF valido ma nessun cookie di autenticazione: deve fallire sull'isAuth, non sul CSRF.
    const res = await request(app)
      .post('/api/v1/media/upload/image')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `csrf-token=${csrfToken}`)
      .attach('file', Buffer.from([0xff, 0xd8, 0xff, 0xdb]), {
        filename: 'photo.jpg',
        contentType: 'image/jpeg',
      });

    expect(res.statusCode).toBe(401);
  });

  it('Upload: MIME non in whitelist rifiutato su /media/upload/image (400)', async () => {
    const res = await request(app)
      .post('/api/v1/media/upload/image')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', authCookie())
      .attach('file', Buffer.from('MZ'), {
        filename: 'evil.exe',
        contentType: 'application/x-msdownload',
      });

    expect(res.statusCode).toBe(400);
  });

  it('Upload messaggi: MIME non in whitelist rifiutato (400)', async () => {
    const conversationId = new mongoose.Types.ObjectId().toString();

    const res = await request(app)
      .post(`/api/v1/messages/${conversationId}`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', authCookie())
      .attach('files', Buffer.from('MZ'), {
        filename: 'evil.exe',
        contentType: 'application/x-msdownload',
      });

    expect(res.statusCode).toBe(400);
  });

  it('Upload messaggi: doppia estensione rifiutata (400)', async () => {
    const conversationId = new mongoose.Types.ObjectId().toString();

    const res = await request(app)
      .post(`/api/v1/messages/${conversationId}`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', authCookie())
      .attach('files', Buffer.from('GIF89a'), {
        filename: 'evil.php.jpg',
        contentType: 'image/jpeg',
      });

    expect(res.statusCode).toBe(400);
  });

  it('CORS: in produzione un origin onrender.com non è consentito', async () => {
    await withEnv('production', async () => {
      const res = await request(app)
        .get('/api/users/me')
        .set('Origin', 'https://evil.onrender.com');

      expect(res.headers['access-control-allow-origin']).toBeUndefined();
    });
  });

  it('CORS: un origin in allowlist riceve l’header', async () => {
    const res = await request(app).get('/api/users/me').set('Origin', 'http://localhost:5173');

    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  it('Cookie: in produzione Secure + HttpOnly + SameSite=None', async () => {
    await withEnv('production', async () => {
      jest.resetModules();
      const { setAuthCookies } = await import('../utils/cookie.helper.js');

      const captured = {};
      const res = { cookie: (name, value, opts) => (captured[name] = { value, opts }) };
      setAuthCookies(res, 'access-value', 'refresh-value');

      for (const name of ['token', 'access-token', 'refresh-token']) {
        expect(captured[name]).toBeDefined();
        expect(captured[name].opts).toMatchObject({
          httpOnly: true,
          secure: true,
          sameSite: 'None',
          path: '/',
        });
      }

      jest.resetModules();
    });
  });

  it('Cookie: fuori produzione restano HttpOnly ma non Secure', async () => {
    await withEnv('development', async () => {
      jest.resetModules();
      const { setAuthCookies } = await import('../utils/cookie.helper.js');

      const captured = {};
      const res = { cookie: (name, _value, opts) => (captured[name] = { opts }) };
      setAuthCookies(res, 'access-value', 'refresh-value');

      expect(captured.token.opts.httpOnly).toBe(true);
      expect(captured.token.opts.secure).toBe(false);

      jest.resetModules();
    });
  });
});
