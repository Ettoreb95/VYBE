/**
 * @jest-environment node
 */
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import mongoose from 'mongoose';
import Conversation from '../models/conversation.model.js';
import ConversationRepository from '../repositories/conversation.repository.js';
import {
  LEGACY_PROTOCOL_VERSION,
  backfillConversationProtocolVersion,
} from '../scripts/backfill-conversation-protocol-version.js';

describe('Conversation protocol migration', () => {
  beforeEach(async () => {
    await Conversation.init();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('backfilla i documenti legacy senza protocolVersion e non tocca E2EE_V2', async () => {
    const legacyMissingId = new mongoose.Types.ObjectId();
    const legacyNullId = new mongoose.Types.ObjectId();
    const e2eeId = new mongoose.Types.ObjectId();
    const userA = new mongoose.Types.ObjectId();
    const userB = new mongoose.Types.ObjectId();
    const userC = new mongoose.Types.ObjectId();
    const userD = new mongoose.Types.ObjectId();
    const userE = new mongoose.Types.ObjectId();
    const userF = new mongoose.Types.ObjectId();

    await Conversation.collection.insertMany([
      {
        _id: legacyMissingId,
        participants: [userA, userB],
        participantsKey: [String(userA), String(userB)].sort().join(':'),
        encryptedKey: { ciphertext: 'legacy-a', iv: 'iv-a', authTag: 'tag-a' },
        keyAgreementType: 'server',
        ratchetState: { rootKey: 'rk-a', sendingChainKey: 'sk-a', receivingChainKey: 'rk2-a' },
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        _id: legacyNullId,
        participants: [userC, userD],
        participantsKey: [String(userC), String(userD)].sort().join(':'),
        protocolVersion: null,
        encryptedKey: { ciphertext: 'legacy-b', iv: 'iv-b', authTag: 'tag-b' },
        keyAgreementType: 'x3dh',
        ratchetState: { rootKey: 'rk-b', sendingChainKey: 'sk-b', receivingChainKey: 'rk2-b' },
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        _id: e2eeId,
        participants: [userE, userF],
        participantsKey: [String(userE), String(userF)].sort().join(':'),
        protocolVersion: 'E2EE_V2',
        participantDevices: { [String(userE)]: 'dev-e-1', [String(userF)]: 'dev-f-1' },
        initiatorUserId: userE,
        initiatorDeviceId: 'dev-e-1',
        responderUserId: userF,
        responderDeviceId: 'dev-f-1',
        sessionState: 'ACTIVE',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);

    const result = await backfillConversationProtocolVersion();

    expect(result).toEqual({ matchedCount: 2, modifiedCount: 2 });

    const [legacyMissing, legacyNull, e2ee] = await Promise.all([
      Conversation.findById(legacyMissingId).lean(),
      Conversation.findById(legacyNullId).lean(),
      Conversation.findById(e2eeId).lean(),
    ]);

    expect(legacyMissing.protocolVersion).toBe(LEGACY_PROTOCOL_VERSION);
    expect(legacyMissing.encryptedKey).toEqual({
      ciphertext: 'legacy-a',
      iv: 'iv-a',
      authTag: 'tag-a',
    });
    expect(legacyMissing.keyAgreementType).toBe('server');
    expect(legacyMissing.ratchetState.rootKey).toBe('rk-a');

    expect(legacyNull.protocolVersion).toBe(LEGACY_PROTOCOL_VERSION);
    expect(legacyNull.encryptedKey).toEqual({
      ciphertext: 'legacy-b',
      iv: 'iv-b',
      authTag: 'tag-b',
    });
    expect(legacyNull.keyAgreementType).toBe('x3dh');
    expect(legacyNull.ratchetState.rootKey).toBe('rk-b');

    expect(e2ee.protocolVersion).toBe('E2EE_V2');
    expect(e2ee.initiatorDeviceId).toBe('dev-e-1');
    expect(e2ee.responderDeviceId).toBe('dev-f-1');

    const rerun = await backfillConversationProtocolVersion();
    expect(rerun).toEqual({ matchedCount: 0, modifiedCount: 0 });
  });

  it('espone il filtro legacy del repository come equality pura', async () => {
    const findOneSpy = jest.spyOn(Conversation, 'findOne').mockReturnValue('findOneQuery');
    const findOneAndUpdateSpy = jest
      .spyOn(Conversation, 'findOneAndUpdate')
      .mockReturnValue('findOneAndUpdateQuery');

    const findResult = ConversationRepository.findByParticipantsKey('user-a:user-b');
    const upsertResult = await ConversationRepository.upsertByParticipantsKey('user-a:user-b', {
      participants: [new mongoose.Types.ObjectId(), new mongoose.Types.ObjectId()],
    });

    expect(findResult).toBe('findOneQuery');
    expect(upsertResult).toBe('findOneAndUpdateQuery');

    expect(findOneSpy).toHaveBeenCalledWith({
      participantsKey: 'user-a:user-b',
      protocolVersion: LEGACY_PROTOCOL_VERSION,
    });
    expect(findOneAndUpdateSpy).toHaveBeenCalledWith(
      {
        participantsKey: 'user-a:user-b',
        protocolVersion: LEGACY_PROTOCOL_VERSION,
      },
      {
        $setOnInsert: expect.objectContaining({
          participantsKey: 'user-a:user-b',
          protocolVersion: LEGACY_PROTOCOL_VERSION,
        }),
      },
      { upsert: true, new: true },
    );
  });

  it('mantiene presente l indice unique composto participantsKey + protocolVersion', async () => {
    const indexes = await Conversation.collection.indexes();
    const compoundIndex = indexes.find(
      (index) => index.name === 'conversation_participants_protocol_unique',
    );

    expect(compoundIndex).toBeTruthy();
    expect(compoundIndex.key).toEqual({ participantsKey: 1, protocolVersion: 1 });
    expect(compoundIndex.unique).toBe(true);
  });

  it('due upsert concorrenti legacy creano una sola conversazione', async () => {
    const userA = new mongoose.Types.ObjectId();
    const userB = new mongoose.Types.ObjectId();
    const participantsKey = [String(userA), String(userB)].sort().join(':');

    const [conversationA, conversationB] = await Promise.all([
      ConversationRepository.upsertByParticipantsKey(participantsKey, {
        participants: [userA, userB],
      }),
      ConversationRepository.upsertByParticipantsKey(participantsKey, {
        participants: [userA, userB],
      }),
    ]);

    expect(String(conversationA._id)).toBe(String(conversationB._id));

    const stored = await Conversation.find({
      participantsKey,
      protocolVersion: LEGACY_PROTOCOL_VERSION,
    }).lean();

    expect(stored).toHaveLength(1);
  });
});
