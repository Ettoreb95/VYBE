/**
 * Classe personalizzata per gli errori operazionali dell'applicazione.
 * Estende la classe Error nativa.
 */
class AppError extends Error {
    /**
     * @param {string} message - Messaggio di errore leggibile
     * @param {number} statusCode - Codice di stato HTTP (es. 400, 404, 500)
     * @param {string} code - Codice errore stringa per il client (es. "NOT_FOUND", "VALIDATION_ERROR")
     */
    constructor(message, statusCode, code = "INTERNAL_ERROR") {
        super(message);
        
        this.statusCode = statusCode;
        this.code = code;
        this.isOperational = true; // Flag per distinguere errori previsti da bug di programmazione

        Error.captureStackTrace(this, this.constructor);
    }
}

export default AppError;
