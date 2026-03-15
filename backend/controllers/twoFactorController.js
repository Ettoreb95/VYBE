import {
  setup2FAService,
  verify2FAService,
  disable2FAService,
  confirmOtpLoginService,
} from '../services/auth/twoFactor.service.js';
import { setAuthCookies } from '../utils/cookie.helper.js';
import { genToken } from '../config/token.js';
import crypto from 'crypto';
import RefreshTokenRepository from '../repositories/refreshToken.repository.js';

export async function setup2FA(req, res, next) {
  try {
    const result = await setup2FAService({ userId: req.userId });
    return res.status(result.statusCode).json(result.body);
  } catch (err) {
    next(err);
  }
}

export async function verify2FA(req, res, next) {
  try {
    const { otp } = req.body;
    const result = await verify2FAService({ userId: req.userId, otp });
    return res.status(result.statusCode).json(result.body);
  } catch (err) {
    next(err);
  }
}

export async function disable2FA(req, res, next) {
  try {
    const { password, otp } = req.body;
    const result = await disable2FAService({ userId: req.userId, password, otp });
    return res.status(result.statusCode).json(result.body);
  } catch (err) {
    next(err);
  }
}

export async function confirmOtp(req, res, next) {
  try {
    const { otp } = req.body;
    const result = await confirmOtpLoginService({ userId: req.userId, otp });

    if (!result.valid) {
      return res.status(401).json({ success: false, message: 'OTP non valida' });
    }

    const accessToken = genToken(req.userId);
    const refreshToken = crypto.randomBytes(64).toString('hex');
    const familyId =
      (crypto.randomUUID && crypto.randomUUID()) || crypto.randomBytes(16).toString('hex');

    await RefreshTokenRepository.create({
      token: refreshToken,
      family: familyId,
      userId: req.userId,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      deviceInfo: req.headers['user-agent'] || '',
    });

    setAuthCookies(res, accessToken, refreshToken);

    return res.status(200).json({
      success: true,
      message: '2FA verificata. Accesso completato.',
      data: { userId: req.userId },
    });
  } catch (err) {
    next(err);
  }
}
