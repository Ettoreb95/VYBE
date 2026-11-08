import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema(
  {
    conversationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    protocolVersion: {
      type: String,
      enum: ['LEGACY_SERVER_ENCRYPTED', 'E2EE_V2'],
      default: 'LEGACY_SERVER_ENCRYPTED',
      index: true,
    },
    clientMessageId: { type: String, default: undefined, trim: true },
    senderUserId: { type: String, default: undefined, trim: true },
    senderDeviceId: { type: String, default: undefined, trim: true, index: true },
    recipientUserId: { type: String, default: undefined, trim: true },
    recipientDeviceId: { type: String, default: undefined, trim: true, index: true },
    messageType: {
      type: String,
      enum: ['legacy', 'prekey_message', 'ratchet_message'],
      default: undefined,
    },
    ciphertext: { type: String, required: false },
    iv: { type: String, required: false },
    authTag: { type: String, required: false },
    ephemeralPublicKey: { type: String, default: undefined, trim: true },
    messageIndex: { type: Number, default: undefined },
    previousChainLength: { type: Number, default: undefined },
    bootstrapReservationId: { type: String, default: undefined, trim: true },
    usedSignedPreKeyId: { type: String, default: undefined, trim: true },
    usedOneTimePreKeyId: { type: String, default: undefined, trim: true },
    deletedAt: { type: Date, default: undefined },
    deletedBy: { type: String, default: undefined, trim: true },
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
messageSchema.index({ conversationId: 1, protocolVersion: 1, deletedAt: 1, createdAt: -1 });
messageSchema.index(
  { conversationId: 1, clientMessageId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      protocolVersion: 'E2EE_V2',
      clientMessageId: { $exists: true },
    },
  },
);
messageSchema.index(
  { conversationId: 1, senderDeviceId: 1, ephemeralPublicKey: 1, messageIndex: 1 },
  {
    unique: true,
    partialFilterExpression: {
      protocolVersion: 'E2EE_V2',
      senderDeviceId: { $exists: true },
      ephemeralPublicKey: { $exists: true },
      messageIndex: { $exists: true },
    },
  },
);

const Message = mongoose.models.Message || mongoose.model('Message', messageSchema);
export default Message;
