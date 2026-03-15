/**
 * auth/index.js — Entry point unico per tutti i sub-service auth.
 * Sprint 26: backward compatible con tutti i controller esistenti.
 * I controller importano da qui, non dai file singoli.
 */

// ─── Session ───────────────────────────────────────────────────────────────
export {
  signup  as signUpService,
  signin  as signInService,
  logout  as logoutService,
  logoutAll as logoutAllService,
  refresh as refreshService,
  getMe   as getMeService,
} from './session.service.js';

// ─── Password & Email verification ────────────────────────────────────────
export {
  forgotPassword  as forgotPasswordService,
  requestReset    as requestResetService,
  confirmReset    as confirmResetService,
  verifyEmail     as verifyEmailService,
} from './password.service.js';

// ─── 2FA ──────────────────────────────────────────────────────────────────
export {
  setup2FAService,
  verify2FAService,
  disable2FAService,
  confirmOtpLoginService,
} from './twoFactor.service.js';

// ─── Email SMTP (usabile da altri service se necessario) ───────────────────
export {
  sendPasswordResetEmail,
  sendVerificationEmail,
} from './email.service.js';
