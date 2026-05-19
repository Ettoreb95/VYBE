import mongoose from 'mongoose';
import ConversationRepository from '../repositories/conversation.repository.js';
import MessageRepository from '../repositories/message.repository.js';
import User from '../models/user.model.js';
import fs from 'fs';
import {
  decryptConversationKey,
  encryptMessage as encMsg,
  decryptMessage as decMsg,
  generateConversationKey,
} from '../utils/crypto.js';
import { withSpan } from '../monitoring/tracing-config.js';
import { cloudinary } from '../config/cloudinary.js';

function getMasterKeyHex() {
  return (process.env.MASTER_ENCRYPTION_KEY || 'a'.repeat(64)).slice(0, 64);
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
  const rawKeyHex = generateConversationKey();
  const encryptedKey = encMsg(rawKeyHex, masterHex);
  const conversation = await ConversationRepository.upsertByParticipantsKey(participantsKey, {
    participants: [meId, otherId],
    participantsKey,
    encryptedKey,
    keyVersion,
  });

  if (!conversation.encryptedKey?.ciphertext) {
    const regenHex = generateConversationKey();
    const regenEncrypted = encMsg(regenHex, masterHex);
    await ConversationRepository.updateById(conversation._id, {
      $set: { encryptedKey: regenEncrypted, keyVersion },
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
    'participants encryptedKey keyVersion',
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
  if (cursor) {
    const c = new Date(cursor);
    if (!isNaN(c.getTime())) {
      query.createdAt = { $lt: c };
    }
  }

  const messages = await MessageRepository.find(query).sort({ createdAt: -1 }).limit(limit);

  const hasMore = messages.length === limit;
  const nextCursor = hasMore ? messages[messages.length - 1].createdAt.toISOString() : null;

  const ck = safeDecryptConversationKey(conversation.encryptedKey, conversation.keyVersion);
  const serialized = messages.map((m) => {
    const decryptedText = safeDecryptMessageContent(m.content, ck);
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

export async function sendMessageService({ userId, conversationId, text, files, io }) {
  return withSpan('MessageService.sendMessage', async (span) => {
    if (span) {
      span.setAttribute('message.user_id', String(userId));
      span.setAttribute('message.conversation_id', String(conversationId));
    }
    const normalizedText = typeof text === 'string' ? text.trim() : '';
    const normalizedFiles = Array.isArray(files) ? files : [];
    const hasText = normalizedText.length > 0;
    const hasFiles = normalizedFiles.length > 0;

    if (!hasText && !hasFiles) {
      return { status: 400, body: { success: false, message: 'Testo o file obbligatorio' } };
    }

    const conversation = await ConversationRepository.findById(conversationId).select(
      'participants encryptedKey keyVersion',
    );
    if (
      !conversation ||
      !conversation.participants.map((id) => id.toString()).includes(userId.toString())
    ) {
      return { status: 404, body: { success: false, message: 'Conversazione non trovata' } };
    }

    let attachments = [];
    if (hasFiles) {
      try {
        attachments = await Promise.all(normalizedFiles.map((f) => uploadMessageAttachment(f)));
      } catch (_error) {
        return { status: 500, body: { success: false, message: 'Upload allegato fallito' } };
      }
    }

    let content;
    let isEncrypted = false;
    if (hasText) {
      const ck = safeDecryptConversationKey(conversation.encryptedKey, conversation.keyVersion);
      const keyForEnc = ck || getMasterKeyHex();
      const { ciphertext, iv, authTag } = encMsg(normalizedText, keyForEnc);
      content = { ciphertext, iv, authTag };
      isEncrypted = Boolean(ck);
    }

    const msg = await MessageRepository.create({
      conversationId,
      sender: userId,
      content,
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
