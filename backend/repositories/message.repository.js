import Message from '../models/message.model.js';
import { observeMessageOp } from '../monitoring/dbMetrics.js';

class MessageRepository {
  findById(id, projection = null, options = {}) {
    return Message.findById(id, projection, options);
  }
  findOne(filter, projection = null, options = {}) {
    return Message.findOne(filter, projection, options);
  }
  find(filter, projection = null, options = {}) {
    return Message.find(filter, projection, options);
  }
  async create(data) {
    const start = Date.now();
    try {
      const res = await Message.create(data);
      return res;
    } finally {
      observeMessageOp(start);
    }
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
  findByConversation(conversationId, { limit = 50, sort = { createdAt: -1 } } = {}) {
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
  async markAsDelivered(conversationId, userId) {
    return Message.updateMany(
      {
        conversationId,
        'deliveredTo.user': { $ne: userId },
        sender: { $ne: userId },
        deletedAt: { $exists: false },
      },
      {
        $addToSet: {
          deliveredTo: { user: userId, deliveredAt: new Date() },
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
    const start = Date.now();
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
    observeMessageOp(start);
    return Object.fromEntries(res.map((r) => [r._id.toString(), r.count]));
  }
}

export default new MessageRepository();
