import mongoose from 'mongoose';

const eventSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    sessionId: String,
    properties: { type: mongoose.Schema.Types.Mixed, default: {} },
    ip: String,
    userAgent: String,
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false },
);

eventSchema.index({ name: 1, timestamp: -1 });
eventSchema.index({ userId: 1, timestamp: -1 });

export default mongoose.model('Event', eventSchema);
