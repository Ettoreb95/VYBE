/**
 * auth.service.js — LEGACY SHIM (Sprint 26)
 *
 * Questo file è mantenuto solo per backward compatibility con:
 * - test esistenti che importano da '../services/auth.service.js'
 * - qualsiasi import diretto non ancora migrato
 *
 * NON aggiungere logica qui. Usa i sub-service in services/auth/.
 * TODO Sprint 27: rimuovere questo file e aggiornare tutti gli import.
 */
export class AuthService {
  async signup(args)    { return (await import('./auth/session.service.js')).signup(args); }
  async signin(args)    { return (await import('./auth/session.service.js')).signin(args); }
  async logout(args)    { return (await import('./auth/session.service.js')).logout(args); }
  async logoutAll(args) { return (await import('./auth/session.service.js')).logoutAll(args); }
  async refresh(args)   { return (await import('./auth/session.service.js')).refresh(args); }
  async getMe(args)     { return (await import('./auth/session.service.js')).getMe(args); }

  async forgotPassword(args) { return (await import('./auth/password.service.js')).forgotPassword(args); }
  async requestReset(args)   { return (await import('./auth/password.service.js')).requestReset(args); }
  async confirmReset(args)   { return (await import('./auth/password.service.js')).confirmReset(args); }
  async verifyEmail(args)    { return (await import('./auth/password.service.js')).verifyEmail(args); }
}

const authService = new AuthService();
export default authService;

// Named exports — backward compatible
export const signUpService       = (args) => authService.signup(args);
export const signInService       = (args) => authService.signin(args);
export const logoutService       = (args) => authService.logout(args);
export const logoutAllService    = (args) => authService.logoutAll(args);
export const refreshService      = (args) => authService.refresh(args);
export const getMeService        = (args) => authService.getMe(args);
export const forgotPasswordService = (args) => authService.forgotPassword(args);
export const requestResetService   = (args) => authService.requestReset(args);
export const confirmResetService   = (args) => authService.confirmReset(args);
export const verifyEmailService    = (args) => authService.verifyEmail(args);
