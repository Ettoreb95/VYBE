import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
    username: {
        type: String,
        required: true,
        unique: true
    },
    email: {
        type: String,
        required: true,
        unique: true
    },
    password: {
        type: String,
        required: true
    },
    // Profile Data
    name: {
        type: String,
        default: ""
    },
    surname: {
        type: String,
        default: ""
    },
    age: {
        type: Number,
        min: 16,
        max: 120
    },
    country: {
        type: String,
        uppercase: true,
        match: /^[A-Z]{2}$/
    },
    sex: {
        type: String,
        enum: ["M", "F", "O"],
    },
    bio: {
        type: String,
        maxLength: 150,
        default: ""
    },
    profession: {
        type: String,
        default: ""
    },
    gender: {
        type: String,
        enum: ["M", "F", "Other", "Prefer not to say", ""],
        default: ""
    },
    profileImage: {
        type: String,
        default: ""
    },
    // 2FA Fields
    twoFactorSecret: {
        type: String,
        default: null
        // Secret key for TOTP (Time-Based One-Time Password)
    },
    twoFactorEnabled: {
        type: Boolean,
        default: false
        // Flag to enable/disable 2FA for this user
    },
    twoFactorMethod: {
        type: String,
        enum: ['app', 'email'],
        default: 'app'
        // Preferred 2FA method: Authenticator App or Email
    },

    // Settings
    privacySettings: {
        postVisibility: { type: String, enum: ["Everyone", "Followers", "Only Me"], default: "Everyone" },
        commentVisibility: { type: String, enum: ["Everyone", "Followers", "Nobody"], default: "Everyone" },
        newFollowerNotification: { type: String, enum: ["Notify", "None"], default: "Notify" },
        tagApproval: { type: String, enum: ["Require Approval", "Allow Always"], default: "Allow Always" },
        directMessageVisibility: { type: String, enum: ["Everyone", "Followers", "Nobody"], default: "Everyone" },
        accountVisibility: { type: String, enum: ["Public", "Private"], default: "Public" },
        followerListVisibility: { type: String, enum: ["Public", "Followers", "Private"], default: "Public" }
    },
    notificationSettings: {
        browserPush: { type: Boolean, default: true },
        mobilePush: { type: Boolean, default: false },
        emailWeekly: { type: Boolean, default: false },
        emailSecurity: { type: Boolean, default: true },
        likes: { type: Boolean, default: false },
        comments: { type: Boolean, default: false },
        mentions: { type: Boolean, default: true },
        newFollowers: { type: Boolean, default: false },
        followRequests: { type: Boolean, default: true },
        followedPosts: { type: Boolean, default: false }
    },
    uiPrefs: {
        darkMode: { type: String, enum: ["System", "On", "Off"], default: "System" },
        vibration: { type: Boolean, default: false },
        linkPreview: { type: Boolean, default: true }
    },
    resetOtp: {
        type: String
    },
    resetOtpExpires: {
        type: Date
    },
    isVerified: {
        type: Boolean,
        default: false
    },
    verifyOtp: {
        type: String,
        default: null
    },
    verifyOtpExpires: {
        type: Date,
        default: null
    },
    resetPasswordToken: {
        type: String
    },
    resetPasswordExpires: {
        type: Date
    },
    favorites: [{
        post: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Post"
        },
        savedAt: {
            type: Date,
            default: Date.now
        }
    }],
    followers: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    }],
    following: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    }],
    blockedUsers: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    }],
    mutedUsers: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    }],
    bookmarks: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "Post"
    }]
}, { timestamps: true });

const User = mongoose.model("User", userSchema);

export default User;
