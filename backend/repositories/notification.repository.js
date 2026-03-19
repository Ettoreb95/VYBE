import Notification from '../models/notification.model.js';

class NotificationRepository {
  async findById(id, projection = null, options = {}) {
    return Notification.findById(id, projection, options);
  }
  async findOne(filter, projection = null, options = {}) {
    return Notification.findOne(filter, projection, options);
  }
  async find(filter, projection = null, options = {}) {
    return Notification.find(filter, projection, options);
  }
  async create(data) {
    return Notification.create(data);
  }
  async updateById(id, update, options = { new: true }) {
    return Notification.findByIdAndUpdate(id, update, { new: true, ...options });
  }
  async deleteById(id) {
    return Notification.findByIdAndDelete(id);
  }
  async countDocuments(filter = {}) {
    return Notification.countDocuments(filter);
  }

  // Domain-specific
  async findByRecipient(recipientId, { limit = 50, sort = { createdAt: -1 } } = {}) {
    return Notification.find({ recipient: recipientId }).sort(sort).limit(Number(limit));
  }
  async markAsRead(id, userId) {
    return Notification.findOneAndUpdate(
      { _id: id, recipient: userId },
      { $set: { read: true } },
      { new: true },
    );
  }
  async markAllAsRead(recipientId) {
    return Notification.updateMany(
      { recipient: recipientId, read: false },
      { $set: { read: true } },
    );
  }
  async unreadCount(recipientId) {
    return Notification.countDocuments({ recipient: recipientId, read: false });
  }
}

export default new NotificationRepository();
