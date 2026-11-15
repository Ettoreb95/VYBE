/**
 * message.service.test.js
 *
 * Suite QA end-to-end per il dominio messaggi (services/message.service.js).
 * Copre 10 casi: autorizzazione, idempotenza creazione conversazione,
 * assenza di plaintext a DB, enforcement E2E sugli allegati, key rotation,
 * paginazione a cursore, soft-delete, concorrenza e rotazione della key version.
 *
 * NOTA CRITICA SULLA CRITTOGRAFIA
 * -------------------------------
 * `tests/setup.js` registra globalmente `jest.mock('../utils/crypto.js')` e
 * `jest.mock('../utils/fieldEncryption.js')` con degli stub che BYPASSANO la
 * crittografia reale (ciphertext = base64 del plaintext, chiavi placeholder).
 * Questa suite ha valore solo se la crittografia è quella vera, quindi la
 * disattiva esplicitamente con `jest.unmock()` prima degli import applicativi.
 * Le assertion del caso 4 e del caso 10 fallirebbero con gli stub, e sono
 * quindi una prova indiretta che il modulo reale è attivo.
 *
 * NOTA SULLE CONVERSAZIONI x3dh
 * -----------------------------
 * `getOrCreateConversationService` marca una conversazione come `x3dh` solo se
 * ENTRAMBI gli utenti hanno `publicKey` + `encryptedPrivateKey` valorizzati.
 * Lo schema `User` non definisce questi path (vedi TEST_REPORT_BACKEND.md, bug #3),
 * quindi l'API non può produrre conversazioni x3dh. Per esercitare i rami x3dh
 * del service i test costruiscono direttamente il documento `Conversation`
 * replicando esattamente lo stato che il service produrrebbe (root key +
 * chain keys derivate dal conversation key), usando le utility di produzione.
 */

import { describe, it, expect, jest, beforeAll, afterAll, beforeEach } from '@jest/globals';
import request from 'supertest';
import crypto from 'crypto';
import mongoose from 'mongoose';

// Deve precedere gli import dei moduli applicativi: annulla i mock globali di
// tests/setup.js per usare la crittografia reale (jest hoista queste chiamate).
jest.unmock('../utils/crypto.js');
jest.unmock('../utils/fieldEncryption.js');

import { app } from '../socket.js';
import { createUserAndLogin, getCsrfToken } from './helpers.js';
import User from '../models/user.model.js';
import Conversation from '../models/conversation.model.js';
import Message from '../models/message.model.js';
import {
  encryptMessage,
  encryptField,
  decryptConversationKey,
  generateConversationKey,
} from '../utils/crypto.js';
import { generateEphemeralKeyPair } from '../utils/x3dh.js';
import { sendMessageService } from '../services/message.service.js';

// ─────────────────────────────────────────────────────────────
// Helpers locali (stessa forma delle derivazioni in message.service.js)
// ─────────────────────────────────────────────────────────────

// message.service.js#deriveRootKeyHexFromConversationKeyHex
function deriveRootKeyHexFromConversationKey(conversationKeyHex) {
  return crypto
    .createHash('sha256')
    .update(Buffer.from(String(conversationKeyHex), 'hex'))
    .digest('hex');
}

// message.service.js#deriveInitialChainKeys
function deriveInitialChainKeys(rootKeyHex) {
  const key = Buffer.from(String(rootKeyHex), 'hex');
  return {
    sendingChainKeyHex: crypto.createHmac('sha256', key).update('DR:CKS').digest('hex'),
    receivingChainKeyHex: crypto.createHmac('sha256', key).update('DR:CKR').digest('hex'),
  };
}

