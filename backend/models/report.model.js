import mongoose from 'mongoose';

const reportSchema = new mongoose.Schema(
  {
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    targetType: {
      type: String,
      enum: ['post', 'comment', 'user'],
      required: true,
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      refPath: 'targetType',
    },
    reason: {
      type: String,
      enum: [
        'spam',
        'harassment',
        'hate_speech',
        'misinformation',
        'nudity',
        'violence',
        'offensive_term',
        'other',
      ],
      required: true,
    },
    term: {
      type: String,
      maxlength: 100,
      default: null,
    },
    language: {
      type: String,
      enum: ['it', 'en', 'es', 'fr', 'de', 'all'],
      default: null,
    },
    description: {
      type: String,
      maxlength: 500,
      default: null,
    },
    status: {
      type: String,
      enum: ['pending', 'reviewed', 'dismissed', 'actioned'],
      default: 'pending',
    },
  },
  { timestamps: true },
);

reportSchema.index({ targetType: 1, targetId: 1 });
reportSchema.index({ reporter: 1, targetId: 1 }, { unique: true });
reportSchema.index({ status: 1, createdAt: -1 });

const Report = mongoose.model('Report', reportSchema);
export default Report;
