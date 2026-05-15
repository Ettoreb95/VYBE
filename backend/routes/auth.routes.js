import express from 'express';
import {
  signUp,
  register,
  signIn,
  verifyOtp,
  resendOtp,
  logout,
  logoutAll,
  getMe,
  requestReset,
  confirmReset,
  forgotPassword,
  resendReset,
  resetPassword,
  lockAccount,
  enable2faEmail,
  disable2faEmail,
  verifyEmail,
  resendVerification,
  confirmEmail,
  resendConfirmation,
  refresh,
} from '../controllers/auth.controllers.js';
import {
  recoverySqChallenge,
  recoverySqResetPassword,
} from '../controllers/securityQuestions.controllers.js';
import { setup2FA, verify2FA, disable2FA, confirmOtp } from '../controllers/twoFactorController.js';
import { isAuth } from '../middlewares/isAuth.js';
import {
  registerValidator,
  loginValidator,
  verifyEmailValidator,
  resendVerificationValidator,
} from '../middlewares/validators/auth.validators.js';
import { validateRequest } from '../middlewares/validators/validateRequest.js';
import { getCsrfToken, verifyCsrf as csrfMiddleware } from '../middlewares/csrf.js';
import { refreshTokens, revokeAllUserTokens } from '../services/auth/session.service.js';
import { setAuthCookies } from '../utils/cookie.helper.js';
import {
  authLimiter,
  signinLimiter,
  emailVerifyLimiter,
  emailConfirmLimiter,
} from '../middlewares/rateLimiter.js';
import { antiBrigadingMiddleware as antiCartelloMiddleware } from '../middlewares/antiCartello.js';

const router = express.Router();

router.get('/csrf-token', getCsrfToken);
router.post('/signup', registerValidator, validateRequest, antiCartelloMiddleware, signUp);
router.post(
  '/register',
  emailConfirmLimiter,
  registerValidator,
  validateRequest,
  antiCartelloMiddleware,
  register,
);
router.post(
  '/signin',
  authLimiter,
  signinLimiter,
  loginValidator,
  validateRequest,
  antiCartelloMiddleware,
  signIn,
);
router.post('/verify-otp', verifyOtp);
router.post('/resend-otp', resendOtp);
router.post('/logout', logout);
router.delete('/logout', logout);
router.post('/refresh', refresh);
router.post('/logout-all', isAuth, logoutAll);
router.post('/refresh-token', csrfMiddleware, async (req, res, next) => {
  try {
    const rawToken = req.cookies?.['refresh-token'];
    if (!rawToken) return res.status(401).json({ success: false, message: 'NO_REFRESH_TOKEN' });
    const { accessToken, refreshToken } = await refreshTokens(rawToken);
    setAuthCookies(res, accessToken, refreshToken);
    res.json({ success: true, accessToken });
  } catch (err) {
    next(err);
  }
});
router.post('/logout-all-devices', isAuth, csrfMiddleware, async (req, res, next) => {
  try {
    const userId = req.userId;
    await revokeAllUserTokens(userId);
    res.clearCookie('refresh-token', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
    });
    res.json({ success: true, message: 'Logout da tutti i device effettuato' });
  } catch (err) {
    next(err);
  }
});
router.post('/forgot-password', emailConfirmLimiter, forgotPassword);
router.post('/resend-reset', emailConfirmLimiter, resendReset);
router.post('/reset-password', resetPassword);
router.post('/request-reset', requestReset);
router.post('/confirm-reset', confirmReset);
router.post(
  '/verify-email',
  emailVerifyLimiter,
  verifyEmailValidator,
  validateRequest,
  verifyEmail,
);
router.post(
  '/resend-verification',
  emailVerifyLimiter,
  resendVerificationValidator,
  validateRequest,
  resendVerification,
);
router.get('/confirm', confirmEmail);
router.get('/lock-account', lockAccount);
router.post(
  '/resend-confirmation',
  emailConfirmLimiter,
  resendVerificationValidator,
  validateRequest,
  resendConfirmation,
);
router.post('/recovery/security-questions/challenge', recoverySqChallenge);
router.post('/recovery/security-questions/reset', recoverySqResetPassword);
router.get('/me', isAuth, getMe);

router.post('/2fa/enable', isAuth, enable2faEmail);
router.post('/2fa/disable-email', isAuth, disable2faEmail);

// 2FA Routes
router.post('/2fa/setup', isAuth, setup2FA);
router.post('/2fa/verify', isAuth, verify2FA);
router.delete('/2fa/disable', isAuth, disable2FA);
router.post('/2fa/confirm', confirmOtp); // Step 2 login con 2FA (usa tempToken, non richiede isAuth)

export default router;
