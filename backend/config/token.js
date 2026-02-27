import jwt from "jsonwebtoken";

/**
 * Genera un JWT per un utente specifico.
 * @param {string} userId - L'ID dell'utente da codificare nel token.
 * @returns {string} Il token JWT generato.
 * @throws {Error} Se la generazione fallisce.
 */
export const genToken = (userId) => {
    try {
        if (!process.env.JWT_SECRET) {
            throw new Error("JWT_SECRET non definito nelle variabili d'ambiente");
        }
        
        const token = jwt.sign({ userId }, process.env.JWT_SECRET, {
            expiresIn: "7d" // Durata ridotta a 7 giorni come richiesto
        });
        
        return token;
    } catch (error) {
        throw new Error(`Errore nella generazione del token: ${error.message}`);
    }
};
