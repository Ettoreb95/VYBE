import mongoose from 'mongoose';
import ConversationRepository from '../repositories/conversation.repository.js';
import MessageRepository from '../repositories/message.repository.js';
import User from '../models/user.model.js';
import fs from 'fs';
import {
  decryptConversationKey,
  encryptMessage as encMsg,
  decryptMessage as decMsg,
  decryptField,
  encryptField,
  generateConversationKey,
} from '../utils/crypto.js';
import { withSpan } from '../monitoring/tracing-config.js';
import { cloudinary } from '../config/cloudinary.js';
import { computeSharedSecretInitiator, generateEphemeralKeyPair } from '../utils/x3dh.js';
import crypto from 'crypto';
import { ratchetEncrypt, ratchetDecrypt } from '../utils/doubleRatchet.js';
import { deriveAttachmentKey, uploadEncryptedBlobToCloudinary } from './media.service.js';
import logger from '../utils/logger.js';

function getMasterKeyHex() {
  const raw = process.env.MASTER_ENCRYPTION_KEY;
  if (!raw) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('MASTER_ENCRYPTION_KEY_MISSING');
    }
    return 'a'.repeat(64);
  }
  return String(raw).slice(0, 64);
}

if (process.env.NODE_ENV === 'production') {
  getMasterKeyHex();
}

function safeDecryptConversationKey(encryptedKey, keyVersion) {
  try {
    return encryptedKey ? decryptConversationKey(encryptedKey, keyVersion) : null;
  } catch {
    return null;
  }
}

function safeDecryptMessageContent(content, conversationKey) {
  if (!content?.ciphertext || !conversationKey) return null;
  try {
    return decMsg(content.ciphertext, content.iv, content.authTag, conversationKey);
  } catch {
    return null;
  }
}

