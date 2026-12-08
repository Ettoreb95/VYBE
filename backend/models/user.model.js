import mongoose from 'mongoose';
import { encryptField, decryptField } from '../utils/fieldEncryption.js';
import { hashSha256Lowercase } from '../utils/crypto.js';

const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: false },
    emailHash: { type: String, required: true, unique: true, index: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['user', 'admin', 'moderator'], default: 'user' },
    isBanned: { type: Boolean, default: false },
    bannedReason: { type: String, default: null },
    bannedAt: { type: Date, default: null },
    googleId: { type: String, default: null },
    githubId: { type: String, default: null },
    pushSubscriptions: {
      type: [
        {
          endpoint: { type: String, required: true },
          expirationTime: { type: Number, default: null },
          keys: {
            p256dh: { type: String, required: true },
            auth: { type: String, required: true },
          },
          userAgent: { type: String, default: '' },
          createdAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },

    // Profile Data
    name: { type: String, default: '' },
    surname: { type: String, default: '' },
    age: { type: Number, min: 16, max: 120 },
    country: { type: String, uppercase: true, match: /^[A-Z]{2}$/ },
    sex: { type: String, enum: ['M', 'F', 'O'] },
    bio: { type: String, maxLength: 150, default: '' },
    profession: { type: String, default: '' },
    gender: { type: String, enum: ['M', 'F', 'Other', 'Prefer not to say', ''], default: '' },
    profileImage: { type: String, default: '' },
    profileImagePublicId: { type: String, default: null },
    phoneNumber: { type: String, default: '' },

    // 2FA Fields — tutti select:false (mai esposti per default)
    twoFactorSecret: { type: String, default: null, select: false },
    twoFactorEnabled: { type: Boolean, default: false },
    twoFactorMethod: { type: String, enum: ['app', 'email'], default: 'app' },
    twoFactorBackupCodes: { type: [String], default: [], select: false }, // hashed, usati una sola volta

    // E2E Key Agreement (X3DH) — identità crittografica del client.
    // publicKey è ricercabile per lookup; encryptedPrivateKey è cifrata at-rest
    // con lo stesso meccanismo degli altri campi sensibili (select: false).
    publicKey: { type: String, default: null, index: true },
    encryptedPrivateKey: { type: String, default: null, select: false },

    // Settings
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
      followedPosts: { type: Boolean, default: false },
    },
    uiPrefs: {
      darkMode: { type: String, enum: ['System', 'On', 'Off'], default: 'System' },
      vibration: { type: Boolean, default: false },
      linkPreview: { type: Boolean, default: true },
      fontSize: { type: String, enum: ['small', 'medium', 'large'], default: 'medium' },
      accentColor: {
        type: String,
        default: '#6366f1',
        lowercase: true,
        match: /^#[0-9a-f]{6}$/,
      },
      reduceMotion: { type: Boolean, default: false },
      density: {
        type: String,
        enum: ['compact', 'comfortable', 'cozy'],
        default: 'comfortable',
      },
      feedLayout: { type: String, enum: ['card', 'list'], default: 'card' },
      language: {
        type: String,
        enum: ['it', 'en', 'de', 'fr', 'es', 'pt-BR', 'ru', 'tr', 'ja', 'ar', 'zh-CN'],
        default: 'it',
      },
    },
    preferredLanguage: { type: String, default: 'auto' },

    resetOtp: { type: String, select: false },
    resetOtpExpires: { type: Date, select: false },
    isVerified: { type: Boolean, default: false },
    verifyOtp: { type: String, default: null, select: false },
    verifyOtpExpires: { type: Date, default: null, select: false },

    securityQuestionsEnabled: { type: Boolean, default: false },
    securityQuestions: {
      type: [
        {
          questionId: { type: String, required: true },
          answerHash: { type: String, required: true },
        },
      ],
      default: [],
      select: false,
    },
    securityQuestionsUpdatedAt: { type: Date, default: null, select: false },

    resetPasswordToken: { type: String, select: false },
    resetPasswordExpires: { type: Date, select: false },

    // Login security & telemetry
    loginLockedUntil: { type: Date, default: null },
    loginAttempts: { type: Number, default: 0 },
    lastLoginAt: { type: Date, default: null },
    lastLoginIP: { type: String, default: '' },

    favorites: [
      {
        post: { type: mongoose.Schema.Types.ObjectId, ref: 'Post' },
        savedAt: { type: Date, default: Date.now },
      },
    ],
    blockedUsers: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      default: [],
    },
    mutedUsers: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      default: [],
    },
    bookmarks: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Post' }],
    engagementScore: { type: Number, default: 0, index: true },
    accountTier: {
      type: String,
      enum: ['newbie', 'rising', 'veteran'],
      default: 'newbie',
    },
    lastTierUpdate: { type: Date, default: null },

    // GDPR/Privacy — unico oggetto unificato (privacySettings rimosso in Sprint 25)
    consentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Consent', default: null },
    privacy: {
      profileVisibility: {
        type: String,
        enum: ['public', 'followers_only', 'private'],
        default: 'public',
      },
      showOnlineStatus: { type: Boolean, default: true },
      allowMessageFrom: {
        type: String,
        enum: ['everyone', 'following', 'nobody'],
        default: 'everyone',
      },
      indexableBySearch: { type: Boolean, default: true },
      postVisibility: {
        type: String,
        enum: ['Everyone', 'Followers', 'Only Me'],
        default: 'Everyone',
      },
      commentVisibility: {
        type: String,
        enum: ['Everyone', 'Followers', 'Nobody'],
        default: 'Everyone',
      },
      tagApproval: {
        type: String,
        enum: ['Require Approval', 'Allow Always'],
        default: 'Allow Always',
      },
      directMessageVisibility: {
        type: String,
        enum: ['Everyone', 'Followers', 'Nobody'],
        default: 'Everyone',
      },
      accountVisibility: { type: String, enum: ['Public', 'Private'], default: 'Public' },
      followerListVisibility: {
        type: String,
        enum: ['Public', 'Followers', 'Private'],
        default: 'Public',
      },
      newFollowerNotification: {
        type: String,
        enum: ['Notify', 'None'],
        default: 'Notify',
      },
    },

    // S20 - Onboarding & Gamification
    onboardingCompleted: { type: Boolean, default: false },
    interests: [{ type: String }],
    topicMemberships: [
      {
        topic: { type: String, required: true },
        level: { type: Number, default: 0, min: 0, max: 4 },
        joinedAt: { type: Date, default: Date.now },
        vybeReceived: { type: Number, default: 0 },
        contributionsCount: { type: Number, default: 0 },
        ispiraReceived: { type: Number, default: 0 },
        canPublish: { type: Boolean, default: true },
        canComment: { type: Boolean, default: true },
      },
    ],
    loginStreak: { type: Number, default: 0 },
    totalPoints: { type: Number, default: 0 },
    lastLoginDate: { type: Date, default: null },

    // S21 - Monetization
    subscriptionPlan: {
      type: String,
      enum: ['free', 'premium', 'creator'],
      default: 'free',
    },
    subscriptionExpiresAt: { type: Date, default: null },

    // S24 - Mobile API
    expoPushToken: { type: String, default: null },
    realIdentity: {
      firstName: { type: String, default: '' },
      lastName: { type: String, default: '' },
      isRealVerified: { type: Boolean, default: false },
      verifiedAt: { type: Date, default: null },
      documentRef: { type: String, select: false },
    },

    // S13 - Auth Hardening
    refreshTokenFamily: [{ type: String }],
  },
  { timestamps: true },
);

