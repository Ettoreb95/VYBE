import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: {
      type: String,
      required: true,
      enum: ['like', 'comment', 'follow', 'mention', 'message', 'reply'],
    },
    message: { type: String },
    read: { type: Boolean, default: false },
    // Dynamic reference to the related entity (Post, Comment, User, Message, ...)
    ref: { type: mongoose.Schema.Types.ObjectId, refPath: 'refModel' },
    refModel: { type: String, enum: ['Post', 'Comment', 'User', 'Message'] },
  },
  { timestamps: true },
);

// Efficient recipient queries
notificationSchema.index({ recipient: 1, read: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 7776000 });

const Notification = mongoose.model('Notification', notificationSchema);
export default Notification;
