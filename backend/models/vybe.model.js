import mongoose from 'mongoose';

const vybeSchema = new mongoose.Schema(
  {
    user: {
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
    topic: {
      type: String,
      required: true,
    },
    type: {
      type: String,
      enum: ['utile', 'confermato_esperienza', 'conforme_normativa', 'testato_campo'],
      required: true,
    },
    isVerifiedVybe: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true },
);

vybeSchema.index({ post: 1, user: 1 }, { unique: true });
vybeSchema.index({ post: 1, type: 1 });
vybeSchema.index({ user: 1, topic: 1 });

const Vybe = mongoose.model('Vybe', vybeSchema);
export default Vybe;
