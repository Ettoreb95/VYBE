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
    // Chiave di idempotenza del job di origine (retry/stall recovery dello stesso
    // job BullMQ). Assente per le notifiche persistite in modo sincrono.
    dedupeKey: { type: String },
  },
  { timestamps: true },
);

// Efficient recipient queries
notificationSchema.index({ recipient: 1, read: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 7776000 });

// Idempotenza per job: i documenti privi di dedupeKey restano fuori dall'indice
// (partial index), quindi interazioni distinte restano notifiche distinte.
notificationSchema.index(
  { dedupeKey: 1 },
  {
    unique: true,
    name: 'dedupeKey_unique',
    partialFilterExpression: { dedupeKey: { $type: 'string' } },
  },
);

const Notification = mongoose.model('Notification', notificationSchema);
export default Notification;
