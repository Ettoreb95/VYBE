import mongoose from 'mongoose';

const adSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, maxLength: 100 },
    body: { type: String, maxLength: 300, default: '' },
    imageUrl: { type: String, default: '' },
    targetUrl: { type: String, default: '' },
    targetInterests: { type: [String], default: [] },
    targetCountries: { type: [String], default: [] },
    budget: { type: Number, required: true, min: 0 },
    cpc: { type: Number, default: 0.05 },
    clicks: { type: Number, default: 0 },
    impressions: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['draft', 'active', 'paused', 'completed'],
      default: 'draft',
    },
    startDate: { type: Date, default: Date.now },
    endDate: { type: Date, required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

adSchema.index({ status: 1, startDate: 1, endDate: 1 });

export default mongoose.model('Ad', adSchema);
