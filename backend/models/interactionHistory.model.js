import mongoose from 'mongoose';

const interactionHistorySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    targetUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    count: { type: Number, default: 0 },
    weeklyCount: { type: Number, default: 0 },
    events: { type: [Date], default: [] },
    lastAt: { type: Date, default: null },
  },
  { timestamps: true },
);

interactionHistorySchema.index({ userId: 1, targetUserId: 1 }, { unique: true });
interactionHistorySchema.index({ userId: 1, weeklyCount: -1 });

export default mongoose.model('InteractionHistory', interactionHistorySchema);
