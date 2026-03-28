import mongoose from 'mongoose';

const contributionSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    post: { type: mongoose.Schema.Types.ObjectId, ref: 'Post', required: true },
    topic: { type: String, required: true },
    type: {
      type: String,
      enum: [
        'integrazione_tecnica',
        'visione_alternativa',
        'domanda_professionale',
        'fonte_riferimento',
      ],
      required: true,
    },
    content: { type: String, required: true, maxLength: 2000 },
    vybeCount: { type: Number, default: 0 },
    ispiraCount: { type: Number, default: 0 },
    moderationFlag: { type: Boolean, default: false },
  },
  { timestamps: true },
);

contributionSchema.index({ post: 1, type: 1 });
contributionSchema.index({ author: 1, topic: 1 });
contributionSchema.index({ moderationFlag: 1, createdAt: -1 });

const Contribution = mongoose.model('Contribution', contributionSchema);

export default Contribution;
