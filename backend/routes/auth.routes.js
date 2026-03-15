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
  refresh,
} from '../controllers/auth.controllers.js';
import { setup2FA, verify2FA, disable2FA, confirmOtp } from '../controllers/twoFactorController.js';
import { isAuth } from '../middlewares/isAuth.js';
import { registerValidator, loginValidator } from '../middlewares/validators/auth.validators.js';
import { validateRequest } from '../middlewares/validators/validateRequest.js';
import { getCsrfToken } from '../middlewares/csrf.js';
import { emailTargetLimiter, authLimiter } from '../middlewares/rateLimit.js';

const router = express.Router();

router.get('/csrf-token', getCsrfToken);
router.post('/signup', registerValidator, validateRequest, signUp);
router.post('/signin', authLimiter, emailTargetLimiter, loginValidator, validateRequest, signIn);
router.post('/logout', logout);
router.delete('/logout', logout);
router.post('/refresh', refresh);
router.post('/logout-all', isAuth, logoutAll);
router.post('/forgot-password', emailTargetLimiter, forgotPassword);
router.post('/request-reset', requestReset);
router.post('/confirm-reset', confirmReset);
router.post('/verify-email', verifyEmail);
router.get('/me', isAuth, getMe);

// 2FA Routes
router.post('/2fa/setup', isAuth, setup2FA);
router.post('/2fa/verify', isAuth, verify2FA);
router.delete('/2fa/disable', isAuth, disable2FA);
router.post('/2fa/confirm', confirmOtp); // Step 2 login con 2FA (usa tempToken, non richiede isAuth)

export default router;
