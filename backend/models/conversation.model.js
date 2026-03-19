import mongoose from 'mongoose';

const conversationSchema = new mongoose.Schema(
  {
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    participantsKey: { type: String, required: true, unique: true, index: true },
    lastMessage: { type: mongoose.Schema.Types.ObjectId, ref: 'Message' },
    encryptedKey: {
      ciphertext: { type: String, required: true },
      iv: { type: String, required: true },
      authTag: { type: String, required: true },
    },
    keyVersion: { type: String, default: () => process.env.ENCRYPTION_KEY_VERSION || '1' },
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

const Conversation = mongoose.model('Conversation', conversationSchema);
export default Conversation;
