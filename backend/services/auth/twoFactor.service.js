import crypto from 'crypto';
import bcrypt from 'bcrypt';
import { TOTP, Secret } from 'otpauth';
import QRCode from 'qrcode';
import UserRepository from '../../repositories/user.repository.js';
import AppError from '../../utils/AppError.js';
import { ErrorCodes } from '../../utils/errorCodes.js';
import { encryptField, decryptField } from '../../utils/fieldEncryption.js';
import logger from '../../utils/logger.js';

const APP_NAME = process.env.APP_NAME || 'VYBE';
const BACKUP_CODE_COUNT = 10;
const TOTP_WINDOW = 1;

/**
 * Decifra il twoFactorSecret cifrato nel DB.
 * @param {string} encryptedSecret
 * @returns {string} secret in chiaro
 */
function decryptSecret(encryptedSecret) {
  if (!encryptedSecret) throw new AppError('2FA non configurato', 400, ErrorCodes.VALIDATION_ERROR);
  try {
    if (typeof encryptedSecret === 'string' && encryptedSecret.includes(':')) {
      return decryptField(encryptedSecret);
    }
    return encryptedSecret;
  } catch {
    throw new AppError('Errore decifratura 2FA', 500, ErrorCodes.INTERNAL_ERROR);
  }
}

/**
 * Verifica un OTP TOTP contro il secret.
 * @param {string} secret - secret in chiaro
 * @param {string} otp - codice 6 cifre
 * @returns {boolean}
 */
function verifyTotp(secret, otp) {
  try {
    const totp = new TOTP({
      secret: Secret.fromBase32(secret),
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
    });
    return totp.validate({ token: String(otp).trim(), window: TOTP_WINDOW }) !== null;
  } catch {
    return false;
  }
}

/**
 * A1 — Genera secret TOTP + URI otpauth + QR code SVG.
 * NON attiva ancora il 2FA — richiede verifica OTP successiva.
 */
export async function setup2FAService({ userId }) {
  const user = await UserRepository.findByIdWithSelect(userId, 'username email twoFactorEnabled');
  if (!user) throw new AppError('Utente non trovato', 404, ErrorCodes.NOT_FOUND);
  if (user.twoFactorEnabled) {
    throw new AppError('2FA già attivo', 409, ErrorCodes.VALIDATION_ERROR);
  }

  // Genera nuovo secret TOTP (base32)
  const secret = new Secret({ size: 20 });
  const secretBase32 = secret.base32;

  // URI otpauth compatibile con Google Authenticator, Authy, ecc.
  const totp = new TOTP({
    issuer: APP_NAME,
    label: user.username || user.email,
    secret,
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
  });
  const otpauthUrl = totp.toString();

  // QR code come stringa SVG (nessun file su disco)
  let qrCodeSvg = null;
  try {
    qrCodeSvg = await QRCode.toString(otpauthUrl, { type: 'svg' });
  } catch (e) {
    logger.warn('QR code generation failed:', e.message);
  }

  // Salva il secret cifrato in modo temporaneo (non ancora attivo)
  const encryptedSecret = encryptField(secretBase32);
  await UserRepository.updateOne(
    { _id: userId },
    { $set: { twoFactorSecret: encryptedSecret, twoFactorEnabled: false } },
  );

  return {
    statusCode: 200,
    body: {
      success: true,
      message: 'Scansiona il QR code con la tua app authenticator, poi conferma con un OTP.',
      data: {
        otpauthUrl,
        qrCodeSvg,
        // secret testuale solo in dev (per testing manuale)
        ...(process.env.NODE_ENV !== 'production' && { secretBase32 }),
      },
    },
  };
}

/**
 * A1 — Verifica l'OTP iniziale e attiva il 2FA.
 * Genera e restituisce i backup codes (mostrati UNA sola volta).
 */