function deriveRootKeyHexFromConversationKeyHex(conversationKeyHex) {
  const buf = Buffer.from(String(conversationKeyHex || ''), 'hex');
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function deriveInitialChainKeys(rootKeyHex) {
  const key = Buffer.from(String(rootKeyHex || ''), 'hex');
  const sending = crypto.createHmac('sha256', key).update('DR:CKS').digest('hex');
  const receiving = crypto.createHmac('sha256', key).update('DR:CKR').digest('hex');
  return { sendingChainKeyHex: sending, receivingChainKeyHex: receiving };
}

/**
 * Cursore composito per la paginazione dei messaggi: "<createdAt ISO>_<_id>".
 * createdAt da solo non è univoco, quindi due messaggi con lo stesso timestamp
 * a cavallo del limite verrebbero saltati o duplicati.
 * Accetta anche il formato legacy (solo createdAt ISO) per retrocompatibilità.
 * Ritorna null se il cursore è assente o non valido.
 */
function parseMessageCursor(cursor) {
  if (!cursor || typeof cursor !== 'string') return null;

  const sepIndex = cursor.lastIndexOf('_');
  const hasId = sepIndex > 0;
  const rawDate = hasId ? cursor.slice(0, sepIndex) : cursor;
  const rawId = hasId ? cursor.slice(sepIndex + 1) : null;

  const createdAt = new Date(rawDate);
  if (isNaN(createdAt.getTime())) return null;

  if (rawId) {
    if (!mongoose.isValidObjectId(rawId)) return null;
    return { createdAt, id: new mongoose.Types.ObjectId(rawId) };
  }

  return { createdAt, id: null };
}

function decryptRatchetStateFromDb(ratchetState) {
  if (!ratchetState) return null;
  const rootKeyHex = ratchetState.rootKey ? decryptField(String(ratchetState.rootKey)) : null;
  const sendingChainKeyHex = ratchetState.sendingChainKey
    ? decryptField(String(ratchetState.sendingChainKey))
    : null;
  const receivingChainKeyHex = ratchetState.receivingChainKey
    ? decryptField(String(ratchetState.receivingChainKey))
    : null;
  const messageIndex = Number(ratchetState.messageIndex || 0);
  const skippedKeys = Array.isArray(ratchetState.skippedKeys)
    ? ratchetState.skippedKeys
        .map((k) => ({
          header: String(k?.header || ''),
          messageKeyHex: k?.messageKey ? decryptField(String(k.messageKey)) : '',
          createdAt: k?.createdAt ? new Date(k.createdAt) : new Date(),
        }))
        .filter((k) => k.header && /^[0-9a-f]{64}$/i.test(k.messageKeyHex))
    : [];

  if (!rootKeyHex) return null;
  return {
    rootKeyHex,
    sendingChainKeyHex: sendingChainKeyHex || null,
    receivingChainKeyHex: receivingChainKeyHex || null,
    sendingMessageIndex: messageIndex,
    receivingMessageIndex: 0,
    messageIndex,
    previousChainLength: 0,
    skippedKeys,
  };
}

function encryptRatchetStateForDb(ratchetState) {
  if (!ratchetState?.rootKeyHex) return null;
  const rootKey = encryptField(String(ratchetState.rootKeyHex));
  const sendingChainKey = ratchetState.sendingChainKeyHex
    ? encryptField(String(ratchetState.sendingChainKeyHex))
    : null;
  const receivingChainKey = ratchetState.receivingChainKeyHex
    ? encryptField(String(ratchetState.receivingChainKeyHex))
    : null;
  const messageIndex = Number(ratchetState.sendingMessageIndex || ratchetState.messageIndex || 0);
  const skipped = Array.isArray(ratchetState.skippedKeys) ? ratchetState.skippedKeys : [];
  const trimmed = skipped.slice(-50);
  const skippedKeys = trimmed
    .map((k) => ({
      header: String(k?.header || ''),
      messageKey: k?.messageKeyHex ? encryptField(String(k.messageKeyHex)) : null,
      createdAt: k?.createdAt ? new Date(k.createdAt) : new Date(),
    }))
    .filter((k) => k.header && k.messageKey);

  return {
    rootKey,
    sendingChainKey,
    receivingChainKey,
    messageIndex,
    skippedKeys,
  };
}

async function uploadMessageAttachment(file) {
  const mimetype = String(file?.mimetype || '');
  const resourceType = mimetype.startsWith('video/')
    ? 'video'
    : mimetype.startsWith('image/')
      ? 'image'
      : 'raw';

  try {
    const result = await cloudinary.uploader.upload_large(file.path, {
      folder: 'vybe/messages',
      resource_type: resourceType,
      use_filename: true,
      unique_filename: true,
      overwrite: false,
    });

    return {
      url: result.secure_url,
      publicId: result.public_id,
      resourceType: result.resource_type,
      originalName: file.originalname,
      mimetype,
      size: file.size,
    };
  } finally {
    try {
      await fs.promises.unlink(file.path);
    } catch {}
  }
}

function normalizeClientAttachments(input) {
  const arr = Array.isArray(input) ? input : [];
  return arr
    .map((a) => ({
      url: a?.url ? String(a.url) : null,
      publicId: a?.publicId ? String(a.publicId) : null,
      resourceType: a?.resourceType ? String(a.resourceType) : null,
      originalName: a?.originalName ? String(a.originalName) : null,
      mimetype: a?.mimetype ? String(a.mimetype) : null,
      size: typeof a?.size === 'number' ? a.size : a?.size != null ? Number(a.size) : null,
      isEncrypted: Boolean(a?.isEncrypted),
      attachmentKey: a?.attachmentKey
        ? {
            ciphertext: a.attachmentKey.ciphertext ? String(a.attachmentKey.ciphertext) : null,
            iv: a.attachmentKey.iv ? String(a.attachmentKey.iv) : null,
            authTag: a.attachmentKey.authTag ? String(a.attachmentKey.authTag) : null,
          }
        : null,
    }))
    .filter((a) => a.url);
}

export async function uploadEncryptedMessageAttachmentService({
  userId,
  conversationId,
  file,
  attachmentId,
}) {
  if (!conversationId) {
    return {
      status: 400,
      body: { success: false, message: 'conversationId obbligatorio', data: null },
    };
  }
  if (!file?.path) {
    return {
      status: 400,
      body: { success: false, message: 'encryptedFile obbligatorio', data: null },
    };
  }
  if (!attachmentId) {
    return {
      status: 400,
      body: { success: false, message: 'attachmentId obbligatorio', data: null },
    };
  }

  const conversation = await ConversationRepository.findById(conversationId).select(
    'participants encryptedKey keyVersion keyAgreementType',
  );
  if (
    !conversation ||
    !conversation.participants.map((id) => id.toString()).includes(userId.toString())
  ) {
    return {
      status: 404,
      body: { success: false, message: 'Conversazione non trovata', data: null },
    };
  }
  if (conversation.keyAgreementType !== 'x3dh') {
    return {
      status: 400,
      body: { success: false, message: 'Upload cifrato non disponibile', data: null },
    };
  }

  const ck = safeDecryptConversationKey(conversation.encryptedKey, conversation.keyVersion);
  if (!ck) {
    return {
      status: 503,
      body: {
        success: false,
        code: 'E2E_KEY_UNAVAILABLE',
        message: 'Impossibile cifrare il messaggio. Riprova.',
        data: null,
      },
    };
  }

  const attachmentKeyHex = deriveAttachmentKey(ck, String(attachmentId));
  const attachmentKeyEncrypted = encMsg(attachmentKeyHex, ck);
  const uploaded = await uploadEncryptedBlobToCloudinary(file.path, {
    folder: 'messages-encrypted',
    publicId: String(attachmentId),
  });

  return {
    status: 200,
    body: {
      success: true,
      message: 'Upload completato',
      data: {
        publicId: uploaded.publicId,
        url: uploaded.url,
        attachmentKeyEncrypted,
      },
    },
  };
}

export async function getConversationsService({ userId }) {
  const me = await User.findById(userId).select('blockedUsers');
  const blocked = new Set((me?.blockedUsers || []).map((id) => id.toString()));

  const conversations = await ConversationRepository.find({ participants: userId })
    .populate({
      path: 'participants',
      select: 'username name surname profileImage',
    })
    .populate({
      path: 'lastMessage',
      select: 'content text sender createdAt',
    })
    .sort({ updatedAt: -1 });

  const conversationIds = conversations.map((c) => c._id);
  const unreadMap = await MessageRepository.unreadCounts(
    conversationIds,
    new mongoose.Types.ObjectId(userId),
  );

  const filtered = [];
  for (const conv of conversations) {
    const other = conv.participants.find((p) => p._id.toString() !== userId);
    if (!other) continue;
    if (blocked.has(other._id.toString())) continue;

    const unreadCount = unreadMap[conv._id.toString()] || 0;

    let lastMessage = null;
    if (conv.lastMessage) {
      const lm = conv.lastMessage;
      const ck = safeDecryptConversationKey(conv.encryptedKey, conv.keyVersion);
      const decryptedText = safeDecryptMessageContent(lm.content, ck);
      const text = decryptedText || lm?.text || null;
      lastMessage = {
        _id: lm._id,
        sender: lm.sender,
        createdAt: lm.createdAt,
        text,
      };
    }

    filtered.push({
      _id: conv._id,
      participants: conv.participants,
      lastMessage,
      updatedAt: conv.updatedAt,
      unreadCount,
    });
  }

  return {
    status: 200,
    body: {
      success: true,
      message: 'Conversazioni caricate',
      data: filtered,
    },
  };
}

export async function getOrCreateConversationService({ userId, otherUserIdParam }) {
  if (!otherUserIdParam || otherUserIdParam === userId) {
    return { status: 400, body: { success: false, message: 'userId non valido' } };
  }
  if (!mongoose.Types.ObjectId.isValid(otherUserIdParam)) {
    return { status: 400, body: { success: false, message: 'userId non valido' } };
  }

  const meId = new mongoose.Types.ObjectId(String(userId));
  const otherId = new mongoose.Types.ObjectId(String(otherUserIdParam));

  const otherExists = await User.exists({ _id: otherId });
  if (!otherExists) {
    return { status: 404, body: { success: false, message: 'Utente non trovato' } };
  }

  const me = await User.findById(meId).select('blockedUsers');
  if (me?.blockedUsers?.some((id) => id.toString() === otherId.toString())) {
    return { status: 403, body: { success: false, message: 'Utente bloccato' } };
  }

  const masterHex = getMasterKeyHex();
  const keyVersion = process.env.ENCRYPTION_KEY_VERSION || '1';

  const participantsKey = [meId.toString(), otherId.toString()].sort().join(':');
  const existing = await ConversationRepository.findByParticipantsKey(participantsKey);
  if (existing) {
    const populated = await ConversationRepository.findById(existing._id)
      .populate({ path: 'participants', select: 'username name surname profileImage' })
      .populate({ path: 'lastMessage', select: 'content text sender createdAt' });

    return {
      status: 200,
      body: {
        success: true,
        message: 'Conversazione pronta',
        data: populated,
      },
    };
  }

  const conversationObjectId = new mongoose.Types.ObjectId();

  const [meKeys, otherKeys] = await Promise.all([
    User.findById(meId).select('publicKey +encryptedPrivateKey encryptedPrivateKey'),
    User.findById(otherId).select('publicKey'),
  ]);

  const mePublicKey = meKeys?.publicKey ? String(meKeys.publicKey) : null;
  const otherPublicKey = otherKeys?.publicKey ? String(otherKeys.publicKey) : null;
  let mePrivateKeyBase64 =
    meKeys?.encryptedPrivateKey != null ? String(meKeys.encryptedPrivateKey) : null;
  if (mePrivateKeyBase64) {
    try {
      mePrivateKeyBase64 = decryptField(mePrivateKeyBase64);
    } catch {}
  }

  let encryptedKey;
  let ephemeralPublicKey = null;
  let keyAgreementType = 'server';
  let ratchetState = null;

  if (mePublicKey && otherPublicKey && mePrivateKeyBase64) {
    const { ephemeralPrivateKeyBase64 } = generateEphemeralKeyPair();
    const x3dh = computeSharedSecretInitiator({
      initiatorPrivateKeyBase64: mePrivateKeyBase64,
      recipientPublicKeyBase64: otherPublicKey,
      ephemeralPrivateKeyBase64,
      conversationId: conversationObjectId.toString(),
    });
    encryptedKey = encMsg(x3dh.sharedKeyHex, masterHex);
    ephemeralPublicKey = x3dh.ephemeralPublicKeyBase64;
    keyAgreementType = 'x3dh';
    const ckHex = safeDecryptConversationKey(encryptedKey, keyVersion);
    if (ckHex) {
      const rootKeyHex = deriveRootKeyHexFromConversationKeyHex(ckHex);
      const { sendingChainKeyHex, receivingChainKeyHex } = deriveInitialChainKeys(rootKeyHex);
      ratchetState = encryptRatchetStateForDb({
        rootKeyHex,
        sendingChainKeyHex,
        receivingChainKeyHex,
        sendingMessageIndex: 0,
        skippedKeys: [],
      });
    }
  } else {
    const rawKeyHex = generateConversationKey();
    encryptedKey = encMsg(rawKeyHex, masterHex);
  }

  let conversation;
  try {
    conversation = await ConversationRepository.create({
      _id: conversationObjectId,
      participants: [meId, otherId],
      participantsKey,
      encryptedKey,
      keyVersion,
      ephemeralPublicKey,
      keyAgreementType,
      ratchetState,
    });
  } catch (err) {
    if (err?.code === 11000) {
      const dup = await ConversationRepository.findByParticipantsKey(participantsKey);
      if (dup) {
        const populatedDup = await ConversationRepository.findById(dup._id)
          .populate({ path: 'participants', select: 'username name surname profileImage' })
          .populate({ path: 'lastMessage', select: 'content text sender createdAt' });

        return {
          status: 200,
          body: {
            success: true,
            message: 'Conversazione pronta',
            data: populatedDup,
          },
        };
      }
    }
    throw err;
  }

  if (!conversation.encryptedKey?.ciphertext) {
    const regenHex = generateConversationKey();
    const regenEncrypted = encMsg(regenHex, masterHex);
    await ConversationRepository.updateById(conversation._id, {
      $set: {
        encryptedKey: regenEncrypted,
        keyVersion,
        ephemeralPublicKey: null,
        keyAgreementType: 'server',
      },
    });
  }

  const populated = await ConversationRepository.findById(conversation._id)
    .populate({ path: 'participants', select: 'username name surname profileImage' })
    .populate({ path: 'lastMessage', select: 'content text sender createdAt' });

  return {
    status: 200,
    body: {
      success: true,
      message: 'Conversazione pronta',
      data: populated,
    },
  };
}

export async function getMessagesService({ userId, conversationId, cursor }) {
  const conversation = await ConversationRepository.findById(conversationId).select(
    'participants encryptedKey keyVersion keyAgreementType ratchetState ephemeralPublicKey',
  );
  if (
    !conversation ||
    !conversation.participants.map((id) => id.toString()).includes(userId.toString())
  ) {
    return { status: 404, body: { success: false, message: 'Conversazione non trovata' } };
  }

  await MessageRepository.markAsDelivered(conversationId, userId);

  const limit = 50;
  const query = {
    conversationId,
    deletedAt: { $exists: false },
  };

  // Cursore composito (createdAt, _id): replica la comparazione "tuple" così
  // i messaggi con createdAt identico non vengono né saltati né duplicati.
  const parsedCursor = parseMessageCursor(cursor);
  if (parsedCursor) {
    query.$or = parsedCursor.id
      ? [
          { createdAt: { $lt: parsedCursor.createdAt } },
          { createdAt: parsedCursor.createdAt, _id: { $lt: parsedCursor.id } },
        ]
      : [{ createdAt: { $lt: parsedCursor.createdAt } }];
  }

  const messages = await MessageRepository.find(query)
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit);

  const hasMore = messages.length === limit;
  const lastMessage = messages[messages.length - 1];
  const nextCursor =
    hasMore && lastMessage
      ? `${new Date(lastMessage.createdAt).toISOString()}_${String(lastMessage._id)}`
      : null;

  const ck = safeDecryptConversationKey(conversation.encryptedKey, conversation.keyVersion);

  let ratchetTextById = null;
  if (conversation.keyAgreementType === 'x3dh' && conversation.ratchetState?.rootKey) {
    try {
      const decrypted = decryptRatchetStateFromDb(conversation.ratchetState);
      if (decrypted?.rootKeyHex) {
        // Lo stato ratchet è condiviso per conversazione e la cifratura avanza
        // sempre la "sending chain" (ratchetEncrypt usa sendingChainKeyHex).
        // Il reader deve quindi avanzare la STESSA catena dal suo inizio: usare
        // la receiving chain (derivata con un'etichetta HKDF diversa, 'DR:CKR')
        // produce message key diverse e nessun messaggio è decifrabile.
        const { sendingChainKeyHex } = deriveInitialChainKeys(decrypted.rootKeyHex);
        let st = {
          rootKeyHex: decrypted.rootKeyHex,
          sendingChainKeyHex,
          receivingChainKeyHex: sendingChainKeyHex,
          localKeyPair: {
            publicKeyBase64: String(conversation.ephemeralPublicKey || ''),
            privateKeyBase64: '',
          },
          remotePublicKeyBase64: String(conversation.ephemeralPublicKey || ''),
          sendingMessageIndex: 0,
          receivingMessageIndex: 0,
          messageIndex: 0,
          previousChainLength: 0,
          skippedKeys: [],
        };

        const ratchetMsgs = messages
          .filter((m) => m?.ratchetHeader?.messageIndex != null && m?.content?.ciphertext)
          .slice()
          .sort(
            (a, b) => Number(a.ratchetHeader.messageIndex) - Number(b.ratchetHeader.messageIndex),
          );

        ratchetTextById = new Map();
        for (const m of ratchetMsgs) {
          try {
            const out = ratchetDecrypt({
              ratchetState: st,
              encryptedMessage: {
                ciphertext: m.content.ciphertext,
                iv: m.content.iv,
                authTag: m.content.authTag,
                ratchetHeader: m.ratchetHeader,
              },
            });
            st = out.nextRatchetState;
            ratchetTextById.set(String(m._id), out.plaintext);
          } catch (err) {
            // Non inghiottire l'errore: un fallimento di ratchetDecrypt indica
            // disallineamento di chain/indice ed è un segnale critico di integrità.
            logger.error('ratchetDecrypt failed', {
              conversationId: String(conversationId),
              messageId: String(m._id),
              messageIndex: m?.ratchetHeader?.messageIndex,
              error: String(err?.message || err),
            });
            ratchetTextById.set(String(m._id), null);
          }
        }
      }
    } catch (err) {
      logger.error('ratchetState init failed', {
        conversationId: String(conversationId),
        error: String(err?.message || err),
      });
    }
  }

  const serialized = messages.map((m) => {
    const ratchetText = ratchetTextById ? ratchetTextById.get(String(m._id)) : null;
    const decryptedText = ratchetText ?? safeDecryptMessageContent(m.content, ck);
    const text = decryptedText || m.text || null;
    return {
      _id: m._id,
      conversationId: m.conversationId,
      sender: m.sender,
      deliveredTo: m.deliveredTo,
      readBy: m.readBy,
      read: m.read,
      createdAt: m.createdAt,
      updatedAt: m.updatedAt,
      text,
      attachments: Array.isArray(m.attachments) ? m.attachments : [],
    };
  });

  return {
    status: 200,
    body: {
      success: true,
      message: 'Messaggi caricati',
      data: { messages: serialized, nextCursor },
    },
  };
}

