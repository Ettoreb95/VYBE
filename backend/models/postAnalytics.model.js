import mongoose from 'mongoose';

const postAnalyticsSchema = new mongoose.Schema(
  {
    post: { type: mongoose.Schema.Types.ObjectId, ref: 'Post', required: true, unique: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    views: { type: Number, default: 0 },
    uniqueViews: { type: Number, default: 0 },
    clicks: { type: Number, default: 0 },
    shares: { type: Number, default: 0 },
    saves: { type: Number, default: 0 },
    reach: { type: Number, default: 0 },
    engagementRate: { type: Number, default: 0 },
    viewsByCountry: { type: Map, of: Number, default: {} },
    viewsByHour: { type: [Number], default: Array(24).fill(0) },
  },
  { timestamps: true },
);

postAnalyticsSchema.index({ author: 1, createdAt: -1 });

export default mongoose.model('PostAnalytics', postAnalyticsSchema);
