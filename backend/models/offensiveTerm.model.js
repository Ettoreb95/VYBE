import mongoose from 'mongoose';

const offensiveTermSchema = new mongoose.Schema(
  {
    term: { type: String, required: true, lowercase: true, index: true, trim: true },
    language: {
      type: String,
      enum: ['it', 'en', 'es', 'fr', 'de', 'all'],
      default: 'all',
      index: true,
    },
    category: {
      type: String,
      enum: ['hate', 'spam', 'explicit', 'slang', 'pending_review'],
      required: true,
    },
    severity: { type: Number, min: 1, max: 10, required: true },
    reportCount: { type: Number, default: 0 },
    confirmedBy: { type: Number, default: 0 },
    falsePositiveCount: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
    safeContext: [{ type: String }],
  },
  { timestamps: true },
);

offensiveTermSchema.index({ term: 1, language: 1 }, { unique: true });

const OffensiveTerm = mongoose.model('OffensiveTerm', offensiveTermSchema);
export default OffensiveTerm;