// Include virtuals during JSON/Object conversion to preserve backward compatibility in APIs
userSchema.set('toJSON', { virtuals: true });
userSchema.set('toObject', { virtuals: true });

// Virtual counters backed by Follow collection (transition from embedded arrays)
userSchema.virtual('followersCount', {
  ref: 'Follow',
  localField: '_id',
  foreignField: 'following',
  count: true,
});
userSchema.virtual('followingCount', {
  ref: 'Follow',
  localField: '_id',
  foreignField: 'follower',
  count: true,
});

userSchema.virtual('blocked').get(function () {
  return Array.isArray(this.blockedUsers) ? this.blockedUsers : [];
});

userSchema.virtual('muted').get(function () {
  return Array.isArray(this.mutedUsers) ? this.mutedUsers : [];
});

function dedupeTopicMemberships(topicMemberships) {
  const list = Array.isArray(topicMemberships) ? topicMemberships : [];
  const map = new Map();
  for (const m of list) {
    const topic = String(m?.topic || '').trim();
    if (!topic) continue;
    const prev = map.get(topic);
    if (!prev) {
      map.set(topic, { ...m, topic });
      continue;
    }
    const merged = { ...prev };
    merged.level = Math.max(Number(prev.level || 0), Number(m.level || 0));
    merged.vybeReceived = Math.max(Number(prev.vybeReceived || 0), Number(m.vybeReceived || 0));
    merged.ispiraReceived = Math.max(
      Number(prev.ispiraReceived || 0),
      Number(m.ispiraReceived || 0),
    );
    merged.contributionsCount = Math.max(
      Number(prev.contributionsCount || 0),
      Number(m.contributionsCount || 0),
    );
    merged.canPublish = Boolean(prev.canPublish) || Boolean(m.canPublish);
    merged.canComment = Boolean(prev.canComment) || Boolean(m.canComment);
    merged.joinedAt =
      prev.joinedAt && m.joinedAt
        ? new Date(Math.min(new Date(prev.joinedAt).getTime(), new Date(m.joinedAt).getTime()))
        : prev.joinedAt || m.joinedAt || new Date();
    map.set(topic, merged);
  }
  return Array.from(map.values());
}

