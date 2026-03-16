import Message from '../models/message.model.js';

class MessageRepository {
  async findById(id, projection = null, options = {}) {
    return Message.findById(id, projection, options);
  }
  async findOne(filter, projection = null, options = {}) {
    return Message.findOne(filter, projection, options);
  }
  async find(filter, projection = null, options = {}) {
    return Message.find(filter, projection, options);
  }
  async create(data) {
    return Message.create(data);
  }
  async updateById(id, update, options = { new: true }) {
    return Message.findByIdAndUpdate(id, update, { new: true, ...options });
  }
  async deleteById(id) {
    return Message.findByIdAndDelete(id);
  }
  async countDocuments(filter = {}) {
    return Message.countDocuments(filter);
  }
  async softDeleteById(id) {
    return Message.updateOne({ _id: id }, { $set: { deletedAt: new Date() } }, { strict: false });
  }

  // Domain-specific
  async findByConversation(conversationId, { limit = 50, sort = { createdAt: -1 } } = {}) {
    return Message.find({ conversationId, deletedAt: { $exists: false } })
      .sort(sort)
      .limit(Number(limit));
  }
  async markAsRead(conversationId, userId) {
    return Message.updateMany(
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
  }
  async unreadCount(conversationId, userId) {
    return Message.countDocuments({
      conversationId,
      sender: { $ne: userId },
      'readBy.user': { $ne: userId },
      deletedAt: { $exists: false },
    });
  }
  async unreadCounts(conversationIds, userId) {
    const res = await Message.aggregate([
      {
        $match: {
          conversationId: { $in: conversationIds },
          sender: { $ne: userId },
          'readBy.user': { $ne: userId },
          deletedAt: { $exists: false },
        },
      },
      { $group: { _id: '$conversationId', count: { $sum: 1 } } },
    ]);
    return Object.fromEntries(res.map((r) => [r._id.toString(), r.count]));
  }
}

export default new MessageRepository();
