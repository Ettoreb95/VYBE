import mongoose from "mongoose";

const postSchema = new mongoose.Schema({
    author: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    content: {
        type: String,
        required: true
    },
    topic: {
        type: String,
        default: "general"
    },
    mediaUrl: {
        type: String,
        default: null
    },
    mediaType: {
        type: String,
        default: null
    },
    likes: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    }],
    shares: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    }],
    comments: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "Comment"
    }],
    engagementScore: {
        type: Number,
        default: 0,
        index: true
    },
    targetThreads: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "Post"
    }],
        poll: {
        question: { type: String },
        options: [{
            text: { type: String },
            votes: [{
                user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
                votedAt: { type: Date, default: Date.now }
            }]
        }],
        type: { type: String, enum: ['text', 'multiple', 'scale'] },
        deadline: { type: Date }
    },
    link: {
        url: { type: String },
        preview: {
            title: { type: String },
            description: { type: String },
            image: { type: String },
            siteName: { type: String }
        }
    },
    title: { type: String }
}, { timestamps: true });

postSchema.index({ engagementScore: -1 });
postSchema.index({ createdAt: -1 });
postSchema.index({ author: 1, createdAt: -1 });

postSchema.methods.updateEngagementScore = function() {
    const likesWeight = 0.4;
    const commentsWeight = 0.35;
    const sharesWeight = 0.25;

    const likesCount = this.likes ? this.likes.length : 0;
    const commentsCount = this.comments ? this.comments.length : 0;
    const sharesCount = this.shares ? this.shares.length : 0;

    let score = (likesCount * likesWeight) + (commentsCount * commentsWeight) + (sharesCount * sharesWeight);

    // Time decay: reduce weight if older than 7 days
    const ageInDays = (Date.now() - this.createdAt) / (1000 * 60 * 60 * 24);
    if (ageInDays > 7) {
        // Linear decay or step? "reduce the weight". Let's apply a factor.
        // E.g. 0.5
        score = score * 0.5;
    }

    this.engagementScore = score;
    return this.save();
};

const Post = mongoose.model("Post", postSchema);

export default Post;
