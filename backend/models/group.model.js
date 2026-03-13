import mongoose from 'mongoose';

const groupSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, maxLength: 100 },
    slug: { type: String, required: true, unique: true, lowercase: true },
    description: { type: String, maxLength: 500, default: '' },
    topics: { type: [String], default: [] },
    avatar: { type: String, default: '' },
    coverImage: { type: String, default: '' },
    creator: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    memberCount: { type: Number, default: 1 },
    isPrivate: { type: Boolean, default: false },
    rules: [{ title: String, description: String }],
  },
  { timestamps: true },
);

groupSchema.index({ slug: 1 });
groupSchema.index({ topics: 1 });

export default mongoose.model('Group', groupSchema);
