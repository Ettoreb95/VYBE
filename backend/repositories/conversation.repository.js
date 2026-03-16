import Conversation from '../models/conversation.model.js';

class ConversationRepository {
  async findById(id, projection = null, options = {}) {
    return Conversation.findById(id, projection, options);
  }
  async findOne(filter, projection = null, options = {}) {
    return Conversation.findOne(filter, projection, options);
  }
  async find(filter, projection = null, options = {}) {
    return Conversation.find(filter, projection, options);
  }
  async create(data) {
    return Conversation.create(data);
  }
  async updateById(id, update, options = { new: true }) {
    return Conversation.findByIdAndUpdate(id, update, { new: true, ...options });
  }
  async deleteById(id) {
    return Conversation.findByIdAndDelete(id);
  }
  async countDocuments(filter = {}) {
    return Conversation.countDocuments(filter);
  }

  // Domain-specific
  async findBetweenUsers(userAId, userBId) {
    return Conversation.findOne({ participants: { $all: [userAId, userBId] } });
  }
  async updateLastMessage(conversationId, messageId) {
    return Conversation.updateOne(
      { _id: conversationId },
      { $set: { lastMessage: messageId, updatedAt: new Date() } },
    );
  }
}

export default new ConversationRepository();

