/**
 * @jest-environment node
 *
 * Security hardening — Socket.IO.
 *
 * Verifica che l'handshake richieda un JWT valido (revoca inclusa) e che gli
 * eventi realtime siano autorizzati sul peer: nessun utente può inviare eventi
 * verso una conversazione di cui non è partecipante, con rate limit per socket.
 */
import { describe, it, expect, beforeAll, afterAll, jest } from '@jest/globals';
import { createServer } from 'http';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import Conversation from '../models/conversation.model.js';

const mockIo = {
  use: jest.fn(),
  on: jest.fn(),
  adapter: jest.fn(),
  to: jest.fn(() => ({ emit: jest.fn() })),
  in: jest.fn(() => ({ fetchSockets: jest.fn().mockResolvedValue([]) })),
  of: jest.fn(() => ({ sockets: new Map() })),
  engine: { clientsCount: 0 },
  sockets: new Map(),
};

jest.unstable_mockModule('socket.io', () => ({
  Server: jest.fn(() => mockIo),
}));

const { initSocketServer } = await import('../socket/index.js');
const { registerChatHandlers } = await import('../socket/handlers/chat.js');

const seedConversation = async () => {
  const a = new mongoose.Types.ObjectId();
  const b = new mongoose.Types.ObjectId();
  const outsider = new mongoose.Types.ObjectId();
  const conversation = await Conversation.create({
    participants: [a, b],
    encryptedKey: { ciphertext: 'ct', iv: 'iv', authTag: 'tag' },
  });
  return { a, b, outsider, conversation };
};

const buildSocket = () => {
  const handlers = {};
  return {
    handlers,
    on: jest.fn((event, fn) => {
      handlers[event] = fn;
    }),
    emit: jest.fn(),
  };
};

describe('Security — Socket.IO', () => {
  let httpServer;
  let authMiddleware;

  beforeAll(async () => {
    httpServer = createServer();
    await initSocketServer(httpServer);
    expect(mockIo.use).toHaveBeenCalled();
    authMiddleware = mockIo.use.mock.calls[0][0];
    expect(typeof authMiddleware).toBe('function');
  });

  afterAll(async () => {
    await new Promise((resolve) => {
      httpServer.close(resolve);
      httpServer.closeAllConnections?.();
    });
  });

  const runHandshake = async (headers) => {
    const socket = { id: 'test-socket', handshake: { headers }, emit: jest.fn() };
    const next = jest.fn();
    await authMiddleware(socket, next);
    return { socket, next };
  };

  it('rifiuta l’handshake senza JWT', async () => {
    const { next } = await runHandshake({});
    expect(next).toHaveBeenCalledWith(expect.any(Error));
    expect(next.mock.calls[0][0].message).toBe('Token missing');
  });

  it('rifiuta l’handshake con JWT non valido', async () => {
    const { next } = await runHandshake({ cookie: 'token=not-a-valid-jwt' });
    expect(next).toHaveBeenCalledWith(expect.any(Error));
    expect(['Invalid token', 'Token expired']).toContain(next.mock.calls[0][0].message);
  });

  it('accetta l’handshake con JWT valido e popola socket.userId', async () => {
    const userId = new mongoose.Types.ObjectId().toString();
    const token = jwt.sign({ userId }, process.env.JWT_ACCESS_SECRET, {
      expiresIn: '1h',
      jwtid: 'socket-sec-valid-1',
    });

    const { socket, next } = await runHandshake({ cookie: `token=${token}` });

    expect(next).toHaveBeenCalledWith();
    expect(socket.userId).toBe(userId);
  });

  it('respinge sendMessage verso una conversazione altrui (NOT_AUTHORIZED, nessun emit)', async () => {
    const { b, outsider, conversation } = await seedConversation();
    const socket = buildSocket();
    const io = { to: jest.fn(() => ({ emit: jest.fn() })) };

    registerChatHandlers(socket, io, String(outsider));
    await socket.handlers.sendMessage({
      to: String(b),
      conversationId: String(conversation._id),
      message: { text: 'intrusione' },
    });

    expect(io.to).not.toHaveBeenCalled();
    expect(socket.emit).toHaveBeenCalledWith(
      'message:error',
      expect.objectContaining({ code: 'NOT_AUTHORIZED' }),
    );
  });

  it('respinge typing verso una conversazione altrui', async () => {
    const { b, outsider, conversation } = await seedConversation();
    const socket = buildSocket();
    const io = { to: jest.fn(() => ({ emit: jest.fn() })) };

    registerChatHandlers(socket, io, String(outsider));
    await socket.handlers.typing({ to: String(b), conversationId: String(conversation._id) });

    expect(io.to).not.toHaveBeenCalled();
    expect(socket.emit).toHaveBeenCalledWith(
      'message:error',
      expect.objectContaining({ code: 'NOT_AUTHORIZED' }),
    );
  });

  it('consente gli eventi tra i due partecipanti', async () => {
    const { a, b, conversation } = await seedConversation();
    const socket = buildSocket();
    const emit = jest.fn();
    const io = { to: jest.fn(() => ({ emit })) };

    registerChatHandlers(socket, io, String(a));
    await socket.handlers.sendMessage({
      to: String(b),
      conversationId: String(conversation._id),
      message: { text: 'ciao' },
    });

    expect(io.to).toHaveBeenCalledWith(String(b));
    expect(emit).toHaveBeenCalled();
  });

  it('applica il rate limit sugli eventi realtime (max 60 per finestra)', async () => {
    const { a, b, conversation } = await seedConversation();
    const socket = buildSocket();
    const io = { to: jest.fn(() => ({ emit: jest.fn() })) };

    registerChatHandlers(socket, io, String(a));
    for (let i = 0; i < 65; i += 1) {
      await socket.handlers.typing({ to: String(b), conversationId: String(conversation._id) });
    }

    expect(io.to).toHaveBeenCalledTimes(60);
  });
});
