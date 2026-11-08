/**
 * Regression test: paginazione e decifrabilità del ratchet oltre la prima pagina.
 *
 * Obiettivo: dimostrare che una conversazione x3dh con 120 messaggi possa essere
 * letta in tre pagine (50 + 50 + 20) senza perdere, duplicare o rendere
 * indecifrabili i messaggi successivi al primo blocco.
 */
import { describe, it, expect, jest, beforeAll, afterAll, beforeEach } from '@jest/globals';
import request from 'supertest';
import crypto from 'crypto';
import mongoose from 'mongoose';

// Usa la crittografia reale, non gli stub globali del setup.
jest.unmock('../utils/crypto.js');
jest.unmock('../utils/fieldEncryption.js');

import { app } from '../socket.js';
import { createUserAndLogin, getCsrfToken } from './helpers.js';
import Conversation from '../models/conversation.model.js';
import { encryptMessage, encryptField, generateConversationKey } from '../utils/crypto.js';
import { generateEphemeralKeyPair } from '../utils/x3dh.js';

// Replica le derivazioni usate da message.service.js.
function deriveRootKeyHexFromConversationKey(conversationKeyHex) {
  return crypto
    .createHash('sha256')
    .update(Buffer.from(String(conversationKeyHex), 'hex'))
    .digest('hex');
}

function deriveInitialChainKeys(rootKeyHex) {
  const key = Buffer.from(String(rootKeyHex), 'hex');
  return {
    sendingChainKeyHex: crypto.createHmac('sha256', key).update('DR:CKS').digest('hex'),
    receivingChainKeyHex: crypto.createHmac('sha256', key).update('DR:CKR').digest('hex'),
  };
}

describe('Message ratchet pagination', () => {
  const TOTAL_MESSAGES = 120;
  const PAGE_SIZE = 50;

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
      { username: 'ratchet_page_a', email: 'ratchet_page_a@example.com' },
      { server: httpServer },
    );

    userB = await createUserAndLogin(
      { username: 'ratchet_page_b', email: 'ratchet_page_b@example.com' },
      { server: httpServer },
    );
  });

  const authCookie = (user) => `${user.token}; csrf-token=${csrf}`;

  const sendAs = (actor, conversationId, body) =>
    request(httpServer)
      .post(`/api/v1/messages/${conversationId}`)
      .set('x-csrf-token', csrf)
      .set('Cookie', authCookie(actor))
      .send(body);

  const getMessagesAs = (actor, conversationId, cursor) => {
    const req = request(httpServer)
      .get(`/api/v1/messages/${conversationId}`)
      .set('Cookie', actor.token);

    return cursor ? req.query({ cursor }) : req;
  };

  async function seedX3dhConversation(participantIds) {
    const conversationKeyHex = generateConversationKey();
    const masterKeyHex = (process.env.MASTER_ENCRYPTION_KEY || 'a'.repeat(64)).slice(0, 64);
    const rootKeyHex = deriveRootKeyHexFromConversationKey(conversationKeyHex);
    const { sendingChainKeyHex, receivingChainKeyHex } = deriveInitialChainKeys(rootKeyHex);

    return Conversation.create({
      participants: participantIds.map((id) => new mongoose.Types.ObjectId(String(id))),
      encryptedKey: encryptMessage(conversationKeyHex, masterKeyHex),
      keyVersion: process.env.ENCRYPTION_KEY_VERSION || '1',
      ephemeralPublicKey: generateEphemeralKeyPair().ephemeralPublicKeyBase64,
      keyAgreementType: 'x3dh',
      ratchetState: {
        rootKey: encryptField(rootKeyHex),
        sendingChainKey: encryptField(sendingChainKeyHex),
        receivingChainKey: encryptField(receivingChainKeyHex),
        messageIndex: 0,
        skippedKeys: [],
      },
    });
  }

  it('decifra tutti i 120 messaggi x3dh attraverso tre pagine', async () => {
    const conversation = await seedX3dhConversation([userA.userId, userB.userId]);
    const conversationId = conversation._id.toString();

    const expectedTexts = Array.from(
      { length: TOTAL_MESSAGES },
      (_, index) => `ratchet-message-${index}`,
    );

    // Invio sequenziale: ogni invio deve avanzare correttamente il ratchet.
    for (const text of expectedTexts) {
      const response = await sendAs(userA, conversationId, { text });
      expect(response.status).toBe(201);
    }

    const collected = [];
    let cursor = null;

    // Tre pagine: 50 + 50 + 20.
    for (let page = 0; page < 3; page += 1) {
      const response = await getMessagesAs(userB, conversationId, cursor);

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body.data.messages)).toBe(true);

      const messages = response.body.data.messages;
      collected.push(...messages);

      cursor = response.body.data.nextCursor;

      if (page < 2) {
        expect(messages).toHaveLength(PAGE_SIZE);
        expect(typeof cursor).toBe('string');
      } else {
        expect(messages).toHaveLength(TOTAL_MESSAGES - PAGE_SIZE * 2);
        expect(cursor).toBeNull();
      }
    }

    // Nessun duplicato e nessun messaggio mancante.
    const ids = collected.map((message) => String(message._id));
    expect(new Set(ids).size).toBe(TOTAL_MESSAGES);

    // Nessun messaggio indecifrabile.
    const undecrypted = collected.filter(
      (message) => typeof message.text !== 'string' || message.text.length === 0,
    );
    expect(undecrypted).toEqual([]);

    // Ogni testo originale deve essere presente esattamente una volta.
    const decryptedTexts = collected.map((message) => message.text);
    expect(new Set(decryptedTexts)).toEqual(new Set(expectedTexts));
  });
});
