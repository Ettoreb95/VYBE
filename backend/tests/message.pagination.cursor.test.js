/**
 * @jest-environment node
 *
 * FIX 3.1 — Cursore paginazione composito (createdAt, _id).
 * `createdAt` da solo non è univoco: con più messaggi che condividono lo stesso
 * timestamp a cavallo del limite di pagina, il cursore "solo createdAt"
 * ($lt) salta i messaggi rimanenti. Questo file verifica che il cursore
 * composito non produca né salti né duplicati.
 *
 * Come in message.service.test.js la crittografia è quella REALE: gli stub
 * globali di tests/setup.js bypasserebbero i rami di decifratura.
 */
import { describe, it, expect, jest, beforeAll, afterAll, beforeEach } from '@jest/globals';
import request from 'supertest';
import mongoose from 'mongoose';

jest.unmock('../utils/crypto.js');
jest.unmock('../utils/fieldEncryption.js');

import { app } from '../socket.js';
import { createUserAndLogin, getCsrfToken } from './helpers.js';
import Conversation from '../models/conversation.model.js';
import Message from '../models/message.model.js';
import { encryptMessage, decryptConversationKey } from '../utils/crypto.js';

describe('message.service — cursore composito (createdAt, _id)', () => {
  let httpServer;
  let userA;
  let userB;
  let csrf;

  beforeAll((done) => {
    httpServer = app.listen(0, '127.0.0.1', done);
  });

  afterAll(async () => {
    await new Promise((resolve) => {
      httpServer.close(resolve);
      httpServer.closeAllConnections?.();
    });
  });

  beforeEach(async () => {
    await Conversation.init();
    csrf = await getCsrfToken(httpServer);
    userA = await createUserAndLogin(
      { username: 'qa_cursor_a', email: 'qa_cursor_a@example.com' },
      { server: httpServer },
    );
    userB = await createUserAndLogin(
      { username: 'qa_cursor_b', email: 'qa_cursor_b@example.com' },
      { server: httpServer },
    );
  });

  const authCookie = (user) => `${user.token}; csrf-token=${csrf}`;

  const createConversationAs = (actor, otherUserId) =>
    request(httpServer)
      .post(`/api/v1/messages/conversations/${otherUserId}`)
      .set('x-csrf-token', csrf)
      .set('Cookie', authCookie(actor));

  const getMessagesAs = (actor, conversationId, cursor) => {
    const req = request(httpServer)
      .get(`/api/v1/messages/${conversationId}`)
      .set('Cookie', actor.token);
    return cursor ? req.query({ cursor }) : req;
  };

  it('Con più messaggi allo stesso createdAt a cavallo del limite: nessun salto né duplicato', async () => {
    const conv = await createConversationAs(userA, userB.userId);
    expect(conv.status).toBe(200);
    const conversationId = conv.body.data._id;
    const conversationObjectId = new mongoose.Types.ObjectId(String(conversationId));

    const conversation =
      await Conversation.findById(conversationObjectId).select('encryptedKey keyVersion');
    const conversationKeyHex = decryptConversationKey(
      conversation.encryptedKey,
      conversation.keyVersion,
    );

    // 55 messaggi con lo STESSO createdAt: il cursore "solo createdAt" non
    // saprebbe distinguerli e la seconda pagina risulterebbe vuota.
    const sameTimestamp = new Date(Date.now() - 60 * 1000);
    const docs = Array.from({ length: 55 }).map((_, i) => ({
      conversationId: conversationObjectId,
      sender: new mongoose.Types.ObjectId(String(userA.userId)),
      content: encryptMessage(`same-ts-${i}`, conversationKeyHex),
      isEncrypted: true,
      deliveredTo: [],
      readBy: [],
      createdAt: sameTimestamp,
      updatedAt: sameTimestamp,
      __v: 0,
    }));
    await Message.collection.insertMany(docs);

    const page1 = await getMessagesAs(userB, conversationId);
    expect(page1.status).toBe(200);
    expect(page1.body.data.messages).toHaveLength(50);
    const cursor1 = page1.body.data.nextCursor;
    expect(typeof cursor1).toBe('string');
    expect(cursor1).toContain('_');

    const page2 = await getMessagesAs(userB, conversationId, cursor1);
    expect(page2.status).toBe(200);
    expect(page2.body.data.messages).toHaveLength(5);
    expect(page2.body.data.nextCursor).toBeNull();

    const ids = [...page1.body.data.messages, ...page2.body.data.messages].map((m) =>
      String(m._id),
    );
    expect(new Set(ids).size).toBe(55);
    expect(new Set(ids)).toEqual(new Set(docs.map((d) => String(d._id))));
  });

  it('Un cursore legacy (solo createdAt ISO) resta accettato', async () => {
    const conv = await createConversationAs(userA, userB.userId);
    const conversationId = conv.body.data._id;
    const conversationObjectId = new mongoose.Types.ObjectId(String(conversationId));

    const conversation =
      await Conversation.findById(conversationObjectId).select('encryptedKey keyVersion');
    const conversationKeyHex = decryptConversationKey(
      conversation.encryptedKey,
      conversation.keyVersion,
    );

    const baseTime = Date.now() - 30 * 1000;
    const docs = Array.from({ length: 12 }).map((_, i) => ({
      conversationId: conversationObjectId,
      sender: new mongoose.Types.ObjectId(String(userA.userId)),
      content: encryptMessage(`legacy-${i}`, conversationKeyHex),
      isEncrypted: true,
      deliveredTo: [],
      readBy: [],
      createdAt: new Date(baseTime + i * 1000),
      updatedAt: new Date(baseTime + i * 1000),
      __v: 0,
    }));
    await Message.collection.insertMany(docs);

    const sorted = [...docs].sort((a, b) => b.createdAt - a.createdAt);
    const legacyCursor = new Date(sorted[4].createdAt).toISOString();

    const page = await getMessagesAs(userB, conversationId, legacyCursor);
    expect(page.status).toBe(200);
    expect(page.body.data.messages).toHaveLength(7);
    expect(page.body.data.messages.map((m) => String(m._id))).toEqual(
      sorted.slice(5).map((d) => String(d._id)),
    );
  });
});
