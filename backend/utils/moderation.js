
// Regex base per insulti comuni (espandibile)
const insults = /\b(idiot[ae]|stupido|cretino|imbecille|scemo|coglione)\b/gi;

export const isValidContrib = (text) => {
    if (insults.test(text)) {
        return { 
            valid: false, 
            reason: "Contributo non conforme agli standard della piattaforma (linguaggio offensivo rilevato)." 
        };
    }
    
    return { valid: true };
};
