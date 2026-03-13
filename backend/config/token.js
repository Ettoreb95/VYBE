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
      throw new Error("JWT_ACCESS_SECRET/JWT_SECRET non definito nelle variabili d'ambiente");
    }

    const expirySec = Number(process.env.ACCESS_TOKEN_EXPIRY || 900);
    const token = jwt.sign({ userId }, secret, {
      expiresIn: expirySec,
    });

    return token;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Errore nella generazione del token: ${message}`, { cause: error });
  }
};
