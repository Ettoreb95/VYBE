import Conversation from '../models/conversation.model.js';

const LEGACY_PROTOCOL_VERSION = 'LEGACY_SERVER_ENCRYPTED';

class ConversationRepository {
  findById(id, projection = null, options = {}) {
    return Conversation.findById(id, projection, options);
  }
  findOne(filter, projection = null, options = {}) {
    return Conversation.findOne(filter, projection, options);
  }
  findOneAndUpdate(filter, update, options = { new: true }) {
    return Conversation.findOneAndUpdate(filter, update, options);
  }
  find(filter, projection = null, options = {}) {
    return Conversation.find(filter, projection, options);
  }
  async create(data) {
    await Conversation.init();
    return Conversation.create(data);
  }
  updateById(id, update, options = { new: true }) {
    return Conversation.findByIdAndUpdate(id, update, { new: true, ...options });
  }
  deleteById(id) {
    return Conversation.findByIdAndDelete(id);
  }
  countDocuments(filter = {}) {
    return Conversation.countDocuments(filter);
  }

  // Domain-specific
  findByParticipantsKey(participantsKey) {
    return Conversation.findOne({
      participantsKey,
      protocolVersion: LEGACY_PROTOCOL_VERSION,
    });
  }
  async upsertByParticipantsKey(participantsKey, insertDoc) {
    await Conversation.init();
    return Conversation.findOneAndUpdate(
      {
        participantsKey,
        protocolVersion: LEGACY_PROTOCOL_VERSION,
      },
      {
        $setOnInsert: {
          ...insertDoc,
          participantsKey,
          protocolVersion: LEGACY_PROTOCOL_VERSION,
        },
      },
      { upsert: true, new: true },
    );
  }
  findBetweenUsers(userAId, userBId) {
    return Conversation.findOne({ participants: { $all: [userAId, userBId] } });
  }
  updateLastMessage(conversationId, messageId) {
    return Conversation.updateOne(
      { _id: conversationId },
      { $set: { lastMessage: messageId, updatedAt: new Date() } },
    );
  }
}

export default new ConversationRepository();
