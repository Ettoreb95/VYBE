import mongoose from 'mongoose';

const followSchema = new mongoose.Schema(
  {
    follower: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    following: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false },
);

followSchema.index({ follower: 1, following: 1 }, { unique: true });

followSchema.pre('save', function (next) {
  if (this.follower.toString() === this.following.toString()) {
    return next(new Error('Non puoi seguire te stesso'));
  }
  next();
});

const Follow = mongoose.model('Follow', followSchema);
export default Follow;
