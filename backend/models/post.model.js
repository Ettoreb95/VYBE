import mongoose from 'mongoose';
import Like from './like.model.js';
import { getEngagementConfig } from '../config/engagement.js';

const postSchema = new mongoose.Schema(
  {
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    topic: {
      type: String,
      default: 'general',
    },
    mediaUrl: {
      type: String,
      default: null,
    },
    mediaPublicId: {
      type: String,
      default: null,
    },
    mediaType: {
      type: String,
      default: null,
    },
    mediaGallery: [
      {
        url: { type: String },
        publicId: { type: String, default: null },
        type: { type: String }, // image|video|audio|file
      },
    ],
    shares: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    comments: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Comment',
      },
    ],
    engagementScore: {
      type: Number,
      default: 0,
      index: true,
    },
    targetThreads: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Thread',
      },
    ],
    integrationSourcePost: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Post',
      default: null,
    },
    // Orizzonte temporale dei post di tipo "visione" (6 mesi, 1 anno, 3 anni, 5+ anni).
    visionHorizon: {
      type: String,
      enum: ['6m', '1y', '3y', '5y+', null],
      default: null,
    },
    poll: {
      question: { type: String },
      options: [
        {
          text: { type: String },
          votes: [
            {
              user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
              votedAt: { type: Date, default: Date.now },
            },
          ],
        },
      ],
      type: { type: String, enum: ['text', 'multiple', 'scale'] },
      deadline: { type: Date },
    },
    link: {
      url: { type: String },
      preview: {
        title: { type: String },
        description: { type: String },
        image: { type: String },
        siteName: { type: String },
      },
    },
    title: { type: String },
    language: {
      type: String,
      default: 'none',
    },
    status: {
      type: String,
      enum: ['published', 'hidden_pending_review', 'deleted'],
      default: 'published',
      index: true,
    },
    visibility: {
      type: String,
      enum: ['public', 'contacts', 'friends_of_friends'],
      default: 'public',
      index: true,
    },
    moderationFlag: { type: Boolean, default: false },
    aiLabel: { type: String, default: null },
    aiFlag: { type: Boolean, default: false },
    aiScore: { type: Number, default: null },
    diversityBoost: { type: Number, default: 0 },
    // Nota: aiLabel/aiScore = moderazione automatica piattaforma; aiDeclaration = dichiarazione volontaria autore
    aiDeclaration: {
      hasAiContent: { type: Boolean, default: false },
      aiPercentage: { type: Number, default: 0, min: 0, max: 5 },
      aiUsageType: {
        type: String,
        enum: ['supporto_editoriale', 'correzione_formale', 'chiarezza_marginale', null],
        default: null,
      },
      declaredAt: { type: Date, default: null },
    },
  },
  { timestamps: true },
);

postSchema.pre('save', function (next) {
  if (this.isModified('aiDeclaration.hasAiContent')) {
    const hasAi = this.aiDeclaration && this.aiDeclaration.hasAiContent === true;
    const declaredAlready = this.aiDeclaration && this.aiDeclaration.declaredAt != null;
    if (hasAi && !declaredAlready) {
      this.aiDeclaration.declaredAt = Date.now();
    }
  }
  next();
});

postSchema.index({ engagementScore: -1 });
postSchema.index({ createdAt: -1 });
postSchema.index({ author: 1, createdAt: -1 });
postSchema.index({ targetThreads: 1, createdAt: -1 });
postSchema.index(
  { content: 'text', title: 'text', topic: 'text' },
  { weights: { title: 10, content: 5, topic: 1 }, name: 'post_text_index' },
);

postSchema.virtual('likesCount', {
  ref: 'Like',
  localField: '_id',
  foreignField: 'post',
  count: true,
});

postSchema.methods.updateEngagementScore = async function () {
  const { weights, decay } = getEngagementConfig();

  const likesCount = await Like.countDocuments({ post: this._id });
  const commentsCount = this.comments ? this.comments.length : 0;
  const sharesCount = this.shares ? this.shares.length : 0;

  let score =
    likesCount * weights.likes + commentsCount * weights.comments + sharesCount * weights.shares;

  const ageInDays = (Date.now() - this.createdAt) / (1000 * 60 * 60 * 24);
  if (decay.days > 0 && ageInDays > decay.days) {
    score = score * decay.factor;
  }

  this.engagementScore = score;
  return this.save();
};

const Post = mongoose.model('Post', postSchema);

export default Post;
