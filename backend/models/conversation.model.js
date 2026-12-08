import mongoose from 'mongoose';

const conversationSchema = new mongoose.Schema(
  {
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    participantsKey: { type: String, required: true, index: true },
    protocolVersion: {
      type: String,
      enum: ['LEGACY_SERVER_ENCRYPTED', 'E2EE_V2'],
      default: 'LEGACY_SERVER_ENCRYPTED',
      index: true,
    },
    participantDevices: {
      type: Map,
      of: String,
      default: undefined,
    },
    initiatorUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: undefined,
      index: true,
    },
    initiatorDeviceId: { type: String, default: undefined, index: true },
    responderUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: undefined,
      index: true,
    },
    responderDeviceId: { type: String, default: undefined, index: true },
    sessionState: {
      type: String,
      enum: ['PENDING', 'ACTIVE', 'REVOKED'],
      default: undefined,
      index: true,
    },
    lastMessage: { type: mongoose.Schema.Types.ObjectId, ref: 'Message' },
    encryptedKey: {
      ciphertext: { type: String, required: false },
      iv: { type: String, required: false },
      authTag: { type: String, required: false },
    },
    keyVersion: { type: String, default: () => process.env.ENCRYPTION_KEY_VERSION || '1' },
    ephemeralPublicKey: { type: String, default: null },
    keyAgreementType: { type: String, enum: ['server', 'x3dh'], default: null },
    e2eStatus: {
      type: String,
      enum: ['active', 'key_error', 'legacy'],
      default: 'active',
    },
    ratchetState: {
      rootKey: { type: String, default: null },
      sendingChainKey: { type: String, default: null },
      receivingChainKey: { type: String, default: null },
      messageIndex: { type: Number, default: 0 },
      skippedKeys: {
        type: [
          {
            header: { type: String },
            messageKey: { type: String },
            createdAt: { type: Date, default: Date.now },
          },
        ],
        default: [],
      },
    },
  },
  { timestamps: true },
);

conversationSchema.pre('validate', function (next) {
  try {
    const ids = Array.isArray(this.participants) ? this.participants.map((p) => String(p)) : [];
    if (ids.length > 0) this.participantsKey = ids.sort().join(':');
  } catch {}
  next();
});

conversationSchema.index({ participants: 1, updatedAt: -1 });
conversationSchema.index(
  { participantsKey: 1, protocolVersion: 1 },
  { unique: true, name: 'conversation_participants_protocol_unique' },
);
conversationSchema.index({ protocolVersion: 1, updatedAt: -1 });
conversationSchema.index(
  {
    protocolVersion: 1,
    initiatorUserId: 1,
    initiatorDeviceId: 1,
    responderUserId: 1,
    responderDeviceId: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      protocolVersion: 'E2EE_V2',
      sessionState: { $in: ['PENDING', 'ACTIVE'] },
    },
    name: 'conversation_e2ee_binding_unique',
  },
);

const Conversation =
  mongoose.models.Conversation || mongoose.model('Conversation', conversationSchema);
export default Conversation;
