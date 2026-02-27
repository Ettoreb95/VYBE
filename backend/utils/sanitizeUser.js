/**
 * Rimuove i campi sensibili da un oggetto utente.
 * @param {Object} user - Il documento utente (Mongoose o Plain Object).
 * @returns {Object} L'oggetto utente sanificato.
 */
export const sanitizeUser = (user) => {
    // Converti in oggetto se è un documento Mongoose
    const userObj = user.toObject ? user.toObject() : user;
    
    // Campi sensibili da rimuovere
    const { password, resetOtp, resetOtpExpires, ...rest } = userObj;
    
    return rest;
};
