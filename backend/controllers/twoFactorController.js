import {
  setup2FAService,
  verify2FAService,
  disable2FAService,
  confirmOtpLoginService,
} from '../services/auth/index.js';
import { setAuthCookies } from '../utils/cookies.js';
import { genToken } from '../config/token.js';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import RefreshTokenRepository from '../repositories/refreshToken.repository.js';

/**
 * POST /api/auth/2fa/setup
 * Genera secret TOTP + QR code. Non attiva ancora il 2FA.
 */
export async function setup2FA(req, res, next) {
  try {
    const result = await setup2FAService({ userId: req.userId });
    return res.status(result.statusCode).json(result.body);
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/auth/2fa/verify
 * Body: { otp: '123456' }
 * Verifica OTP iniziale e attiva il 2FA. Restituisce backup codes (una volta sola).
 */
export async function verify2FA(req, res, next) {
  try {
    const { otp } = req.body;
    const result = await verify2FAService({ userId: req.userId, otp });
    return res.status(result.statusCode).json(result.body);
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/auth/2fa/disable
 * Body: { password: '...', otp: '123456' }
 * Disabilita il 2FA. Richiede password + OTP come double-check.
 */
export async function disable2FA(req, res, next) {
  try {
    const { password, otp } = req.body;
    const result = await disable2FAService({ userId: req.userId, password, otp });
    return res.status(result.statusCode).json(result.body);
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/auth/2fa/confirm
 * Body: { otp: '123456' }
 * Step 2 del flow login con 2FA attivo.
 * Richiede che sia stato emesso un tempToken dal signin (verificato da isAuth).
 * Se OTP valida, emette access + refresh token definitivi.
 */
export async function confirmOtp(req, res, next) {
  try {
    const { otp, tempToken } = req.body;

    if (!tempToken) {
      return res.status(401).json({ success: false, message: 'Temp token mancante' });
    }

    const secret = process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET;
    if (!secret) {
      return res.status(500).json({ success: false, message: 'Server misconfiguration' });
    }

    let decoded;
    try {
      decoded = jwt.verify(tempToken, secret);
    } catch {
      return res.status(401).json({ success: false, message: 'Temp token non valido o scaduto' });
    }
    if (!decoded?.userId || decoded?.type !== '2fa-pending') {
      return res.status(401).json({ success: false, message: 'Temp token non valido' });
    }

    const userId = String(decoded.userId);
    const result = await confirmOtpLoginService({ userId, otp });

    if (!result.valid) {
      return res.status(401).json({ success: false, message: 'OTP non valida' });
    }

    // OTP valida: emetti token definitivi
    const accessToken = genToken(userId);
    const refreshToken = crypto.randomBytes(64).toString('hex');
    const familyId =
      (crypto.randomUUID && crypto.randomUUID()) || crypto.randomBytes(16).toString('hex');

    await RefreshTokenRepository.create({
      token: refreshToken,
      family: familyId,
      userId,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      deviceInfo: req.headers['user-agent'] || '',
    });
    const delta = totp.validate({ token, window: 1 });
    const valid = Number.isInteger(delta);

    setAuthCookies(res, accessToken, refreshToken);

    return res.status(200).json({
      success: true,
      message: '2FA verificata. Accesso completato.',
      data: { userId },
    });
  } catch (err) {
    next(err);
  }
}
