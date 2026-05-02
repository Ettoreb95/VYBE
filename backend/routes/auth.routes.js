import express from 'express';
import {
  signUp,
  signIn,
  logout,
  logoutAll,
  getMe,
  requestReset,
  confirmReset,
  forgotPassword,
  verifyEmail,
  resendVerification,
  refresh,
} from '../controllers/auth.controllers.js';
import { setup2FA, verify2FA, disable2FA, confirmOtp } from '../controllers/twoFactorController.js';
import { isAuth } from '../middlewares/isAuth.js';
import { registerValidator, loginValidator } from '../middlewares/validators/auth.validators.js';
import { validateRequest } from '../middlewares/validators/validateRequest.js';
import { getCsrfToken, verifyCsrf as csrfMiddleware } from '../middlewares/csrf.js';
import { refreshTokens, revokeAllUserTokens } from '../services/auth/session.service.js';
import { authLimiter, signinLimiter, passwordResetLimiter } from '../middlewares/rateLimiter.js';
import { antiBrigadingMiddleware as antiCartelloMiddleware } from '../middlewares/antiCartello.js';

const router = express.Router();

router.get('/csrf-token', getCsrfToken);
router.post('/signup', registerValidator, validateRequest, antiCartelloMiddleware, signUp);
router.post(
  '/signin',
  authLimiter,
  signinLimiter,
  loginValidator,
  validateRequest,
  antiCartelloMiddleware,
  signIn,
);
router.post('/logout', logout);
router.delete('/logout', logout);
router.post('/refresh', refresh);
router.post('/logout-all', isAuth, logoutAll);
router.post('/refresh-token', csrfMiddleware, async (req, res, next) => {
  try {
    const rawToken = req.cookies?.['refresh-token'];
    if (!rawToken) return res.status(401).json({ success: false, message: 'NO_REFRESH_TOKEN' });
    const { accessToken, refreshToken } = await refreshTokens(rawToken);
    res
      .cookie('refresh-token', refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000,
        path: '/',
      })
      .json({ success: true, accessToken });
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
router.post('/forgot-password', passwordResetLimiter, forgotPassword);
router.post('/request-reset', requestReset);
router.post('/confirm-reset', confirmReset);
router.post('/verify-email', verifyEmail);
router.post('/resend-verification', resendVerification);
router.get('/me', isAuth, getMe);

// 2FA Routes
router.post('/2fa/setup', isAuth, setup2FA);
router.post('/2fa/verify', isAuth, verify2FA);
router.delete('/2fa/disable', isAuth, disable2FA);
router.post('/2fa/confirm', confirmOtp); // Step 2 login con 2FA (usa tempToken, non richiede isAuth)

export default router;
