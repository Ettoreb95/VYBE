import mongoose from 'mongoose';

const encryptedBackupSchema = new mongoose.Schema(
  {
    backupId: { type: String, required: true, unique: true, index: true, trim: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    deviceId: { type: String, default: null, trim: true },
    status: {
      type: String,
      enum: ['active', 'revoked', 'deleted'],
      default: 'active',
      index: true,
    },
    backupVersion: { type: String, default: 'E2EE_V2_BACKUP_1', trim: true },
    kdf: {
      name: { type: String, enum: ['argon2id', 'scrypt'], required: true },
      salt: { type: String, required: true, trim: true },
      params: { type: mongoose.Schema.Types.Mixed, required: true, default: {} },
    },
    ciphertext: { type: String, required: true, trim: true, select: false },
    iv: { type: String, required: true, trim: true, select: false },
    authTag: { type: String, required: true, trim: true, select: false },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    rotatedAt: { type: Date, default: null },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

encryptedBackupSchema.index({ userId: 1, updatedAt: -1 });
encryptedBackupSchema.index(
  { userId: 1, status: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'active' },
  },
);

const EncryptedBackup =
  mongoose.models.EncryptedBackup || mongoose.model('EncryptedBackup', encryptedBackupSchema);

export default EncryptedBackup;
