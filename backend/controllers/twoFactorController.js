/**
 * twoFactorController.js
 * Thin controller — tutta la logica è in services/auth/twoFactor.service.js
 */
import { setup2FAService, enable2FAService, disable2FAService, verifyBackupCodeService } from '../services/auth/index.js';

// 1. Genera secret e QR code (Step 1 del setup)
export const setup2FA = async (req, res, next) => {
  try {
    const result = await setup2FAService({ userId: req.userId });
    res.status(result.statusCode).json({ success: true, qrCode: result.qrCode, secret: result.secret, message: result.message });
  } catch (err) { next(err); }
};

// 2. Verifica OTP e attiva 2FA definitivamente (Step 2 del setup)
export const verify2FA = async (req, res, next) => {
  try {
    const { token } = req.body;
    const result = await enable2FAService({ userId: req.userId, otp: token });
    res.status(result.statusCode).json({ success: true, message: result.message, backupCodes: result.backupCodes });
  } catch (err) { next(err); }
};

// 3. Disabilita 2FA (richiede password + OTP)
export const disable2FA = async (req, res, next) => {
  try {
    const { password, otp } = req.body;
    const result = await disable2FAService({ userId: req.userId, password, otp });
    res.status(result.statusCode).json({ success: true, message: result.message });
  } catch (err) { next(err); }
};

// 4. Verifica backup code monouso
export const verifyBackupCode = async (req, res, next) => {
  try {
    const { backupCode } = req.body;
    const result = await verifyBackupCodeService({ userId: req.userId, backupCode });
    res.status(result.statusCode).json({ success: true, message: result.message, remainingCodes: result.remainingCodes });
  } catch (err) { next(err); }
};
