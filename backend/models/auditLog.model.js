import mongoose from 'mongoose';
import crypto from 'crypto';

const ACTIONS = [
  'LOGIN_ATTEMPT',
  'LOGIN_FAILED',
  'LOGIN_BLOCKED',
  'LOGIN_2FA_REQUIRED',
  'LOGIN',
  'LOGOUT',
  'DELETE_POST',
  'DELETE_ACCOUNT',
  'EXPORT_DATA',
  'CHANGE_PASSWORD',
  'PASSWORD_RESET_REQUEST',
  'PASSWORD_RESET_TOKEN',
  'LOCK_ACCOUNT',
  'RECOVERY_SQ_CHALLENGE',
  'RECOVERY_SQ_FAILED',
  'RECOVERY_SQ_RESET',
  'OTP_2FA_SENT',
  'OTP_2FA_VERIFIED',
  'OTP_2FA_FAILED',
  'OTP_2FA_LOCKED',
  'TWOFA_ENABLED',
  'TWOFA_DISABLED',
];

const auditLogSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true }, // SHA-256 hash (salted)
    action: { type: String, enum: ACTIONS, required: true, index: true },
    ipHash: { type: String, default: '' },
    userAgent: { type: String, default: '' },
    resource: { type: String, default: '' },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
    timestamp: { type: Date, default: Date.now },
    success: { type: Boolean, default: true },
  },
  { timestamps: true },
);

auditLogSchema.index({ userId: 1, createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });
auditLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 15552000 });

const AuditLog = mongoose.model('AuditLog', auditLogSchema);

export const hashWithSalt = (value) => {
  const salt = String(process.env.LOG_IP_SALT || '').trim();
  if (!salt) throw new Error('LOG_IP_SALT is required for hashing');
  return crypto.createHash('sha256').update(`${value}${salt}`).digest('hex');
};

export async function saveAuditLog({
  action,
  req,
  userId,
  resource = '',
  success = true,
  meta = {},
}) {
  try {
    const hashedUserId = hashWithSalt(userId || 'anonymous');
    const ipHash = hashWithSalt(req?.ip || 'unknown');
    const userAgent = req?.headers?.['user-agent'] || '';
    await AuditLog.create({
      userId: hashedUserId,
      action,
      ipHash,
      userAgent,
      resource,
      meta,
      timestamp: new Date(),
      success,
    });
  } catch {
    // Best-effort: non bloccare la richiesta in caso di errore di audit
  }
}

export default AuditLog;
