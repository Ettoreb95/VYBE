import mongoose from 'mongoose';

const ispiraSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    post: { type: mongoose.Schema.Types.ObjectId, ref: 'Post', required: true },
    originalAuthor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    topic: { type: String, required: true },
    vybeAtShare: { type: Number, default: 0 },
    contributionsAtShare: { type: Number, default: 0 },
    ispiraChain: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      default: [],
    },
  },
  { timestamps: true },
);

ispiraSchema.index({ post: 1, user: 1 }, { unique: true });
ispiraSchema.index({ originalAuthor: 1, createdAt: -1 });
ispiraSchema.index({ topic: 1 });

const Ispira = mongoose.model('Ispira', ispiraSchema);
export default Ispira;
