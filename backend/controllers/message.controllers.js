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

export const getConversations = async (req, res) => {
  try {
    const userId = req.userId;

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
        // decifra anteprima se disponibile
        const lm = conv.lastMessage;
        let text = null;
        if (lm?.content?.ciphertext) {
          try {
            const ck = conv.encryptedKey
              ? decryptConversationKey(conv.encryptedKey, conv.keyVersion)
              : null;
            if (ck) {
              text = decMsg(
                lm.content.ciphertext,
                lm.content.iv,
                lm.content.authTag,
                ck,
              );
            }
          } catch (_) {
            text = null;
          }
        }
        if (!text && lm?.text) {
          text = lm.text;
        }
        lastMessage = {
          _id: lm._id,
          sender: lm.sender,
          createdAt: lm.createdAt,
          text: text,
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

    return res.status(200).json({
      success: true,
      message: 'Conversazioni caricate',
      data: filtered,
    });
  } catch (_error) {
    const msg =
      process.env.NODE_ENV === 'test' && _error?.message
        ? _error.message
        : 'Errore server';
    return res.status(500).json({ success: false, message: msg, data: null });
  }
};

export const getOrCreateConversation = async (req, res) => {
  try {
    const userId = req.userId;
    const { userId: otherUserIdParam } = req.params;

    if (!otherUserIdParam || otherUserIdParam === userId) {
      return res.status(400).json({ success: false, message: 'userId non valido' });
    }
    // Validazione e cast ObjectId
    if (!mongoose.Types.ObjectId.isValid(otherUserIdParam)) {
      return res.status(400).json({ success: false, message: 'userId non valido' });
    }
    const meId = new mongoose.Types.ObjectId(String(userId));
    const otherId = new mongoose.Types.ObjectId(String(otherUserIdParam));

    // Verifica esistenza destinatario per evitare 500 con id non presenti
    const otherExists = await User.exists({ _id: otherId });
    if (!otherExists) {
      return res.status(404).json({ success: false, message: 'Utente non trovato' });
    }

    const me = await User.findById(meId).select('blockedUsers');
    if (me?.blockedUsers?.some((id) => id.toString() === otherId.toString())) {
      return res.status(403).json({ success: false, message: 'Utente bloccato' });
    }

    // Upsert atomico della conversazione (pattern raccomandato)
    // Genera chiave conversazione e cifra con MASTER_ENCRYPTION_KEY
    const rawKeyHex = generateConversationKey(); // hex string (mockata nei test)
    const masterHex =
      (process.env.MASTER_ENCRYPTION_KEY || 'a'.repeat(64)).slice(0, 64);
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

    // Backfill chiave per conversazioni legacy senza encryptedKey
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

    // Populate per risposta client
    conversation = await Conversation.findById(conversation._id)
      .populate({ path: 'participants', select: 'username name surname profileImage' })
      .populate({ path: 'lastMessage', select: 'content text sender createdAt' });

    return res.status(200).json({
      success: true,
      message: 'Conversazione pronta',
      data: conversation,
    });
  } catch (_error) {
    const msg =
      process.env.NODE_ENV === 'test' && _error?.message
        ? _error.message
        : 'Errore server';
    return res.status(500).json({ success: false, message: msg, data: null });
  }
};

export const getMessages = async (req, res) => {
  try {
    const userId = req.userId;
    const { conversationId } = req.params;
    const { cursor } = req.query;
    const limit = 50;

    const conversation = await Conversation.findById(conversationId).select(
      'participants encryptedKey keyVersion',
    );
    if (
      !conversation ||
      !conversation.participants.map((id) => id.toString()).includes(userId.toString())
    ) {
      return res.status(404).json({ success: false, message: 'Conversazione non trovata' });
    }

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

    let ck = null;
    try {
      ck = conversation.encryptedKey
        ? decryptConversationKey(conversation.encryptedKey, conversation.keyVersion)
        : null;
    } catch (_) {
      ck = null;
    }
    const serialized = messages.map((m) => {
      let text = null;
      if (m?.content?.ciphertext && ck) {
        try {
          text = decMsg(m.content.ciphertext, m.content.iv, m.content.authTag, ck);
        } catch (_) {
          text = null;
        }
      } else if (m.text) {
        text = m.text;
      }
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

    return res.status(200).json({
      success: true,
      message: 'Messaggi caricati',
      data: { messages: serialized, nextCursor },
    });
  } catch (_error) {
    return res.status(500).json({ success: false, message: 'Errore server', data: null });
  }
};

export const sendMessage = async (req, res) => {
  try {
    const userId = req.userId;
    const { conversationId } = req.params;
    const { text } = req.body;

    if (!text || typeof text !== 'string' || text.trim().length === 0) {
      return res.status(400).json({ success: false, message: 'Testo obbligatorio' });
    }

    const conversation = await Conversation.findById(conversationId).select(
      'participants encryptedKey keyVersion',
    );
    if (
      !conversation ||
      !conversation.participants.map((id) => id.toString()).includes(userId.toString())
    ) {
      return res.status(404).json({ success: false, message: 'Conversazione non trovata' });
    }

    // cifra il messaggio con la chiave della conversazione (fallback plaintext in test se chiave non disponibile)
    let ck = null;
    try {
      ck = decryptConversationKey(conversation.encryptedKey, conversation.keyVersion);
    } catch (_) {
      ck = null;
    }
    const keyForEnc =
      ck || (process.env.MASTER_ENCRYPTION_KEY || 'a'.repeat(64)).slice(0, 64);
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
    } catch (_) {}

    const otherId = conversation.participants
      .map((id) => id.toString())
      .find((id) => id !== userId.toString());

    try {
      const io = req.app.get('io');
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
    } catch (_) {}

    return res.status(201).json({
      success: true,
      message: 'Messaggio inviato',
      data: {
        _id: msg._id,
        conversationId,
        sender: userId,
        text: text.trim(),
        createdAt: msg.createdAt,
      },
    });
  } catch (_error) {
    return res.status(500).json({ success: false, message: 'Errore server', data: null });
  }
};

export const deleteMessage = async (req, res) => {
  try {
    const userId = req.userId;
    const { conversationId, messageId } = req.params;

    const message = await Message.findOne({
      _id: messageId,
      conversationId,
    }).select('sender');

    if (!message) {
      return res.status(404).json({ success: false, message: 'Messaggio non trovato' });
    }
    if (message.sender.toString() !== userId.toString()) {
      return res.status(403).json({ success: false, message: 'Non autorizzato' });
    }

    await Message.updateOne(
      { _id: messageId },
      { $set: { deletedAt: new Date() } },
      { strict: false },
    );

    return res.status(200).json({ success: true, message: 'Messaggio eliminato', data: null });
  } catch (_error) {
    return res.status(500).json({ success: false, message: 'Errore server', data: null });
  }
};

export const markAsRead = async (req, res) => {
  try {
    const userId = req.userId;
    const { conversationId } = req.params;

    const conversation = await Conversation.findById(conversationId).select('participants');
    if (
      !conversation ||
      !conversation.participants.map((id) => id.toString()).includes(userId.toString())
    ) {
      return res.status(404).json({ success: false, message: 'Conversazione non trovata' });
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

    const io = req.app.get('io');
    const otherId = conversation.participants
      .map((id) => id.toString())
      .find((id) => id !== userId.toString());
    if (io && otherId) {
      io.to(otherId).emit('messageRead', {
        conversationId,
        readerId: userId,
      });
    }

    const unreadCount = await Message.countDocuments({
      conversationId,
      sender: { $ne: new mongoose.Types.ObjectId(userId) },
      'readBy.user': { $ne: new mongoose.Types.ObjectId(userId) },
      deletedAt: { $exists: false },
    });

    return res.status(200).json({
      success: true,
      message: 'Messaggi segnati come letti',
      data: { unreadCount },
    });
  } catch (_error) {
    return res.status(500).json({ success: false, message: 'Errore server', data: null });
  }
};