describe('message.service (QA suite)', () => {
  // Server HTTP condiviso per l'intero file: evita il bind su porta effimera
  // per ogni singola richiesta di supertest (stessa mitigazione di isAuth.test.js).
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
    // Attende la costruzione degli indici (unicità di participantsKey).
    await Conversation.init();
    csrf = await getCsrfToken(httpServer);
    userA = await createUserAndLogin(
      { username: 'qa_msg_a', email: 'qa_msg_a@example.com' },
      { server: httpServer },
    );
    userB = await createUserAndLogin(
      { username: 'qa_msg_b', email: 'qa_msg_b@example.com' },
      { server: httpServer },
    );
  });

  const authCookie = (user) => `${user.token}; csrf-token=${csrf}`;

  // Crea una conversazione tra `actor` e `otherUserId` passando dall'API.
  const createConversationAs = (actor, otherUserId) =>
    request(httpServer)
      .post(`/api/v1/messages/conversations/${otherUserId}`)
      .set('x-csrf-token', csrf)
      .set('Cookie', authCookie(actor));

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

  const markReadAs = (actor, conversationId) =>
    request(httpServer)
      .put(`/api/v1/messages/${conversationId}/read`)
      .set('x-csrf-token', csrf)
      .set('Cookie', authCookie(actor));

  const deleteMessageAs = (actor, conversationId, messageId) =>
    request(httpServer)
      .delete(`/api/v1/messages/${conversationId}/${messageId}`)
      .set('x-csrf-token', csrf)
      .set('Cookie', authCookie(actor));

  // Costruisce una conversazione x3dh "pronta all'uso" (stesso stato che
  // produrrebbe getOrCreateConversationService con utenti dotati di chiavi).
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

  // ─────────────────────────────────────────────────────────────
  // CASO 1 — Utente NON partecipante → 404
  // ─────────────────────────────────────────────────────────────
  describe('Caso 1 — utente non partecipante', () => {
    let outsider;
    let conversationId;

    beforeEach(async () => {
      outsider = await createUserAndLogin(
        { username: 'qa_msg_c', email: 'qa_msg_c@example.com' },
        { server: httpServer },
      );
      const conv = await createConversationAs(userA, userB.userId);
      expect(conv.status).toBe(200);
      conversationId = conv.body.data._id;
    });

    it('1a. getMessages → 404', async () => {
      const res = await getMessagesAs(outsider, conversationId);
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });

    it('1b. sendMessage → 404', async () => {
      const res = await sendAs(outsider, conversationId, { text: 'intruso' });
      expect(res.status).toBe(404);
    });

    it('1c. markAsRead → 404', async () => {
      const res = await markReadAs(outsider, conversationId);
      expect(res.status).toBe(404);
    });

    it('1d. uploadEncryptedMessageAttachment → 404', async () => {
      const res = await request(httpServer)
        .post('/api/v1/messages/upload-encrypted')
        .set('x-csrf-token', csrf)
        .set('Cookie', authCookie(outsider))
        .field('conversationId', String(conversationId))
        .field('attachmentId', 'att-1')
        .attach('encryptedFile', Buffer.from('ciphertext-blob'), 'blob.bin');
      expect(res.status).toBe(404);
    });
  });

  // ─────────────────────────────────────────────────────────────
  // CASO 2 — Utente bloccato → 403
  // ─────────────────────────────────────────────────────────────
  it('2. getOrCreateConversation con utente bloccato → 403', async () => {
    await User.updateOne(
      { _id: userA.userId },
      { $addToSet: { blockedUsers: new mongoose.Types.ObjectId(String(userB.userId)) } },
    );

    const res = await createConversationAs(userA, userB.userId);
    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/bloccato/i);
  });

  // ─────────────────────────────────────────────────────────────
  // CASO 3 — Creazione concorrente → una sola conversazione
  // ─────────────────────────────────────────────────────────────
  it('3. due getOrCreateConversation in parallelo → una sola conversazione', async () => {
    const [res1, res2] = await Promise.all([
      createConversationAs(userA, userB.userId),
      createConversationAs(userA, userB.userId),
    ]);

    expect(res1.status).toBe(200);
    expect(res2.status).toBe(200);
    expect(String(res1.body.data._id)).toBe(String(res2.body.data._id));

    const count = await Conversation.countDocuments({
      participants: { $all: [userA.userId, userB.userId] },
    });
    expect(count).toBe(1);
  });

  // ─────────────────────────────────────────────────────────────
  // CASO 4 — Nessun testo in chiaro nel DB
  // ─────────────────────────────────────────────────────────────
  it('4. nessun testo in chiaro nel DB dopo sendMessage', async () => {
    const plaintext = `SEGRETO_${crypto.randomBytes(6).toString('hex')}`;
    const conv = await createConversationAs(userA, userB.userId);
    const conversationId = conv.body.data._id;

    const send = await sendAs(userA, conversationId, { text: plaintext });
    expect(send.status).toBe(201);

    // Lettura "grezza" (driver nativo): nessuna idratazione Mongoose.
    const raw = await Message.collection.findOne({
      conversationId: new mongoose.Types.ObjectId(String(conversationId)),
    });

    expect(raw).toBeTruthy();
    expect(raw.content?.ciphertext).toBeTruthy();
    expect(raw.content.ciphertext).not.toBe(plaintext);
    expect(raw.text).toBeUndefined();
    expect(JSON.stringify(raw)).not.toContain(plaintext);

    // Il testo originale resta recuperabile solo via decifratura reale.
    const list = await getMessagesAs(userA, conversationId);
    expect(list.status).toBe(200);
    expect(list.body.data.messages).toHaveLength(1);
    expect(list.body.data.messages[0].text).toBe(plaintext);
  });

  // ─────────────────────────────────────────────────────────────
  // CASO 5 — Enforcement E2E sugli allegati (conversazione x3dh)
  // ─────────────────────────────────────────────────────────────
  describe('Caso 5 — allegati su conversazione x3dh', () => {
    let conversationId;

    beforeEach(async () => {
      const conv = await seedX3dhConversation([userA.userId, userB.userId]);
      conversationId = conv._id.toString();
    });

    it('5a. allegato in chiaro → E2E_PLAINTEXT_ATTACHMENT_FORBIDDEN (400)', async () => {
      const res = await request(httpServer)
        .post(`/api/v1/messages/${conversationId}`)
        .set('x-csrf-token', csrf)
        .set('Cookie', authCookie(userA))
        .field('text', 'messaggio con allegato in chiaro')
        .attach('files', Buffer.from('plain-attachment'), 'plain.txt');

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('E2E_PLAINTEXT_ATTACHMENT_FORBIDDEN');
    });

    it('5b. allegato cifrato senza authTag → E2E_ATTACHMENT_INVALID (400)', async () => {
      const res = await sendAs(userA, conversationId, {
        text: 'messaggio con allegato malformato',
        attachments: [
          {
            url: 'https://cdn.example.com/enc.bin',
            isEncrypted: true,
            attachmentKey: { ciphertext: 'cipher', iv: 'iv' }, // authTag mancante
          },
        ],
      });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('E2E_ATTACHMENT_INVALID');
    });
  });

  // ─────────────────────────────────────────────────────────────
  // CASO 6 — MASTER_ENCRYPTION_KEY errata → 503 E2E_KEY_UNAVAILABLE
  // ─────────────────────────────────────────────────────────────
  it('6. MASTER_ENCRYPTION_KEY errata → 503 E2E_KEY_UNAVAILABLE', async () => {
    const conv = await createConversationAs(userA, userB.userId);
    const conversationId = conv.body.data._id;

    const originalKey = process.env.MASTER_ENCRYPTION_KEY;
    process.env.MASTER_ENCRYPTION_KEY = 'b'.repeat(64);
    let res;
    try {
      res = await sendAs(userA, conversationId, { text: 'con chiave master sbagliata' });
    } finally {
      process.env.MASTER_ENCRYPTION_KEY = originalKey;
    }

    expect(res.status).toBe(503);
    expect(res.body.code).toBe('E2E_KEY_UNAVAILABLE');
  });

  // ─────────────────────────────────────────────────────────────
  // CASO 7 — Paginazione a cursore (120 messaggi, limit 50)
  // ─────────────────────────────────────────────────────────────
  it('7. paginazione 120 messaggi: nessun duplicato né buco', async () => {
    const conv = await createConversationAs(userA, userB.userId);
    const conversationId = conv.body.data._id;
    const conversationObjectId = new mongoose.Types.ObjectId(String(conversationId));

    const conversation =
      await Conversation.findById(conversationObjectId).select('encryptedKey keyVersion');
    // Crittografia reale: ogni messaggio seedato è cifrato con la conversazione key.
    const conversationKeyHex = decryptConversationKey(
      conversation.encryptedKey,
      conversation.keyVersion,
    );

    // Insert nativo per controllare i timestamp in modo deterministico
    // (createdAt distinti: il cursore pagina su createdAt).
    const baseTime = Date.now() - 120 * 1000;
    const docs = Array.from({ length: 120 }).map((_, i) => ({
      conversationId: conversationObjectId,
      sender: new mongoose.Types.ObjectId(String(userA.userId)),
      content: encryptMessage(`msg-${i}`, conversationKeyHex),
      isEncrypted: true,
      deliveredTo: [],
      readBy: [],
      createdAt: new Date(baseTime + i * 1000),
      updatedAt: new Date(baseTime + i * 1000),
      __v: 0,
    }));
    await Message.collection.insertMany(docs);

    const page1 = await getMessagesAs(userB, conversationId);
    expect(page1.status).toBe(200);
    expect(page1.body.data.messages).toHaveLength(50);
    const cursor1 = page1.body.data.nextCursor;
    expect(typeof cursor1).toBe('string');

    const page2 = await getMessagesAs(userB, conversationId, cursor1);
    expect(page2.body.data.messages).toHaveLength(50);
    const cursor2 = page2.body.data.nextCursor;
    expect(typeof cursor2).toBe('string');

    const page3 = await getMessagesAs(userB, conversationId, cursor2);
    expect(page3.body.data.messages).toHaveLength(20);
    expect(page3.body.data.nextCursor).toBeNull();

    const ids = [
      ...page1.body.data.messages,
      ...page2.body.data.messages,
      ...page3.body.data.messages,
    ].map((m) => String(m._id));

    expect(new Set(ids).size).toBe(120); // nessun duplicato
    const seededIds = docs.map((d) => String(d._id));
    expect(new Set(ids)).toEqual(new Set(seededIds)); // nessun buco

    // Ordinamento: il primo della prima pagina è il messaggio più recente.
    const times = page1.body.data.messages.map((m) => new Date(m.createdAt).getTime());
    expect(times).toEqual([...times].sort((a, b) => b - a));
  });

  // ─────────────────────────────────────────────────────────────
  // CASO 8 — Solo il mittente può eliminare
  // ─────────────────────────────────────────────────────────────
  it('8. solo il mittente può eliminare; il messaggio eliminato non compare più', async () => {
    const conv = await createConversationAs(userA, userB.userId);
    const conversationId = conv.body.data._id;

    const send = await sendAs(userA, conversationId, { text: 'da eliminare' });
    expect(send.status).toBe(201);
    const messageId = send.body.data._id;

    const forbidden = await deleteMessageAs(userB, conversationId, messageId);
    expect(forbidden.status).toBe(403);

    const deleted = await deleteMessageAs(userA, conversationId, messageId);
    expect(deleted.status).toBe(200);

    const list = await getMessagesAs(userA, conversationId);
    expect(list.status).toBe(200);
    expect(
      list.body.data.messages.find((m) => String(m._id) === String(messageId)),
    ).toBeUndefined();
  });

  // ─────────────────────────────────────────────────────────────
  // CASO 9 — 10 sendMessage concorrenti su conversazione x3dh
  // ─────────────────────────────────────────────────────────────
  describe('Caso 9 — concorrenza x3dh', () => {
    let conversationId;
    const TEXTS = Array.from({ length: 10 }).map((_, i) => `concorrente-${i}`);

    beforeEach(async () => {
      const conv = await seedX3dhConversation([userA.userId, userB.userId]);
      conversationId = conv._id.toString();
    });

    it('9a. tutti i messaggi concorrenti sono decifrabili', async () => {
      const results = await Promise.all(
        TEXTS.map((text) => sendAs(userA, conversationId, { text })),
      );
      expect(results.map((r) => r.status)).toEqual(Array(10).fill(201));

      const list = await getMessagesAs(userB, conversationId);
      expect(list.body.data.messages).toHaveLength(10);

      const decrypted = list.body.data.messages.map((m) => m.text);
      expect(decrypted.filter((t) => typeof t === 'string' && t.length > 0)).toHaveLength(10);
      expect(new Set(decrypted)).toEqual(new Set(TEXTS));
    });

    it('9b. invariante ratchet: gli indici dei messaggi concorrenti sono univoci', async () => {
      // Chiamata diretta al service (come farebbe il worker/consumer): garantisce
      // che i 10 task partano davvero in parallelo senza serializzazione di rete,
      // esponendo la read-modify-write non atomica su conversation.ratchetState.
      const results = await Promise.all(
        TEXTS.map((text) =>
          sendMessageService({
            userId: userA.userId,
            conversationId,
            text,
          }),
        ),
      );
      expect(results.map((r) => r.status)).toEqual(Array(10).fill(201));

      const stored = await Message.find({
        conversationId: new mongoose.Types.ObjectId(conversationId),
      }).lean();
      const indices = stored.map((d) => d.ratchetHeader?.messageIndex);

      expect(stored).toHaveLength(10);
      expect(new Set(indices).size).toBe(10);
    });
  });

  // ─────────────────────────────────────────────────────────────
  // CASO 10 — Rotazione ENCRYPTION_KEY_VERSION
  // ─────────────────────────────────────────────────────────────
  it('10. rotazione ENCRYPTION_KEY_VERSION: i messaggi vecchi restano leggibili', async () => {
    const conv = await createConversationAs(userA, userB.userId);
    const conversationId = conv.body.data._id;

    const oldText = 'messaggio-pre-rotazione';
    const sendOld = await sendAs(userA, conversationId, { text: oldText });
    expect(sendOld.status).toBe(201);

    const originalVersion = process.env.ENCRYPTION_KEY_VERSION;
    process.env.ENCRYPTION_KEY_VERSION = '2';
    let afterRotation;
    let readAfter;
    try {
      afterRotation = await sendAs(userA, conversationId, { text: 'messaggio-post-rotazione' });
      readAfter = await getMessagesAs(userB, conversationId);
    } finally {
      process.env.ENCRYPTION_KEY_VERSION = originalVersion;
    }

    expect(afterRotation.status).toBe(201);
    const texts = readAfter.body.data.messages.map((m) => m.text);
    expect(texts).toContain(oldText);
    expect(texts).toContain('messaggio-post-rotazione');
  });
});