export async function sendMessageService({
  userId,
  conversationId,
  text,
  files,
  attachments: attachmentsInput,
  io,
}) {
  return withSpan('MessageService.sendMessage', async (span) => {
    if (span) {
      span.setAttribute('message.user_id', String(userId));
      span.setAttribute('message.conversation_id', String(conversationId));
    }
    try {
      const normalizedText = typeof text === 'string' ? text.trim() : '';
      const normalizedFiles = Array.isArray(files) ? files : [];
      const hasText = normalizedText.length > 0;
      const hasFiles = normalizedFiles.length > 0;
      const normalizedClientAttachments = normalizeClientAttachments(attachmentsInput);
      const hasClientAttachments = normalizedClientAttachments.length > 0;

      if (!hasText && !hasFiles && !hasClientAttachments) {
        return { status: 400, body: { success: false, message: 'Testo o file obbligatorio' } };
      }

      const conversation = await ConversationRepository.findById(conversationId).select(
        'participants encryptedKey keyVersion keyAgreementType ratchetState ephemeralPublicKey',
      );
      if (
        !conversation ||
        !conversation.participants.map((id) => id.toString()).includes(userId.toString())
      ) {
        return { status: 404, body: { success: false, message: 'Conversazione non trovata' } };
      }

      let attachments = [];
      if (conversation.keyAgreementType === 'x3dh' && hasFiles) {
        return {
          status: 400,
          body: {
            success: false,
            code: 'E2E_PLAINTEXT_ATTACHMENT_FORBIDDEN',
            message: 'Allegati in chiaro non consentiti per conversazioni E2E',
            data: null,
          },
        };
      }
      if (hasFiles) {
        try {
          attachments = await Promise.all(normalizedFiles.map((f) => uploadMessageAttachment(f)));
        } catch (_error) {
          return { status: 500, body: { success: false, message: 'Upload allegato fallito' } };
        }
      }
      if (!hasFiles && hasClientAttachments) {
        if (conversation.keyAgreementType === 'x3dh') {
          const invalid = normalizedClientAttachments.some((a) => {
            const k = a.attachmentKey;
            return !a.isEncrypted || !k?.ciphertext || !k?.iv || !k?.authTag;
          });
          if (invalid) {
            return {
              status: 400,
              body: {
                success: false,
                code: 'E2E_ATTACHMENT_INVALID',
                message: 'Attachment cifrato non valido',
                data: null,
              },
            };
          }
        }
        attachments = normalizedClientAttachments.map((a) => ({
          ...a,
          isEncrypted: conversation.keyAgreementType === 'x3dh' ? true : Boolean(a.isEncrypted),
        }));
      }

      let content;
      let ratchetHeader;
      let isEncrypted = false;
      if (hasText) {
        const ck = safeDecryptConversationKey(conversation.encryptedKey, conversation.keyVersion);
        if (!ck) {
          throw new Error('E2E_KEY_UNAVAILABLE: conversation key could not be decrypted');
        }
        if (conversation.keyAgreementType === 'x3dh') {
          const eph = String(conversation.ephemeralPublicKey || '');
          // Avanzamento atomico dello stato ratchet (CAS su messageIndex).
          // Un read-modify-write semplice perde gli update in concorrenza e
          // riusa lo stesso messageIndex, producendo indici duplicati.
          const MAX_RATCHET_ATTEMPTS = 50;
          let out = null;
          let current = conversation;

          for (let attempt = 0; attempt < MAX_RATCHET_ATTEMPTS; attempt += 1) {
            let st = null;
            try {
              st = decryptRatchetStateFromDb(current.ratchetState);
            } catch {}

            if (!st?.rootKeyHex) {
              const rootKeyHex = deriveRootKeyHexFromConversationKeyHex(ck);
              const { sendingChainKeyHex, receivingChainKeyHex } =
                deriveInitialChainKeys(rootKeyHex);
              st = {
                rootKeyHex,
                sendingChainKeyHex,
                receivingChainKeyHex,
                sendingMessageIndex: 0,
                receivingMessageIndex: 0,
                messageIndex: 0,
                previousChainLength: 0,
                skippedKeys: [],
              };
            }

            const expectedIndex = Number(st.sendingMessageIndex || 0);
            const candidate = ratchetEncrypt({
              ratchetState: {
                ...st,
                localKeyPair: { publicKeyBase64: eph, privateKeyBase64: '' },
                remotePublicKeyBase64: eph,
              },
              plaintext: normalizedText,
            });

            const nextDb = encryptRatchetStateForDb(candidate.nextRatchetState);
            // Se lo stato non è ancora persistito, il CAS deve matchare l'assenza
            // di rootKey; altrimenti matcha l'indice atteso.
            const hasPersisted = Boolean(current.ratchetState?.rootKey);
            const filter = hasPersisted
              ? { _id: conversationId, 'ratchetState.messageIndex': expectedIndex }
              : { _id: conversationId, 'ratchetState.rootKey': null };

            const updated = await ConversationRepository.findOneAndUpdate(filter, {
              $set: { ratchetState: nextDb },
            });

            if (updated) {
              out = candidate;
              break;
            }

            // CAS fallito: un writer concorrente ha già avanzato lo stato. Rileggi e ritenta.
            current = await ConversationRepository.findById(conversationId).select(
              'participants encryptedKey keyVersion keyAgreementType ratchetState ephemeralPublicKey',
            );
          }

          if (!out) {
            throw new Error('RATCHET_STATE_CONFLICT: impossibile avanzare lo stato ratchet');
          }

          content = { ciphertext: out.ciphertext, iv: out.iv, authTag: out.authTag };
          ratchetHeader = out.ratchetHeader;
          isEncrypted = true;
        } else {
          const { ciphertext, iv, authTag } = encMsg(normalizedText, ck);
          content = { ciphertext, iv, authTag };
          isEncrypted = true;
        }
      }

      const msg = await MessageRepository.create({
        conversationId,
        sender: userId,
        content,
        ratchetHeader,
        isEncrypted,
        attachments,
        deliveredTo: [],
        readBy: [{ user: userId, readAt: new Date() }],
      });

      try {
        await ConversationRepository.updateLastMessage(conversationId, msg._id);
      } catch {}

      const otherId = conversation.participants
        .map((id) => id.toString())
        .find((id) => id !== userId.toString());

      try {
        if (io && otherId) {
          io.to(otherId).emit('sendMessage', {
            conversationId,
            message: {
              _id: msg._id,
              conversationId,
              sender: userId,
              text: hasText ? normalizedText : null,
              attachments,
              createdAt: msg.createdAt,
              deliveredTo: [],
              readBy: msg.readBy,
            },
          });
        }
      } catch {}

      return {
        status: 201,
        body: {
          success: true,
          message: 'Messaggio inviato',
          data: {
            _id: msg._id,
            conversationId,
            sender: userId,
            text: hasText ? normalizedText : null,
            attachments,
            createdAt: msg.createdAt,
            deliveredTo: [],
            readBy: msg.readBy,
          },
        },
      };
    } catch (error) {
      if (String(error?.message || '').startsWith('E2E_KEY_UNAVAILABLE')) {
        if (span) span.setAttribute('message.e2e_error', 'E2E_KEY_UNAVAILABLE');
        return {
          status: 503,
          body: {
            success: false,
            code: 'E2E_KEY_UNAVAILABLE',
            message: 'Impossibile cifrare il messaggio. Riprova.',
            data: null,
          },
        };
      }
      throw error;
    }
  });
}

