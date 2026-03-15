/**
 * auth/index.js — Re-export backward compatible.
 * Sprint 26: entry point unico per tutti i sub-service auth.
 * I controller importano da qui, non dai file singoli.
 */

// Session (signin, signup, logout, refresh, getMe)
export {
  signUpService,
  signInService,
  logoutService,
  logoutAllService,
  refreshService,
  getMeService,
} from '../auth.service.js';

// Password (forgot, reset, verify email)
export {
  forgotPasswordService,
  requestResetService,
  confirmResetService,
  verifyEmailService,
} from '../auth.service.js';

// 2FA
export {
  setup2FAService,
  verify2FAService,
  disable2FAService,
  confirmOtpLoginService,
} from './twoFactor.service.js';
