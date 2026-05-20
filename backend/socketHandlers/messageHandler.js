import Conversation from '../models/conversation.model.js';
import { decryptConversationKey, decryptMessage as decMsg } from '../utils/crypto.js';
import { getSocketIds } from './presenceHandler.js';
import logger from '../utils/logger.js';

export const registerMessageHandlers = (socket, io, userId) => {
  socket.on('sendMessage', async (payload) => {
    try {
      const to = payload?.to;
      if (!to) return;
      let outPayload = { ...payload, from: userId };
      // Decrypt message content if encrypted payload provided
      const convId = payload?.conversationId || payload?.message?.conversationId;
      const enc = payload?.message?.content;
      if (convId && enc?.ciphertext) {
        try {
          const conv = await Conversation.findById(convId).select('encryptedKey keyVersion');
          if (!conv?.encryptedKey?.ciphertext) {
            socket.emit('message:error', {
              code: 'E2E_KEY_UNAVAILABLE',
              message: 'Impossibile cifrare il messaggio. Riprova.',
            });
            return;
          }
          const ck = decryptConversationKey(conv.encryptedKey, conv.keyVersion);
          const text = decMsg(enc.ciphertext, enc.iv, enc.authTag, ck);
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
            socket.emit('message:error', {
              code: 'E2E_KEY_UNAVAILABLE',
              message: 'Impossibile cifrare il messaggio. Riprova.',
            });
            return;
          }
          logger.warn('Socket handler error', { event: 'sendMessage', error: err.message });
        }
      }
      const targets = getSocketIds(to);
      if (targets.length > 0) {
        for (const sid of targets) {
          io.to(sid).emit('sendMessage', outPayload);
        }
      }
    } catch (err) {
      if (String(err?.message || '').startsWith('E2E_KEY_UNAVAILABLE')) {
        socket.emit('message:error', {
          code: 'E2E_KEY_UNAVAILABLE',
          message: 'Impossibile cifrare il messaggio. Riprova.',
        });
        return;
      }
      logger.warn('Socket handler error', { event: 'sendMessage', error: err.message });
    }
  });

  socket.on('messageRead', (payload) => {
    try {
      const to = payload?.to;
      if (!to) return;
      const targets = getSocketIds(to);
      if (targets.length > 0) {
        for (const sid of targets) {
          io.to(sid).emit('messageRead', {
            ...payload,
            from: userId,
          });
        }
      }
    } catch (_) {}
  });

  socket.on('typing', (payload) => {
    try {
      const to = payload?.to;
      if (!to) return;
      const targets = getSocketIds(to);
      for (const sid of targets) {
        io.to(sid).emit('typing', { ...payload, from: userId });
      }
    } catch (err) {
      logger.warn('Socket handler error', { event: 'typing', error: err.message });
    }
  });

  socket.on('stopTyping', (payload) => {
    try {
      const to = payload?.to;
      if (!to) return;
      const targets = getSocketIds(to);
      for (const sid of targets) {
        io.to(sid).emit('stopTyping', { ...payload, from: userId });
      }
    } catch (_) {}
  });
};
