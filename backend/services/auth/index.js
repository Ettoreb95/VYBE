/**
 * auth/index.js — re-export backward compatible
 * Tutti i controller che importano da 'services/auth.service.js'
 * possono migrare gradualmente a questo entry point.
 * I named export sono identici all'originale per zero breaking changes.
 */
import sessionService from './session.service.js';
import passwordService from './password.service.js';
import twoFactorService from './twoFactor.service.js';

// Re-export delle istanze
export { default as sessionService } from './session.service.js';
export { default as passwordService } from './password.service.js';
export { default as twoFactorService } from './twoFactor.service.js';

// Named exports backward-compatible con auth.service.js originale
export const signUpService = (args) => sessionService.signup(args);
export const signInService = (args) => sessionService.signin(args);
export const logoutService = (args) => sessionService.logout(args);
export const logoutAllService = (args) => sessionService.logoutAll(args);
export const refreshService = (args) => sessionService.refresh(args);
export const getMeService = (args) => sessionService.getMe(args);
export const forgotPasswordService = (args) => passwordService.forgotPassword(args);
export const requestResetService = (args) => passwordService.requestReset(args);
export const confirmResetService = (args) => passwordService.confirmReset(args);
export const verifyEmailService = (args) => passwordService.verifyEmail(args);
export const setup2FAService = (args) => twoFactorService.setup(args);
export const enable2FAService = (args) => twoFactorService.enable(args);
export const disable2FAService = (args) => twoFactorService.disable(args);
export const verifyBackupCodeService = (args) => twoFactorService.verifyBackupCode(args);

// Default export: oggetto aggregato per chi usa authService.method()
const authService = {
  signup: (args) => sessionService.signup(args),
  signin: (args) => sessionService.signin(args),
  logout: (args) => sessionService.logout(args),
  logoutAll: (args) => sessionService.logoutAll(args),
  refresh: (args) => sessionService.refresh(args),
  getMe: (args) => sessionService.getMe(args),
  forgotPassword: (args) => passwordService.forgotPassword(args),
  requestReset: (args) => passwordService.requestReset(args),
  confirmReset: (args) => passwordService.confirmReset(args),
  verifyEmail: (args) => passwordService.verifyEmail(args),
  setup2FA: (args) => twoFactorService.setup(args),
  enable2FA: (args) => twoFactorService.enable(args),
  disable2FA: (args) => twoFactorService.disable(args),
  verifyBackupCode: (args) => twoFactorService.verifyBackupCode(args),
};

export default authService;
