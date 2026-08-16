import mongoose from 'mongoose';

const emailTokenSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    token: { type: String, required: true, unique: true, index: true },
    tokenType: {
      type: String,
      enum: ['confirmation', 'password_reset', 'otp_2fa', 'lock_account', 'recovery_sq'],
      default: 'confirmation',
      index: true,
    },
    otpCode: { type: String, default: null },
    attempts: { type: Number, default: 0 },
    createdAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true, index: true },
    used: { type: Boolean, default: false, index: true },
    usedAt: { type: Date, default: null },
  },
  { versionKey: false },
);

emailTokenSchema.index({ expiresAt: 1, used: 1 });
emailTokenSchema.index({ userId: 1, tokenType: 1, used: 1, expiresAt: 1 });
emailTokenSchema.index({ userId: 1, tokenType: 1, used: 1 });

const EmailToken = mongoose.models.EmailToken || mongoose.model('EmailToken', emailTokenSchema);

export default EmailToken;
