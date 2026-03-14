import mongoose from 'mongoose';
import Conversation from '../models/conversation.model.js';
import Message from '../models/message.model.js';
import User from '../models/user.model.js';
import {
  decryptConversationKey,
  encryptMessage as encMsg,
  decryptMessage as decMsg,
  generateConversationKey,
} from '../utils/crypto.js';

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

export async function getConversationsService({ userId }) {
  const me = await User.findById(userId).select('blockedUsers');
  const blocked = new Set((me?.blockedUsers || []).map((id) => id.toString()));

  const conversations = await Conversation.find({ participants: userId })
    .populate({
      path: 'participants',
      select: 'username name surname profileImage',
    })
    .populate({
      path: 'lastMessage',
      select: 'content text sender createdAt',
    })
    .sort({ updatedAt: -1 });

  const filtered = [];
  for (const conv of conversations) {
    const other = conv.participants.find((p) => p._id.toString() !== userId);
    if (!other) continue;
    if (blocked.has(other._id.toString())) continue;

    const unreadCount = await Message.countDocuments({
      conversationId: conv._id,
      sender: { $ne: new mongoose.Types.ObjectId(userId) },
      'readBy.user': { $ne: new mongoose.Types.ObjectId(userId) },
      deletedAt: { $exists: false },
    });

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

  const rawKeyHex = generateConversationKey();
  const masterHex = getMasterKeyHex();
  const encryptedKey = encMsg(rawKeyHex, masterHex);
  const keyVersion = process.env.ENCRYPTION_KEY_VERSION || '1';

  let conversation = await Conversation.findOne({
    participants: { $all: [meId, otherId] },
  });
  if (!conversation) {
    conversation = await Conversation.create({
      participants: [meId, otherId],
      encryptedKey,
      keyVersion,
    });
  }

  if (!conversation.encryptedKey?.ciphertext) {
    const regenHex = generateConversationKey();
    const regenEncrypted = encMsg(regenHex, masterHex);
    await Conversation.updateOne(
      { _id: conversation._id },
      { $set: { encryptedKey: regenEncrypted, keyVersion } },
    );
    conversation.encryptedKey = regenEncrypted;
    conversation.keyVersion = keyVersion;
  }

  conversation = await Conversation.findById(conversation._id)
    .populate({ path: 'participants', select: 'username name surname profileImage' })
    .populate({ path: 'lastMessage', select: 'content text sender createdAt' });

  return {
    status: 200,
    body: {
      success: true,
      message: 'Conversazione pronta',
      data: conversation,
    },
  };
}

export async function getMessagesService({ userId, conversationId, cursor }) {
  const conversation = await Conversation.findById(conversationId).select(
    'participants encryptedKey keyVersion',
  );
  if (
    !conversation ||
    !conversation.participants.map((id) => id.toString()).includes(userId.toString())
  ) {
    return { status: 404, body: { success: false, message: 'Conversazione non trovata' } };
  }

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

  const messages = await Message.find(query).sort({ createdAt: -1 }).limit(limit);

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
      readBy: m.readBy,
      read: m.read,
      createdAt: m.createdAt,
      updatedAt: m.updatedAt,
      text,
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

export async function sendMessageService({ userId, conversationId, text, io }) {
  if (!text || typeof text !== 'string' || text.trim().length === 0) {
    return { status: 400, body: { success: false, message: 'Testo obbligatorio' } };
  }

  const conversation = await Conversation.findById(conversationId).select(
    'participants encryptedKey keyVersion',
  );
  if (
    !conversation ||
    !conversation.participants.map((id) => id.toString()).includes(userId.toString())
  ) {
    return { status: 404, body: { success: false, message: 'Conversazione non trovata' } };
  }

  const ck = safeDecryptConversationKey(conversation.encryptedKey, conversation.keyVersion);
  const keyForEnc = ck || getMasterKeyHex();
  const { ciphertext, iv, authTag } = encMsg(text.trim(), keyForEnc);
  const msg = await Message.create({
    conversationId,
    sender: userId,
    content: { ciphertext, iv, authTag },
    isEncrypted: Boolean(ck),
    readBy: [{ user: userId, readAt: new Date() }],
  });

  try {
    await Conversation.findByIdAndUpdate(conversationId, {
      lastMessage: msg._id,
      updatedAt: new Date(),
    });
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
          text: text.trim(),
          createdAt: msg.createdAt,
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
        text: text.trim(),
        createdAt: msg.createdAt,
      },
    },
  };
}

export async function deleteMessageService({ userId, conversationId, messageId }) {
  const message = await Message.findOne({
    _id: messageId,
    conversationId,
  }).select('sender');

  if (!message) {
    return { status: 404, body: { success: false, message: 'Messaggio non trovato' } };
  }
  if (message.sender.toString() !== userId.toString()) {
    return { status: 403, body: { success: false, message: 'Non autorizzato' } };
  }

  await Message.updateOne(
    { _id: messageId },
    { $set: { deletedAt: new Date() } },
    { strict: false },
  );

  return {
    status: 200,
    body: { success: true, message: 'Messaggio eliminato', data: null },
  };
}

export async function markAsReadService({ userId, conversationId, io }) {
  const conversation = await Conversation.findById(conversationId).select('participants');
  if (
    !conversation ||
    !conversation.participants.map((id) => id.toString()).includes(userId.toString())
  ) {
    return { status: 404, body: { success: false, message: 'Conversazione non trovata' } };
  }

  await Message.updateMany(
    {
      conversationId,
      'readBy.user': { $ne: userId },
      sender: { $ne: userId },
      deletedAt: { $exists: false },
    },
    {
      $addToSet: {
        readBy: { user: userId, readAt: new Date() },
      },
    },
  );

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

  const unreadCount = await Message.countDocuments({
    conversationId,
    sender: { $ne: new mongoose.Types.ObjectId(userId) },
    'readBy.user': { $ne: new mongoose.Types.ObjectId(userId) },
    deletedAt: { $exists: false },
  });

  return {
    status: 200,
    body: {
      success: true,
      message: 'Messaggi segnati come letti',
      data: { unreadCount },
    },
  };
}

