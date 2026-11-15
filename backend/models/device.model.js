import mongoose from 'mongoose';
import { DEVICE_PLATFORMS, E2EE_V2_PROTOCOL } from '../utils/e2eeV2.js';

const deviceSchema = new mongoose.Schema(
  {
    deviceId: { type: String, required: true, unique: true, index: true, trim: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    label: { type: String, default: '', trim: true, maxlength: 120 },
    platform: { type: String, enum: DEVICE_PLATFORMS, default: 'web' },
    protocolVersion: { type: String, enum: [E2EE_V2_PROTOCOL], default: E2EE_V2_PROTOCOL },
    identityKeyPublic: { type: String, required: true, trim: true },
    signingKeyPublic: { type: String, required: true, trim: true },
    currentSignedPreKeyId: { type: String, default: null, trim: true },
    status: {
      type: String,
      enum: ['active', 'revoked', 'retired'],
      default: 'active',
      index: true,
    },
    isPrimary: { type: Boolean, default: false },
    lastSeenAt: { type: Date, default: null },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

deviceSchema.index({ userId: 1, status: 1, createdAt: -1 });
deviceSchema.index(
  { userId: 1, isPrimary: 1, status: 1 },
  {
    unique: true,
    partialFilterExpression: { isPrimary: true, status: 'active' },
  },
);

const Device = mongoose.models.Device || mongoose.model('Device', deviceSchema);

export default Device;
