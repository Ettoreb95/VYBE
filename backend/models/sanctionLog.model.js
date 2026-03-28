import mongoose from 'mongoose';

const SANCTION_TYPES = [
  'warning',
  'content_removed',
  'temp_suspension',
  'status_revoked',
  'ban_permanent',
];

const sanctionLogSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    issuedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: SANCTION_TYPES, required: true },
    reason: { type: String, required: true },
    topic: { type: String, default: null },
    expiresAt: { type: Date, default: null },
    relatedPost: { type: mongoose.Schema.Types.ObjectId, ref: 'Post', default: null },
    isAppealed: { type: Boolean, default: false },
    appealNote: { type: String, default: null },
  },
  { timestamps: true },
);

sanctionLogSchema.index({ user: 1, createdAt: -1 });
sanctionLogSchema.index({ type: 1, expiresAt: 1 });
sanctionLogSchema.index({ issuedBy: 1 });

export default mongoose.model('SanctionLog', sanctionLogSchema);
