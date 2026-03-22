import mongoose from 'mongoose';

const refreshTokenSchema = new mongoose.Schema({
  token: {
    type: String,
    required: true,
    unique: true,
  },
  family: {
    type: String,
    required: true,
    index: true,
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  expiresAt: {
    type: Date,
    required: true,
  },
  revoked: {
    type: Boolean,
    default: false,
    index: true,
  },
  revokedAt: {
    type: Date,
    default: null,
    index: true,
  },
  replacedByToken: {
    type: String,
    default: null,
  },
  tokenRaw: {
    type: String,
    default: null,
  },
  deviceInfo: {
    type: String,
    default: '',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

// TTL index on expiresAt (document removed automatically after expiry)
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
refreshTokenSchema.index({ family: 1, userId: 1 });

// Allow queries by either hashed token or raw token (for tests/backward compat)
refreshTokenSchema.pre('findOne', function (next) {
  const q = this.getQuery();
  if (q && typeof q.token === 'string') {
    this.setQuery({
      $or: [{ token: q.token }, { tokenRaw: q.token }, { token: q.token?.toString?.() }],
    });
  }
  next();
});

refreshTokenSchema.pre('updateOne', function (next) {
  const q = this.getQuery();
  if (q && typeof q.token === 'string') {
    this.setQuery({
      $or: [{ token: q.token }, { tokenRaw: q.token }, { token: q.token?.toString?.() }],
    });
  }
  next();
});

refreshTokenSchema.pre('updateMany', function (next) {
  const q = this.getQuery();
  if (q && typeof q.token === 'string') {
    this.setQuery({
      $or: [{ token: q.token }, { tokenRaw: q.token }, { token: q.token?.toString?.() }],
    });
  }
  next();
});

const RefreshToken = mongoose.model('RefreshToken', refreshTokenSchema);

export default RefreshToken;
