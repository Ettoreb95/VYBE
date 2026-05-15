export {
  signup as signUpService,
  signin as signInService,
  logout as logoutService,
  logoutAll as logoutAllService,
  refresh as refreshService,
  getMe as getMeService,
  finalizeTwoFactorLogin as finalizeTwoFactorLoginService,
} from './session.service.js';
export {
  forgotPassword as forgotPasswordService,
  requestReset as requestResetService,
  confirmReset as confirmResetService,
  verifyEmail as verifyEmailService,
  validatePasswordResetToken as validatePasswordResetTokenService,
  resetPasswordWithToken as resetPasswordWithTokenService,
  resendResetLink as resendResetLinkService,
  createRecoverySecurityQuestionsChallenge as createRecoverySecurityQuestionsChallengeService,
  resetPasswordWithSecurityQuestions as resetPasswordWithSecurityQuestionsService,
} from './password.service.js';
export {
  setup2FAService,
  verify2FAService,
  disable2FAService,
  confirmOtpLoginService,
} from './twoFactor.service.js';
export { generateEmailOtp2fa, verifyEmailOtp2fa, cleanupExpiredOtp2fa } from './otp2fa.service.js';
export { sendPasswordResetEmail, sendVerificationEmail } from './email.service.js';

import * as Session from './session.service.js';
import * as Password from './password.service.js';
import * as TwoFA from './twoFactor.service.js';
import * as Otp2fa from './otp2fa.service.js';
import * as EmailSvc from './email.service.js';

const authService = {
  signup: Session.signup,
  signin: Session.signin,
  logout: Session.logout,
  logoutAll: Session.logoutAll,
  refresh: Session.refresh,
  getMe: Session.getMe,
  finalizeTwoFactorLogin: Session.finalizeTwoFactorLogin,
  resendVerification: Session.resendVerification,
  forgotPassword: Password.forgotPassword,
  validatePasswordResetToken: Password.validatePasswordResetToken,
  resetPasswordWithToken: Password.resetPasswordWithToken,
  resendResetLink: Password.resendResetLink,
  requestReset: Password.requestReset,
  confirmReset: Password.confirmReset,
  verifyEmail: Password.verifyEmail,
  createRecoverySecurityQuestionsChallenge: Password.createRecoverySecurityQuestionsChallenge,
  resetPasswordWithSecurityQuestions: Password.resetPasswordWithSecurityQuestions,
  setup2FAService: TwoFA.setup2FAService,
  verify2FAService: TwoFA.verify2FAService,
  disable2FAService: TwoFA.disable2FAService,
  confirmOtpLoginService: TwoFA.confirmOtpLoginService,
  generateEmailOtp2fa: Otp2fa.generateEmailOtp2fa,
  verifyEmailOtp2fa: Otp2fa.verifyEmailOtp2fa,
  cleanupExpiredOtp2fa: Otp2fa.cleanupExpiredOtp2fa,
  sendPasswordResetEmail: EmailSvc.sendPasswordResetEmail,
  sendVerificationEmail: EmailSvc.sendVerificationEmail,
};

export default authService;
