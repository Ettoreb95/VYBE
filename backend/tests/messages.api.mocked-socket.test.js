/**
 * @jest-environment node
 */
import request from 'supertest';
import { jest, describe, it, expect, beforeEach } from '@jest/globals';
import { app } from '../socket.js';
import { createUserAndLogin, getCsrfToken } from './helpers.js';

// Mock a minimal Socket.IO-like interface and inject into Express app
const mockedIo = {
  to: jest.fn().mockReturnValue(null), // placeholder, will be set in beforeEach
  emit: jest.fn(),
};

describe('API Messaggi (mock Socket.IO)', () => {
  let userA;
  let userB;
  let csrfToken;

  beforeEach(async () => {
    // reset mock calls and inject mocked io on every test
    mockedIo.to.mockClear();
    mockedIo.emit.mockClear();
    mockedIo.to.mockReturnValue(mockedIo);
    app.set('io', mockedIo);

    csrfToken = await getCsrfToken(app);
    userA = await createUserAndLogin({
      username: 'api_msg_user_a',
      email: 'api_msg_a@example.com',
    });
    userB = await createUserAndLogin({
      username: 'api_msg_user_b',
      email: 'api_msg_b@example.com',
    });
  });

  it('POST /api/v1/messages/:conversationId invia messaggio e notifica via socket', async () => {
    // 1) Crea o recupera conversazione tra A e B
    const tokenValA = String(userA.token || '').split('=')[1];
    const convRes = await request(app)
      .post(`/api/v1/messages/conversations/${userB.userId}`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${userA.token}; csrf-token=${csrfToken}`)
      .set('Authorization', tokenValA ? `Bearer ${tokenValA}` : '');
    if (convRes.statusCode !== 200) {
      // debug output to help understand 500 causes in CI
      // non influisce sull'assert finale
      // eslint-disable-next-line no-console
      console.log('convRes body:', convRes.body);
    }
    expect(convRes.statusCode).toBe(200);
    const conversationId = convRes.body?.data?._id || convRes.body?.data?.id;
    expect(conversationId).toBeTruthy();

    // 2) A invia un messaggio nella conversazione
    const tokenValA2 = String(userA.token || '').split('=')[1];
    const sendRes = await request(app)
      .post(`/api/v1/messages/${conversationId}`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${userA.token}; csrf-token=${csrfToken}`)
      .set('Authorization', tokenValA2 ? `Bearer ${tokenValA2}` : '')
      .send({ text: 'Ciao da A' });
    if (sendRes.statusCode !== 201) {
      // eslint-disable-next-line no-console
      console.log('sendRes body:', sendRes.body);
    }
    expect(sendRes.statusCode).toBe(201);
    expect(sendRes.body?.data?.text).toBe('Ciao da A');

    // 3) Verifica che sia stata fatta un’emissione socket verso l’altro partecipante (B)
    expect(mockedIo.to).toHaveBeenCalledWith(userB.userId);
    expect(mockedIo.emit).toHaveBeenCalled();
  });

  it('GET /api/v1/messages/:conversationId legge messaggi della conversazione', async () => {
    // Crea conversazione
    const tokenValA = String(userA.token || '').split('=')[1];
    const convRes = await request(app)
      .post(`/api/v1/messages/conversations/${userB.userId}`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${userA.token}; csrf-token=${csrfToken}`)
      .set('Authorization', tokenValA ? `Bearer ${tokenValA}` : '');
    expect(convRes.statusCode).toBe(200);
    const conversationId = convRes.body?.data?._id || convRes.body?.data?.id;
    expect(conversationId).toBeTruthy();

    // Invia messaggio
    const sendRes = await request(app)
      .post(`/api/v1/messages/${conversationId}`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${userA.token}; csrf-token=${csrfToken}`)
      .send({ text: 'Ciao lettura' });
    expect(sendRes.statusCode).toBe(201);

    // B legge i messaggi
    const tokenValB = String(userB.token || '').split('=')[1];
    const listRes = await request(app)
      .get(`/api/v1/messages/${conversationId}`)
      .set('Cookie', userB.token)
      .set('Authorization', tokenValB ? `Bearer ${tokenValB}` : '');
    expect(listRes.statusCode).toBe(200);
    expect(Array.isArray(listRes.body?.data?.messages)).toBe(true);
    expect(listRes.body?.data?.messages?.[0]?.text).toBe('Ciao lettura');
  });
});
