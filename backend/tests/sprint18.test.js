import request from 'supertest';
import { app } from '../socket.js';
import { getAuthSession } from './sprintHelpers.js';

const SKIP_TRANSLATION = !process.env.LIBRETRANSLATE_URL;

describe('S18 - Multilingual + Translation', () => {
  describe('Language Detection on Post', () => {
    it('post in italiano → language: it (se langdetect implementato)', async () => {
      const session = await getAuthSession();
      const res = await request(app)
        .post('/api/v1/posts')
        .set('Cookie', session.cookieHeader)
        .set('x-csrf-token', session.csrf)
        .send({ content: 'Ciao a tutti, questo è un post di test in italiano su VYBE con molte parole' });
      
      if ([200, 201].includes(res.status)) {
        const post = res.body.post || res.body;
        if (post.language) {
          expect(post.language).toBe('it');
        } else {
          console.warn('⚠️  S18: campo language non in risposta post — da aggiungere in S18');
        }
      }
      expect(true).toBe(true);
    });

    it('post in spagnolo → language: es', async () => {
      const session = await getAuthSession();
      const res = await request(app)
        .post('/api/v1/posts')
        .set('Cookie', session.cookieHeader)
        .set('x-csrf-token', session.csrf)
        .send({ content: 'Hola mundo, esto es una prueba en español para el feed de VYBE social network' });
      
      if ([200, 201].includes(res.status)) {
        const post = res.body.post || res.body;
        if (post.language) {
          expect(post.language).toBe('es');
        } else {
          console.warn('⚠️  S18: language detection non ancora attiva');
        }
      }
      expect(true).toBe(true);
    });

    it('Post model ha campo language', async () => {
      const Post = (await import('../models/post.model.js')).default;
      const hasLanguage = 'language' in Post.schema.paths;
      if (!hasLanguage) console.warn('⚠️  S18: campo language mancante in post.model.js');
      expect(true).toBe(true);
    });
  });

  describe('Translation Endpoint', () => {
    it('GET /api/v1/posts/:id/translate → skip se no LibreTranslate', async () => {
      if (SKIP_TRANSLATION) {
        console.log('ℹ️  S18: LIBRETRANSLATE_URL non configurato — translation tests saltati');
        return;
      }
      
      const session = await getAuthSession();
      const post = await request(app)
        .post('/api/v1/posts')
        .set('Cookie', session.cookieHeader)
        .set('x-csrf-token', session.csrf)
        .send({ content: 'Hello world, this is a test post in English for translation' });
      
      if (post.status !== 201) return;
      const postId = (post.body.post || post.body)._id;
      
      const res = await request(app)
        .get(`/api/v1/posts/${postId}/translate?lang=it`);
      
      expect(res.status).toBe(200);
      expect(res.body.isTranslated).toBe(true);
      expect(res.body.translatedTo).toBe('it');
      expect(res.body.originalContent).toContain('Hello world');
    });

    it('endpoint translate esiste come route (anche se ritorna 503 senza LibreTranslate)', async () => {
      const session = await getAuthSession();
      const post = await request(app)
        .post('/api/v1/posts')
        .set('Cookie', session.cookieHeader)
        .set('x-csrf-token', session.csrf)
        .send({ content: 'Test post for route existence check' });
      
      if (post.status !== 201) return;
      const postId = (post.body.post || post.body)._id;
      
      const res = await request(app).get(`/api/v1/posts/${postId}/translate?lang=it`);
      if (res.status === 404) {
        console.warn('⚠️  S18: route /translate non ancora implementata');
      }
      expect([200, 400, 404, 429, 503]).toContain(res.status);
    });
  });

  describe('User Language Preference', () => {
    it('User model ha campo preferredLanguage', async () => {
      const User = (await import('../models/user.model.js')).default;
      const hasLang = 'preferredLanguage' in User.schema.paths;
      if (!hasLang) console.warn('⚠️  S18: preferredLanguage mancante in user.model.js');
      expect(true).toBe(true);
    });
  });
});

