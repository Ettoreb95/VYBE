export {
  signup as signUpService,
  signin as signInService,
  logout as logoutService,
  logoutAll as logoutAllService,
  refresh as refreshService,
  getMe as getMeService,
} from './session.service.js';
export {
  forgotPassword as forgotPasswordService,
  requestReset as requestResetService,
  confirmReset as confirmResetService,
  verifyEmail as verifyEmailService,
} from './password.service.js';
export {
  setup2FAService,
  verify2FAService,
  disable2FAService,
  confirmOtpLoginService,
} from './twoFactor.service.js';
export { sendPasswordResetEmail, sendVerificationEmail } from './email.service.js';

import * as Session from './session.service.js';
import * as Password from './password.service.js';
import * as TwoFA from './twoFactor.service.js';
import * as EmailSvc from './email.service.js';

const authService = {
  signup: Session.signup,
  signin: Session.signin,
  logout: Session.logout,
  logoutAll: Session.logoutAll,
  refresh: Session.refresh,
  getMe: Session.getMe,
  resendVerification: Session.resendVerification,
  forgotPassword: Password.forgotPassword,
  requestReset: Password.requestReset,
  confirmReset: Password.confirmReset,
  verifyEmail: Password.verifyEmail,
  setup2FAService: TwoFA.setup2FAService,
  verify2FAService: TwoFA.verify2FAService,
  disable2FAService: TwoFA.disable2FAService,
  confirmOtpLoginService: TwoFA.confirmOtpLoginService,
  sendPasswordResetEmail: EmailSvc.sendPasswordResetEmail,
  sendVerificationEmail: EmailSvc.sendVerificationEmail,
};

export default authService;
