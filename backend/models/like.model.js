import mongoose from 'mongoose';

const likeSchema = new mongoose.Schema(
  {
    liker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    post: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Post',
      required: true,
      index: true,
    },
  },
  { timestamps: true },
);

likeSchema.index({ liker: 1, post: 1 }, { unique: true });

const Like = mongoose.model('Like', likeSchema);
export default Like;
