import { describe, it, expect, jest, beforeEach } from '@jest/globals';

const conversationFindByIdMock = jest.fn();
const updateLastMessageMock = jest.fn();
const messageCreateMock = jest.fn();

const decryptConversationKeyMock = jest.fn();
const encryptMessageMock = jest.fn();

jest.unstable_mockModule('../repositories/conversation.repository.js', () => ({
  default: {
    findById: conversationFindByIdMock,
    updateLastMessage: updateLastMessageMock,
  },
}));

jest.unstable_mockModule('../repositories/message.repository.js', () => ({
  default: {
    create: messageCreateMock,
  },
}));

jest.unstable_mockModule('../utils/crypto.js', () => ({
  decryptConversationKey: decryptConversationKeyMock,
  encryptMessage: encryptMessageMock,
  decryptMessage: jest.fn(),
  generateConversationKey: jest.fn().mockReturnValue('x'.repeat(64)),
  hashSha256Lowercase: jest.fn(),
  encryptField: jest.fn((v) => `iv:${Buffer.from(String(v)).toString('base64')}`),
  decryptField: jest.fn((v) => Buffer.from(String(v).split(':')[1] || '', 'base64').toString()),
  hashEmail: jest.fn((v) => `hash:${String(v).toLowerCase()}`),
}));

jest.unstable_mockModule('../monitoring/tracing-config.js', () => ({
  withSpan: async (_name, fn) => fn(null),
}));

jest.unstable_mockModule('../config/cloudinary.js', () => ({
  cloudinary: { uploader: { upload_large: jest.fn() } },
}));

const services = await import('../services/message.service.js');

describe('Message security: no master-key fallback for E2E encryption', () => {
  beforeEach(() => {
    conversationFindByIdMock.mockReset();
    updateLastMessageMock.mockReset();
    messageCreateMock.mockReset();
    decryptConversationKeyMock.mockReset();
    encryptMessageMock.mockReset();
  });

  it('sendMessageService: se la conversation key non è disponibile, non cifra e ritorna 503 con E2E_KEY_UNAVAILABLE', async () => {
    const userId = 'u1';
    const otherId = 'u2';
    const conversationId = 'c1';

    conversationFindByIdMock.mockReturnValue({
      select: jest.fn().mockResolvedValue({
        participants: [userId, otherId],
        encryptedKey: null,
        keyVersion: null,
      }),
    });

    const result = await services.sendMessageService({
      userId,
      conversationId,
      text: 'ciao',
      files: [],
      io: null,
    });

    expect(result.status).toBe(503);
    expect(result.body).toEqual({
      success: false,
      code: 'E2E_KEY_UNAVAILABLE',
      message: 'Impossibile cifrare il messaggio. Riprova.',
      data: null,
    });
    expect(encryptMessageMock).not.toHaveBeenCalled();
    expect(messageCreateMock).not.toHaveBeenCalled();
  });

  it('sendMessageService: cifra solo con conversation key e crea il messaggio', async () => {
    const userId = 'u1';
    const otherId = 'u2';
    const conversationId = 'c1';

    conversationFindByIdMock.mockReturnValue({
      select: jest.fn().mockResolvedValue({
        participants: [userId, otherId],
        encryptedKey: { ciphertext: 'ek', iv: 'iv', authTag: 'tag' },
        keyVersion: '1',
      }),
    });

    decryptConversationKeyMock.mockReturnValue('conv-key-hex');
    encryptMessageMock.mockReturnValue({ ciphertext: 'c', iv: 'i', authTag: 'a' });
    messageCreateMock.mockResolvedValue({
      _id: 'm1',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      readBy: [{ user: userId, readAt: new Date('2026-01-01T00:00:00.000Z') }],
    });

    const result = await services.sendMessageService({
      userId,
      conversationId,
      text: '  ciao  ',
      files: [],
      io: null,
    });

    expect(result.status).toBe(201);
    expect(encryptMessageMock).toHaveBeenCalledWith('ciao', 'conv-key-hex');
    expect(messageCreateMock).toHaveBeenCalled();
  });
});
