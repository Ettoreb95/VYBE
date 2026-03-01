import mongoose from "mongoose";

const userThreadStatusSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    post: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Post",
        required: true
    },
    lastReadAt: {
        type: Date,
        default: Date.now
    },
    isSubscribed: {
        type: Boolean,
        default: false
    },
    isHidden: {
        type: Boolean,
        default: false
    }
}, { timestamps: true });

// Compound index for fast lookups
userThreadStatusSchema.index({ user: 1, post: 1 }, { unique: true });
// Index for finding subscribed threads
userThreadStatusSchema.index({ user: 1, isSubscribed: 1, isHidden: 1 });

const UserThreadStatus = mongoose.model("UserThreadStatus", userThreadStatusSchema);

export default UserThreadStatus;
