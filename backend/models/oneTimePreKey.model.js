import mongoose from 'mongoose';

const oneTimePreKeySchema = new mongoose.Schema(
  {
    deviceId: { type: String, required: true, index: true, trim: true },
    keyId: { type: String, required: true, trim: true },
    publicKey: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['available', 'reserved', 'consumed', 'expired'],
      default: 'available',
      index: true,
    },
    reservedAt: { type: Date, default: null },
    consumedAt: { type: Date, default: null },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);

oneTimePreKeySchema.index({ deviceId: 1, keyId: 1 }, { unique: true });
oneTimePreKeySchema.index({ deviceId: 1, status: 1, createdAt: 1 });
oneTimePreKeySchema.index({ status: 1, expiresAt: 1 });

const OneTimePreKey =
  mongoose.models.OneTimePreKey || mongoose.model('OneTimePreKey', oneTimePreKeySchema);

export default OneTimePreKey;
