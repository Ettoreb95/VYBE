/**
 * @jest-environment node
 *
 * Security hardening — autorizzazione / IDOR.
 *
 * Verifica che un utente autenticato non possa leggere, modificare o eliminare
 * risorse di altri utenti (post, commenti, messaggi, notifiche, profili) e che
 * le route admin siano negate a un utente normale.
 */
import request from 'supertest';
import { describe, it, expect, beforeEach } from '@jest/globals';
import { app } from '../socket.js';
import { createUserAndLogin, getCsrfToken } from './helpers.js';
import User from '../models/user.model.js';
import Post from '../models/post.model.js';
import Comment from '../models/comment.model.js';
import Notification from '../models/notification.model.js';

const cookieFor = (user, csrf) => `${user.token}; csrf-token=${csrf}`;

describe('Security — autorizzazione e IDOR', () => {
  let csrfToken;
  let userA;
  let userB;
  let userC;

  beforeEach(async () => {
    csrfToken = await getCsrfToken(app);
    userA = await createUserAndLogin({ username: 'sec_auth_a', email: 'sec_auth_a@example.com' });
    userB = await createUserAndLogin({ username: 'sec_auth_b', email: 'sec_auth_b@example.com' });
    userC = await createUserAndLogin({ username: 'sec_auth_c', email: 'sec_auth_c@example.com' });
  });

  it('IDOR post: l’autore del post è preso dal token, non dal body', async () => {
    const res = await request(app)
      .post('/api/v1/posts/create')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', cookieFor(userA, csrfToken))
      .send({ content: 'post spoof', topic: 'general', author: userB.userId });

    expect(res.statusCode).toBe(201);
    const authorId = String(res.body?.post?.author?._id || res.body?.post?.author);
    expect(authorId).toBe(String(userA.userId));
  });

  it('IDOR commento: non si può eliminare il commento altrui (403)', async () => {
    const post = await Post.create({ author: userA.userId, content: 'seed post' });
    const comment = await Comment.create({
      content: 'commento di A',
      author: userA.userId,
      post: post._id,
    });

    const res = await request(app)
      .delete(`/api/v1/comments/${comment._id}`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', cookieFor(userB, csrfToken));

    expect(res.statusCode).toBe(403);
    expect(await Comment.findById(comment._id)).not.toBeNull();
  });

  it('IDOR messaggio: un estraneo non può leggere la conversazione altrui (404)', async () => {
    const conv = await request(app)
      .post(`/api/v1/messages/conversations/${userB.userId}`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', cookieFor(userA, csrfToken));
    expect(conv.statusCode).toBe(200);
    const conversationId = conv.body?.data?._id || conv.body?.data?.id;
    expect(conversationId).toBeTruthy();

    // Controllo: il partecipante A legge correttamente
    const ownerRes = await request(app)
      .get(`/api/v1/messages/${conversationId}`)
      .set('Cookie', cookieFor(userA, csrfToken));
    expect(ownerRes.statusCode).toBe(200);

    // C non è partecipante → non deve vedere nulla
    const intruderRes = await request(app)
      .get(`/api/v1/messages/${conversationId}`)
      .set('Cookie', cookieFor(userC, csrfToken));
    expect(intruderRes.statusCode).toBe(404);
  });

  it('IDOR messaggio: un estraneo non può scrivere nella conversazione altrui (404)', async () => {
    const conv = await request(app)
      .post(`/api/v1/messages/conversations/${userB.userId}`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', cookieFor(userA, csrfToken));
    const conversationId = conv.body?.data?._id || conv.body?.data?.id;

    const res = await request(app)
      .post(`/api/v1/messages/${conversationId}`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', cookieFor(userC, csrfToken))
      .send({ text: 'intrusione' });

    expect(res.statusCode).toBe(404);
  });

  it('IDOR notifica: non si può eliminare la notifica di un altro utente (404)', async () => {
    const notification = await Notification.create({
      recipient: userA.userId,
      sender: userB.userId,
      type: 'like',
      message: 'notification di A',
    });

    const res = await request(app)
      .delete(`/api/v1/notifications/${notification._id}`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', cookieFor(userB, csrfToken));

    expect(res.statusCode).toBe(404);
    expect(await Notification.findById(notification._id)).not.toBeNull();
  });

  it('IDOR profilo: l’update agisce solo sul proprio account', async () => {
    const res = await request(app)
      .put('/api/v1/users/profile')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', cookieFor(userA, csrfToken))
      .send({ name: 'NomeAggiornato', userId: userB.userId });

    expect(res.statusCode).toBe(200);

    const docA = await User.findById(userA.userId).lean();
    const docB = await User.findById(userB.userId).lean();
    expect(docA.name).toBe('NomeAggiornato');
    expect(docB.name).toBe('Test');
  });

  it('Admin: un utente normale non può accedere alle route admin (403)', async () => {
    const pending = await request(app)
      .get('/api/v1/admin/moderation/pending')
      .set('Cookie', cookieFor(userA, csrfToken));
    expect(pending.statusCode).toBe(403);

    const ban = await request(app)
      .post(`/api/v1/admin/users/${userB.userId}/ban`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', cookieFor(userA, csrfToken));
    expect(ban.statusCode).toBe(403);

    const unban = await request(app)
      .post(`/api/v1/admin/users/${userB.userId}/unban`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', cookieFor(userA, csrfToken));
    expect(unban.statusCode).toBe(403);
  });
});
