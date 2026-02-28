/**
 * Valida il formato dell'email.
 * @param {string} email 
 * @returns {Object} { valid: boolean, error: string | null }
 */
export const validateEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || !emailRegex.test(email)) {
        return { 
            valid: false, 
            error: "Please provide a valid email address." 
        };
    }
    return { valid: true, error: null };
};

/**
 * Valida la complessità della password.
 * @param {string} password 
 * @returns {Object} { valid: boolean, error: string | null }
 */
export const validatePassword = (password) => {
    // Minimo 8 caratteri, almeno 1 numero e 1 lettera maiuscola
    const passwordRegex = /^(?=.*\d)(?=.*[A-Z]).{8,}$/;
    if (!password || !passwordRegex.test(password)) {
        return { 
            valid: false, 
            error: "Password must be at least 8 characters long, contain at least one number and one uppercase letter.",
            field: "password"
        };
    }
    return { valid: true, error: null };
};

/**
 * Valida i dati di input per la registrazione.
 * @param {Object} data - { username, email, password }
 * @returns {Object} { valid: boolean, error: string | null }
 */
export const validateSignupInput = ({ username, email, password }) => {
    // 1. Username: 3-30 caratteri, solo [a-zA-Z0-9_], no spazi
    const usernameRegex = /^[a-zA-Z0-9_]{3,30}$/;
    if (!username || !usernameRegex.test(username)) {
        return { 
            valid: false, 
            error: "Username must be 3-30 characters long and contain only letters, numbers, and underscores.",
            field: "username"
        };
    }

    // 2. Email: usa helper condiviso
    const emailValidation = validateEmail(email);
    if (!emailValidation.valid) {
        return { 
            valid: false, 
            error: emailValidation.error,
            field: "email"
        };
    }

    // 3. Password: usa helper condiviso
    const passwordValidation = validatePassword(password);
    if (!passwordValidation.valid) {
        return { 
            valid: false, 
            error: passwordValidation.error,
            field: "password"
        };
    }

    return { valid: true, error: null };
};
