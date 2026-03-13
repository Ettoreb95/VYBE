import mongoose from 'mongoose';

const consentSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    version: { type: String, required: true },
    acceptedAt: { type: Date, default: Date.now },
    ipAddress: { type: String, required: true },
    userAgent: { type: String, default: '' },
    categories: {
      analytics: { type: Boolean, default: false },
      marketing: { type: Boolean, default: false },
      functional: { type: Boolean, default: true },
    },
  },
  { timestamps: true },
);

consentSchema.index({ userId: 1, version: 1 }, { unique: true });

const Consent = mongoose.model('Consent', consentSchema);
export default Consent;