function decryptDocSensitive(doc) {
  if (!doc) return;
  try {
    if (doc.email && typeof doc.email === 'string' && doc.email.includes(':')) {
      const dec = decryptField(doc.email);
      if (dec) doc.email = dec;
    }
  } catch {}
  try {
    if (doc.phoneNumber && typeof doc.phoneNumber === 'string' && doc.phoneNumber.includes(':')) {
      const dec = decryptField(doc.phoneNumber);
      if (dec) doc.phoneNumber = dec;
    }
  } catch {}
  try {
    if (
      doc.twoFactorSecret &&
      typeof doc.twoFactorSecret === 'string' &&
      doc.twoFactorSecret.includes(':')
    ) {
      const dec = decryptField(doc.twoFactorSecret);
      if (dec) doc.twoFactorSecret = dec;
    }
  } catch {}
  try {
    if (
      doc.encryptedPrivateKey &&
      typeof doc.encryptedPrivateKey === 'string' &&
      doc.encryptedPrivateKey.includes(':')
    ) {
      const dec = decryptField(doc.encryptedPrivateKey);
      if (dec) doc.encryptedPrivateKey = dec;
    }
  } catch {}
}

userSchema.pre('save', function (next) {
  if (this.isModified('email') && this.email) {
    this.emailHash = hashSha256Lowercase(this.email);
    if (typeof this.email === 'string' && !this.email.includes(':')) {
      this.email = encryptField(this.email);
    }
  }
  if (this.isModified('topicMemberships')) {
    this.topicMemberships = dedupeTopicMemberships(this.topicMemberships);
  }
  if (this.isModified('phoneNumber') && this.phoneNumber) {
    if (typeof this.phoneNumber === 'string' && !this.phoneNumber.includes(':')) {
      this.phoneNumber = encryptField(this.phoneNumber);
    }
  }
  if (this.isModified('twoFactorSecret') && this.twoFactorSecret) {
    if (typeof this.twoFactorSecret === 'string' && !this.twoFactorSecret.includes(':')) {
      this.twoFactorSecret = encryptField(this.twoFactorSecret);
    }
  }
  if (this.isModified('encryptedPrivateKey') && this.encryptedPrivateKey) {
    if (typeof this.encryptedPrivateKey === 'string' && !this.encryptedPrivateKey.includes(':')) {
      this.encryptedPrivateKey = encryptField(this.encryptedPrivateKey);
    }
  }
  next();
});

