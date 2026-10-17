import mongoose from 'mongoose';

const commentSchema = new mongoose.Schema(
  {
    content: {
      type: String,
      required: true,
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    post: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Post',
      required: true,
    },
    category: {
      type: String,
      enum: ['integrazione', 'visione', 'domanda', 'fonte'],
      default: 'integrazione',
    },
    likes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    isEdited: {
      type: Boolean,
      default: false,
    },
    editedAt: {
      type: Date,
    },
    language: {
      type: String,
      default: 'unknown',
    },
    status: {
      type: String,
      enum: ['published', 'hidden_pending_review', 'deleted'],
      default: 'published',
    },
    moderationFlag: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true },
);

commentSchema.index({ post: 1, createdAt: 1 });
commentSchema.index({ author: 1 });
commentSchema.index({ status: 1 });

const Comment = mongoose.model('Comment', commentSchema);

export default Comment;