export async function verify2FAService({ userId, otp }) {
  if (!otp) throw new AppError('OTP richiesta', 400, ErrorCodes.VALIDATION_ERROR);

  const user = await UserRepository.findByIdWithSelect(
    userId,
    '+twoFactorSecret +twoFactorEnabled +twoFactorBackupCodes',
  );
  if (!user) throw new AppError('Utente non trovato', 404, ErrorCodes.NOT_FOUND);
  if (user.twoFactorEnabled) {
    throw new AppError('2FA già attivo', 409, ErrorCodes.VALIDATION_ERROR);
  }
  if (!user.twoFactorSecret) {
    throw new AppError('Esegui prima il setup 2FA', 400, ErrorCodes.VALIDATION_ERROR);
  }

  const secretPlain = decryptSecret(user.twoFactorSecret);
  if (!verifyTotp(secretPlain, otp)) {
    throw new AppError('OTP non valida o scaduta', 401, ErrorCodes.INVALID_OTP);
  }

  // Genera backup codes in chiaro (mostrati solo ora)
  const plainBackupCodes = Array.from({ length: BACKUP_CODE_COUNT }, () =>
    crypto.randomBytes(5).toString('hex').toUpperCase(),
  );
  // Cifra per storage (bcrypt, cost 10)
  const hashedBackupCodes = await Promise.all(
    plainBackupCodes.map((code) => bcrypt.hash(code, 10)),
  );

  await UserRepository.updateOne(
    { _id: userId },
    {
      $set: {
        twoFactorEnabled: true,
        twoFactorBackupCodes: hashedBackupCodes,
      },
    },
  );

  return {
    statusCode: 200,
    body: {
      success: true,
      message: '2FA attivato. Conserva i backup codes in modo sicuro — non verranno mostrati di nuovo.',
      data: { backupCodes: plainBackupCodes },
    },
  };
}

/**
 * A1 — Disabilita il 2FA.
 * Richiede password + OTP corrente come double-check.
 */
export async function disable2FAService({ userId, password, otp }) {
  if (!password || !otp) {
    throw new AppError('Password e OTP richiesti', 400, ErrorCodes.VALIDATION_ERROR);
  }

  const user = await UserRepository.findByIdWithSelect(
    userId,
    '+password +twoFactorSecret +twoFactorEnabled',
  );
  if (!user) throw new AppError('Utente non trovato', 404, ErrorCodes.NOT_FOUND);
  if (!user.twoFactorEnabled) {
    throw new AppError('2FA non attivo', 400, ErrorCodes.VALIDATION_ERROR);
  }

  // Verifica password
  const passwordMatch = await bcrypt.compare(password, user.password);
  if (!passwordMatch) {
    throw new AppError('Password non corretta', 401, ErrorCodes.INVALID_CREDENTIALS);
  }

  // Verifica OTP
  const secretPlain = decryptSecret(user.twoFactorSecret);
  if (!verifyTotp(secretPlain, otp)) {
    throw new AppError('OTP non valida o scaduta', 401, ErrorCodes.INVALID_OTP);
  }

  await UserRepository.updateOne(
    { _id: userId },
    {
      $set: { twoFactorEnabled: false },
      $unset: { twoFactorSecret: '', twoFactorBackupCodes: '' },
    },
  );

  return {
    statusCode: 200,
    body: { success: true, message: '2FA disabilitato con successo.' },
  };
}

/**
 * A2 — Conferma OTP nel flow login a due step.
 * Riceve il tempToken (JWT), verifica OTP, emette access+refresh token definitivi.
 */
export async function confirmOtpLoginService({ userId, otp }) {
  if (!otp) throw new AppError('OTP richiesta', 400, ErrorCodes.VALIDATION_ERROR);

  const user = await UserRepository.findByIdWithSelect(
    userId,
    '+twoFactorSecret +twoFactorEnabled +twoFactorBackupCodes',
  );
  if (!user) throw new AppError('Utente non trovato', 404, ErrorCodes.NOT_FOUND);
  if (!user.twoFactorEnabled || !user.twoFactorSecret) {
    throw new AppError('2FA non attivo per questo utente', 400, ErrorCodes.VALIDATION_ERROR);
  }

  const secretPlain = decryptSecret(user.twoFactorSecret);
  const totpValid = verifyTotp(secretPlain, otp);

  if (!totpValid) {
    // Tentativo con backup code
    const normalizedOtp = String(otp).trim().toUpperCase();
    const backupCodes = user.twoFactorBackupCodes || [];
    let matchIndex = -1;
    for (let i = 0; i < backupCodes.length; i++) {
      if (await bcrypt.compare(normalizedOtp, backupCodes[i])) {
        matchIndex = i;
        break;
      }
    }
    if (matchIndex === -1) {
      throw new AppError('OTP non valida o scaduta', 401, ErrorCodes.INVALID_OTP);
    }
    // Consuma il backup code (rimozione)
    const updatedCodes = backupCodes.filter((_, i) => i !== matchIndex);
    await UserRepository.updateOne(
      { _id: userId },
      { $set: { twoFactorBackupCodes: updatedCodes } },
    );
    logger.warn(`[2FA] Backup code utilizzato da userId: ${userId}`);
  }

  return { statusCode: 200, valid: true };
}