userSchema.post('init', function (doc) {
  decryptDocSensitive(doc);
  // Lazy migration: privacySettings -> privacy (best-effort)
  try {
    if (doc?.privacySettings) {
      const ps = doc.privacySettings || {};
      const mapped = {};
      if (ps.accountVisibility) {
        mapped.profileVisibility =
          ps.accountVisibility === 'Private'
            ? 'private'
            : ps.accountVisibility === 'Followers'
              ? 'followers_only'
              : 'public';
      }
      if (ps.directMessageVisibility) {
        mapped.allowMessageFrom =
          ps.directMessageVisibility === 'Nobody'
            ? 'nobody'
            : ps.directMessageVisibility === 'Followers'
              ? 'following'
              : 'everyone';
      }
      doc.privacy = { ...(doc.privacy || {}), ...mapped };
      doc.privacySettings = null;
    }
  } catch {}
});

userSchema.post('save', function (doc) {
  decryptDocSensitive(doc);
});

userSchema.post('findOneAndUpdate', async function () {
  try {
    const id = this.getQuery()?._id;
    if (!id) return;
    const fresh = await this.model.findById(id);
    if (!fresh?.topicMemberships) return;
    const nextMemberships = dedupeTopicMemberships(fresh.topicMemberships);
    if (nextMemberships.length === fresh.topicMemberships.length) return;
    fresh.topicMemberships = nextMemberships;
    await fresh.save({ validateBeforeSave: false });
  } catch {}
});

userSchema.post('find', function (docs) {
  if (Array.isArray(docs)) {
    docs.forEach((d) => {
      decryptDocSensitive(d);
      try {
        if (d?.privacySettings) {
          const ps = d.privacySettings || {};
          const mapped = {};
          if (ps.accountVisibility) {
            mapped.profileVisibility =
              ps.accountVisibility === 'Private'
                ? 'private'
                : ps.accountVisibility === 'Followers'
                  ? 'followers_only'
                  : 'public';
          }
          if (ps.directMessageVisibility) {
            mapped.allowMessageFrom =
              ps.directMessageVisibility === 'Nobody'
                ? 'nobody'
                : ps.directMessageVisibility === 'Followers'
                  ? 'following'
                  : 'everyone';
          }
          d.privacy = { ...(d.privacy || {}), ...mapped };
          d.privacySettings = null;
        }
      } catch {}
    });
  } else {
    decryptDocSensitive(docs);
    try {
      if (docs?.privacySettings) {
        const ps = docs.privacySettings || {};
        const mapped = {};
        if (ps.accountVisibility) {
          mapped.profileVisibility =
            ps.accountVisibility === 'Private'
              ? 'private'
              : ps.accountVisibility === 'Followers'
                ? 'followers_only'
                : 'public';
        }
        if (ps.directMessageVisibility) {
          mapped.allowMessageFrom =
            ps.directMessageVisibility === 'Nobody'
              ? 'nobody'
              : ps.directMessageVisibility === 'Followers'
                ? 'following'
                : 'everyone';
        }
        docs.privacy = { ...(docs.privacy || {}), ...mapped };
        docs.privacySettings = null;
      }
    } catch {}
  }
});

userSchema.pre('validate', function (next) {
  try {
    if (this.email) {
      this.emailHash = hashSha256Lowercase(this.email);
    }
  } catch {}
  next();
});

// Indexes
userSchema.index({ username: 'text', name: 'text' });
userSchema.index({ engagementScore: -1 });
userSchema.index({ isBanned: 1, createdAt: -1 });
userSchema.index({ 'privacy.indexableBySearch': 1, username: 1 });
userSchema.index({ 'privacy.accountVisibility': 1 });
userSchema.index({ 'topicMemberships.topic': 1 });
userSchema.index({ googleId: 1 }, { sparse: true });
userSchema.index({ githubId: 1 }, { sparse: true });

const User = mongoose.model('User', userSchema);
export default User;
