/**
 * @jest-environment node
 *
 * FIX 2.1 — Onboarding topic.
 * Verifica il gate REALE di requireTopicMembership('publish'): il bypass
 * TOPIC_ACCESS_TEST_BYPASS viene disattivato a livello di file per provare
 * che un utente fresh possa pubblicare SOLO dopo un self-join al topic.
 */
import { describe, it, expect, afterAll } from '@jest/globals';
import request from 'supertest';
import { app } from '../socket.js';
import User from '../models/user.model.js';
import { createUserAndLogin } from './helpers.js';

// Disattiva il bypass di test: simula l'ambiente di produzione.
// (helpers.js lo imposta a 'true' in fase di import, questo lo sovrascrive.)
process.env.TOPIC_ACCESS_TEST_BYPASS = 'false';

afterAll(() => {
  process.env.TOPIC_ACCESS_TEST_BYPASS = 'true';
});

const sendJson = (req, auth, csrf, body) =>
  req.set('x-csrf-token', csrf).set('Cookie', `${auth.token}; csrf-token=${csrf}`).send(body);

describe('Topic self-join — onboarding di un utente fresh', () => {
  it('P0: nuovo utente → join → POST /posts/create → 201', async () => {
    const auth = await createUserAndLogin({
      username: 'topicjoin_user',
      email: 'topicjoin@example.com',
    });
    const csrf = auth.csrfToken;

    // 1. Senza membership la pubblicazione è bloccata dal gate reale
    const blocked = await sendJson(request(app).post('/api/v1/posts/create'), auth, csrf, {
      content: 'Prima del join',
      topic: 'insight',
    });
    expect(blocked.statusCode).toBe(403);
    expect(blocked.body?.code).toBe('LEVEL_TOO_LOW');

    // 2. Self-join esplicito al topic
    const join = await request(app)
      .post('/api/v1/topics/insight/join')
      .set('x-csrf-token', csrf)
      .set('Cookie', `${auth.token}; csrf-token=${csrf}`);
    expect(join.statusCode).toBe(200);
    expect(join.body?.success).toBe(true);
    expect(join.body?.data?.membership?.level).toBe(1);

    const doc = await User.findById(auth.userId).select('topicMemberships').lean();
    const membership = (doc?.topicMemberships || []).find((m) => m.topic === 'insight');
    expect(membership?.level).toBe(1);

    // 3. Dopo la join la pubblicazione è consentita
    const created = await sendJson(request(app).post('/api/v1/posts/create'), auth, csrf, {
      content: 'Dopo il join',
      topic: 'insight',
    });
    expect(created.statusCode).toBe(201);
    expect(created.body?.success).toBe(true);
  });

  it('Il primo accesso al topic (GET) attiva la membership, la join è idempotente', async () => {
    const auth = await createUserAndLogin({
      username: 'topicjoin_get',
      email: 'topicjoin_get@example.com',
    });
    const csrf = auth.csrfToken;

    // Primo accesso al topic via GET → self-join automatico
    const firstAccess = await request(app)
      .get('/api/v1/topics/geopolitica')
      .set('Cookie', auth.token);
    expect(firstAccess.statusCode).toBe(200);
    expect(firstAccess.body?.data?.membership?.level).toBe(1);

    // Join esplicita ripetuta → nessun duplicato
    const secondJoin = await request(app)
      .post('/api/v1/topics/geopolitica/join')
      .set('x-csrf-token', csrf)
      .set('Cookie', `${auth.token}; csrf-token=${csrf}`);
    expect(secondJoin.statusCode).toBe(200);

    const doc = await User.findById(auth.userId).select('topicMemberships').lean();
    const matches = (doc?.topicMemberships || []).filter((m) => m.topic === 'geopolitica');
    expect(matches).toHaveLength(1);
    expect(matches[0].level).toBe(1);
  });

  it('La join non sovrascrive un livello già assegnato dal reputation service', async () => {
    const auth = await createUserAndLogin({
      username: 'topicjoin_lvl',
      email: 'topicjoin_lvl@example.com',
    });
    const csrf = auth.csrfToken;

    // Membership già presente con livello superiore (es. ricalcolato dai badge)
    await User.updateOne(
      { _id: auth.userId },
      { $push: { topicMemberships: { topic: 'economia-finanza', level: 3 } } },
    );

    const join = await request(app)
      .post('/api/v1/topics/economia-finanza/join')
      .set('x-csrf-token', csrf)
      .set('Cookie', `${auth.token}; csrf-token=${csrf}`);
    expect(join.statusCode).toBe(200);
    expect(join.body?.data?.membership?.level).toBe(3);

    const doc = await User.findById(auth.userId).select('topicMemberships').lean();
    const membership = (doc?.topicMemberships || []).find((m) => m.topic === 'economia-finanza');
    expect(membership?.level).toBe(3);
  });

  it('Topic mancante o vuoto → 400', async () => {
    const auth = await createUserAndLogin({
      username: 'topicjoin_empty',
      email: 'topicjoin_empty@example.com',
    });
    const csrf = auth.csrfToken;

    const res = await request(app)
      .post('/api/v1/topics/%20/join')
      .set('x-csrf-token', csrf)
      .set('Cookie', `${auth.token}; csrf-token=${csrf}`);
    expect(res.statusCode).toBe(400);
    expect(res.body?.code).toBe('VALIDATION_ERROR');
  });
});
