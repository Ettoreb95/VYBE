/**
 * twoFactor.service.js
 * Gestisce: setup2FA, enable2FA, disable2FA, generateBackupCodes
 */
import speakeasy from 'speakeasy';
import qrcode from 'qrcode';
import bcrypt from 'bcrypt';
import crypto from 'crypto';
import AppError from '../../utils/AppError.js';
import { ErrorCodes } from '../../utils/errorCodes.js';
import UserRepository from '../../repositories/user.repository.js';

export class TwoFactorService {
  /**
   * Step 1: genera secret e QR code da mostrare all'utente.
   * Non attiva ancora il 2FA — serve la conferma con OTP valida.
   */
  async setup({ userId }) {
    const user = await UserRepository.findById(userId);
    if (!user) throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);
    if (user.twoFactorEnabled) throw new AppError('2FA already enabled', 400, ErrorCodes.VALIDATION_ERROR);

    const secret = speakeasy.generateSecret({
      name: `VYBE (${user.username})`,
      issuer: 'VYBE',
      length: 32,
    });

    // Salva il secret temporaneo — non ancora attivo
    user.twoFactorSecret = secret.base32;
    await UserRepository.save(user);

    const qrDataUrl = await qrcode.toDataURL(secret.otpauth_url);

    return {
      statusCode: 200,
      secret: secret.base32,
      qrCode: qrDataUrl,
      message: 'Scan the QR code with your authenticator app, then confirm with an OTP to activate 2FA.',
    };
  }

  /**
   * Step 2: verifica OTP e attiva il 2FA definitivamente.
   * Genera anche 8 backup codes monouso.
   */
  async enable({ userId, otp }) {
    if (!otp) throw new AppError('OTP is required', 400, ErrorCodes.VALIDATION_ERROR);
    const user = await UserRepository.findById(userId);
    if (!user) throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);
    if (!user.twoFactorSecret) throw new AppError('2FA setup not initiated. Call /2fa/setup first.', 400, ErrorCodes.VALIDATION_ERROR);
    if (user.twoFactorEnabled) throw new AppError('2FA already enabled', 400, ErrorCodes.VALIDATION_ERROR);

    const valid = speakeasy.totp.verify({
      secret: user.twoFactorSecret,
      encoding: 'base32',
      token: otp,
      window: 1,
    });
    if (!valid) throw new AppError('Invalid OTP — 2FA not activated', 400, ErrorCodes.INVALID_OTP);

    // Genera backup codes (8 codici, hash bcrypt)
    const backupCodes = Array.from({ length: 8 }, () => crypto.randomBytes(5).toString('hex'));
    const hashedBackupCodes = await Promise.all(backupCodes.map((c) => bcrypt.hash(c, 10)));

    user.twoFactorEnabled = true;
    user.twoFactorBackupCodes = hashedBackupCodes;
    await UserRepository.save(user);

    return {
      statusCode: 200,
      message: '2FA enabled successfully. Save your backup codes — they will not be shown again.',
      backupCodes, // ritornati in chiaro UNA SOLA VOLTA
    };
  }

  /**
   * Disabilita 2FA: richiede password + OTP corrente per prevenire lock-out accidentale.
   */
  async disable({ userId, password, otp }) {
    if (!password || !otp) throw new AppError('Password and OTP are required', 400, ErrorCodes.VALIDATION_ERROR);
    const user = await UserRepository.findById(userId);
    if (!user) throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);
    if (!user.twoFactorEnabled) throw new AppError('2FA is not enabled', 400, ErrorCodes.VALIDATION_ERROR);

    const passMatch = await bcrypt.compare(password, user.password);
    if (!passMatch) throw new AppError('Invalid password', 401, ErrorCodes.INVALID_CREDENTIALS);

    const valid = speakeasy.totp.verify({
      secret: user.twoFactorSecret,
      encoding: 'base32',
      token: otp,
      window: 1,
    });
    if (!valid) throw new AppError('Invalid OTP', 400, ErrorCodes.INVALID_OTP);

    user.twoFactorEnabled = false;
    user.twoFactorSecret = undefined;
    user.twoFactorBackupCodes = [];
    await UserRepository.save(user);

    return { statusCode: 200, message: '2FA disabled successfully' };
  }

  /**
   * Usa un backup code monouso al posto dell'OTP TOTP.
   * Invalida il codice usato dopo la verifica.
   */
  async verifyBackupCode({ userId, backupCode }) {
    if (!backupCode) throw new AppError('Backup code is required', 400, ErrorCodes.VALIDATION_ERROR);
    const user = await UserRepository.findById(userId);
    if (!user) throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);
    if (!user.twoFactorEnabled) throw new AppError('2FA is not enabled', 400, ErrorCodes.VALIDATION_ERROR);

    let matchIndex = -1;
    for (let i = 0; i < (user.twoFactorBackupCodes || []).length; i++) {
      const match = await bcrypt.compare(backupCode, user.twoFactorBackupCodes[i]);
      if (match) { matchIndex = i; break; }
    }
    if (matchIndex === -1) throw new AppError('Invalid backup code', 401, ErrorCodes.INVALID_OTP);

    // Invalida il codice usato (rimuovilo dall'array)
    user.twoFactorBackupCodes.splice(matchIndex, 1);
    await UserRepository.save(user);

    return { statusCode: 200, message: 'Backup code accepted', remainingCodes: user.twoFactorBackupCodes.length };
  }
}

export default new TwoFactorService();