export async function deleteMessageService({ userId, conversationId, messageId }) {
  const message = await MessageRepository.findOne({
    _id: messageId,
    conversationId,
  }).select('sender');

  if (!message) {
    return { status: 404, body: { success: false, message: 'Messaggio non trovato' } };
  }
  if (message.sender.toString() !== userId.toString()) {
    return { status: 403, body: { success: false, message: 'Non autorizzato' } };
  }

  await MessageRepository.softDeleteById(messageId);

  return {
    status: 200,
    body: { success: true, message: 'Messaggio eliminato', data: null },
  };
}

export async function markAsReadService({ userId, conversationId, io }) {
  const conversation = await ConversationRepository.findById(conversationId).select('participants');
  if (
    !conversation ||
    !conversation.participants.map((id) => id.toString()).includes(userId.toString())
  ) {
    return { status: 404, body: { success: false, message: 'Conversazione non trovata' } };
  }

  await MessageRepository.markAsDelivered(conversationId, userId);
  await MessageRepository.markAsRead(conversationId, userId);

  const otherId = conversation.participants
    .map((id) => id.toString())
    .find((id) => id !== userId.toString());

  try {
    if (io && otherId) {
      io.to(otherId).emit('messageRead', {
        conversationId,
        readerId: userId,
      });
    }
  } catch {}

  const unreadCount = await MessageRepository.unreadCount(
    conversationId,
    new mongoose.Types.ObjectId(userId),
  );

  return {
    status: 200,
    body: {
      success: true,
      message: 'Messaggi segnati come letti',
      data: { unreadCount },
    },
  };
}
