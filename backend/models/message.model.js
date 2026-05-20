import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema(
  {
    conversationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    deliveredTo: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        deliveredAt: { type: Date, default: Date.now },
      },
    ],
    readBy: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        readAt: { type: Date, default: Date.now },
      },
    ],
    content: {
      ciphertext: { type: String, required: false },
      iv: { type: String, required: false },
      authTag: { type: String, required: false },
    },
    ratchetHeader: {
      ephemeralPublicKey: { type: String, default: null },
      messageIndex: { type: Number, default: null },
      previousChainLength: { type: Number, default: null },
    },
    attachments: [
      {
        url: { type: String, required: true },
        publicId: { type: String, required: false },
        resourceType: { type: String, required: false },
        originalName: { type: String, required: false },
        mimetype: { type: String, required: false },
        size: { type: Number, required: false },
        isEncrypted: { type: Boolean, default: false },
        attachmentKey: {
          ciphertext: { type: String, required: false },
          iv: { type: String, required: false },
          authTag: { type: String, required: false },
        },
      },
    ],
    isEncrypted: { type: Boolean, default: true },
    read: { type: Boolean, default: false },
  },
  { timestamps: true },
);

messageSchema.index({ conversationId: 1, createdAt: -1 });
messageSchema.index({ conversationId: 1, createdAt: 1 });
messageSchema.index({ sender: 1, createdAt: -1 });

const Message = mongoose.model('Message', messageSchema);
export default Message;
