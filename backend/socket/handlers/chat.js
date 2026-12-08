import mongoose from 'mongoose';
import Conversation from '../../models/conversation.model.js';
import { decryptConversationKey, decryptMessage as decMsg } from '../../utils/crypto.js';
import logger from '../../utils/logger.js';

// Rate limit per-socket sugli eventi realtime (anti-flood / anti-spam).
const EVENT_WINDOW_MS = 10_000;
const EVENT_MAX_PER_WINDOW = 60;

// Cache breve dell'esito di autorizzazione peer: evita una query su ogni
// evento (es. typing) mantenendo comunque il controllo di appartenenza.
const AUTH_CACHE_TTL_MS = 30_000;
const AUTH_CACHE_MAX_ENTRIES = 5000;
const peerAuthCache = new Map();

const pruneAuthCache = (now) => {
  for (const [key, entry] of peerAuthCache) {
    if (entry.expiresAt <= now) peerAuthCache.delete(key);
  }
  if (peerAuthCache.size > AUTH_CACHE_MAX_ENTRIES) peerAuthCache.clear();
};

const participantsInclude = (participants, userId, to) => {
  const list = (participants || []).map((id) => String(id));
  return list.includes(String(userId)) && list.includes(String(to));
};

/**
 * Un evento realtime verso `to` è lecito solo se esiste una conversazione di
 * cui `userId` e `to` sono entrambi partecipanti. Blocca l'emit verso room
 * arbitrarie scelte dal client (IDOR / data leak tra utenti).
 */
async function isPeerAuthorized(userId, to, conversationId) {
  if (!to) return false;

  const cacheKey = `${String(userId)}|${String(to)}|${String(conversationId || '')}`;
  const now = Date.now();
  const cached = peerAuthCache.get(cacheKey);
  if (cached && cached.expiresAt > now) return cached.allowed;

  let allowed = false;
  try {
    if (conversationId) {
      if (mongoose.Types.ObjectId.isValid(String(conversationId))) {
        const conv = await Conversation.findById(conversationId).select('participants');
        allowed = Boolean(conv) && participantsInclude(conv.participants, userId, to);
      }
    } else {
      const participantsKey = [String(userId), String(to)].sort().join(':');
      const conv = await Conversation.findOne({ participantsKey }).select('_id');
      allowed = Boolean(conv);
    }
  } catch (err) {
    logger.warn('Socket peer authorization check failed', { error: err?.message });
    allowed = false;
  }

  if (peerAuthCache.size >= AUTH_CACHE_MAX_ENTRIES) pruneAuthCache(now);
  peerAuthCache.set(cacheKey, { allowed, expiresAt: now + AUTH_CACHE_TTL_MS });
  return allowed;
}

const createEventRateLimiter = () => {
  let windowStartedAt = Date.now();
  let count = 0;
  return () => {
    const now = Date.now();
    if (now - windowStartedAt >= EVENT_WINDOW_MS) {
      windowStartedAt = now;
      count = 0;
    }
    count += 1;
    return count <= EVENT_MAX_PER_WINDOW;
  };
};

const emitKeyError = (socket) => {
  socket.emit('message:error', {
    code: 'E2E_KEY_UNAVAILABLE',
    message: 'Impossibile cifrare il messaggio. Riprova.',
  });
};

const emitNotAuthorized = (socket, event, userId, conversationId) => {
  logger.warn('Socket event non autorizzato', {
    event,
    from: String(userId),
    conversationId: conversationId ? String(conversationId) : null,
  });
  socket.emit('message:error', {
    code: 'NOT_AUTHORIZED',
    message: 'Non sei autorizzato a operare su questa conversazione.',
  });
};

export const registerChatHandlers = (socket, io, userId) => {
  const allowEvent = createEventRateLimiter();

  socket.on('sendMessage', async (payload) => {
    try {
      if (!allowEvent()) return;

      const to = payload?.to;
      if (!to) return;

      const convId = payload?.conversationId || payload?.message?.conversationId;
      if (!(await isPeerAuthorized(userId, to, convId))) {
        emitNotAuthorized(socket, 'sendMessage', userId, convId);
        return;
      }

      let outPayload = { ...payload, from: userId };
      const encryptedContent = payload?.message?.content;

      if (convId && encryptedContent?.ciphertext) {
        try {
          const conv = await Conversation.findById(convId).select('encryptedKey keyVersion');
          if (!conv?.encryptedKey?.ciphertext) {
            emitKeyError(socket);
            return;
          }

          const conversationKey = decryptConversationKey(conv.encryptedKey, conv.keyVersion);
          const text = decMsg(
            encryptedContent.ciphertext,
            encryptedContent.iv,
            encryptedContent.authTag,
            conversationKey,
          );

          outPayload = {
            ...outPayload,
            conversationId: convId,
            message: {
              ...(payload.message || {}),
              text,
            },
          };
        } catch (err) {
          if (String(err?.message || '').startsWith('E2E_KEY_UNAVAILABLE')) {
            emitKeyError(socket);
            return;
          }

          logger.warn('Socket handler error', { event: 'sendMessage', error: err.message });
        }
      }

      io.to(String(to)).emit('sendMessage', outPayload);
    } catch (err) {
      if (String(err?.message || '').startsWith('E2E_KEY_UNAVAILABLE')) {
        emitKeyError(socket);
        return;
      }

      logger.warn('Socket handler error', { event: 'sendMessage', error: err.message });
    }
  });

  socket.on('messageRead', async (payload) => {
    try {
      if (!allowEvent()) return;

      const to = payload?.to;
      if (!to) return;

      const convId = payload?.conversationId;
      if (!(await isPeerAuthorized(userId, to, convId))) {
        emitNotAuthorized(socket, 'messageRead', userId, convId);
        return;
      }

      io.to(String(to)).emit('messageRead', {
        ...payload,
        from: userId,
      });
    } catch (err) {
      logger.warn('Socket handler error', { event: 'messageRead', error: err.message });
    }
  });

  socket.on('typing', async (payload) => {
    try {
      if (!allowEvent()) return;

      const to = payload?.to;
      if (!to) return;

      const convId = payload?.conversationId;
      if (!(await isPeerAuthorized(userId, to, convId))) {
        emitNotAuthorized(socket, 'typing', userId, convId);
        return;
      }

      io.to(String(to)).emit('typing', { ...payload, from: userId });
    } catch (err) {
      logger.warn('Socket handler error', { event: 'typing', error: err.message });
    }
  });

  socket.on('stopTyping', async (payload) => {
    try {
      if (!allowEvent()) return;

      const to = payload?.to;
      if (!to) return;

      const convId = payload?.conversationId;
      if (!(await isPeerAuthorized(userId, to, convId))) {
        emitNotAuthorized(socket, 'stopTyping', userId, convId);
        return;
      }

      io.to(String(to)).emit('stopTyping', { ...payload, from: userId });
    } catch (err) {
      logger.warn('Socket handler error', { event: 'stopTyping', error: err.message });
    }
  });
};
