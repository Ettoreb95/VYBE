import crypto from 'crypto';
import jwt from 'jsonwebtoken';

/**
 * Genera un JWT per un utente specifico.
 * @param {string} userId - L'ID dell'utente da codificare nel token.
 * @returns {string} Il token JWT generato.
 * @throws {Error} Se la generazione fallisce.
 */
export const genToken = (userId) => {
  try {
    const secret = process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET;
    if (!secret) {
      throw new Error('Segreto JWT non definito: impostare JWT_ACCESS_SECRET o JWT_SECRET');
    }

    const expirySec = Number(process.env.ACCESS_TOKEN_EXPIRY || 900);
    const token = jwt.sign({ userId }, secret, {
      expiresIn: expirySec,
      jwtid: crypto.randomUUID(),
    });

    return token;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Errore nella generazione del token: ${message}`, { cause: error });
  }
};
