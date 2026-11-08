import mongoose from 'mongoose';

const signedPreKeySchema = new mongoose.Schema(
  {
    deviceId: { type: String, required: true, index: true, trim: true },
    keyId: { type: String, required: true, trim: true },
    publicKey: { type: String, required: true, trim: true },
    signature: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['active', 'replaced', 'expired'],
      default: 'active',
      index: true,
    },
    validFrom: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
    replacedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

signedPreKeySchema.index({ deviceId: 1, keyId: 1 }, { unique: true });
signedPreKeySchema.index({ deviceId: 1, status: 1 });
signedPreKeySchema.index({ expiresAt: 1 });

const SignedPreKey =
  mongoose.models.SignedPreKey || mongoose.model('SignedPreKey', signedPreKeySchema);

export default SignedPreKey;
