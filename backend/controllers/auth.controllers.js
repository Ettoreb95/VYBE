import User from "../models/user.model.js";
import { genToken } from "../config/token.js";
import { sanitizeUser } from "../utils/sanitizeUser.js";
import bcrypt from "bcryptjs";
import AppError from "../utils/AppError.js";

/**
 * Valida i dati di input per la registrazione.
 * @param {Object} data - { username, email, password }
 * @returns {Object} { valid: boolean, error: string | null }
 */
const validateSignupInput = ({ username, email, password }) => {
    // 1. Username: 3-30 caratteri, solo [a-zA-Z0-9_], no spazi
    const usernameRegex = /^[a-zA-Z0-9_]{3,30}$/;
    if (!username || !usernameRegex.test(username)) {
        return { 
            valid: false, 
            error: "Username must be 3-30 characters long and contain only letters, numbers, and underscores.",
            field: "username"
        };
    }

    // 2. Email: regex base RFC-compliant
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || !emailRegex.test(email)) {
        return { 
            valid: false, 
            error: "Please provide a valid email address.",
            field: "email"
        };
    }

    // 3. Password: minimo 8 caratteri, almeno 1 numero
    // (Opzionale: puoi aggiungere anche lettere maiuscole/minuscole se vuoi essere più stretto)
    const passwordRegex = /^(?=.*\d).{8,}$/;
    if (!password || !passwordRegex.test(password)) {
        return { 
            valid: false, 
            error: "Password must be at least 8 characters long and contain at least one number.",
            field: "password"
        };
    }

    return { valid: true, error: null };
};

export const signUp = async (req, res, next) => {
    try {
        const { username, email, password } = req.body;

        // Validazione Input
        const validation = validateSignupInput({ username, email, password });
        if (!validation.valid) {
            return res.status(400).json({ 
                success: false, 
                code: "VALIDATION_ERROR", 
                field: validation.field,
                message: validation.error 
            });
        }

        const existingUser = await User.findOne({ $or: [{ email }, { username }] });
        if (existingUser) {
            return res.status(400).json({ success: false, message: "User already exists" });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const newUser = new User({
            username,
            email,
            password: hashedPassword,
        });

        await newUser.save();

        let token;
        try {
            token = genToken(newUser._id);
        } catch (tokenError) {
            console.error("Token generation failed:", tokenError.message);
            return next(new AppError("Error generating authentication token", 500));
        }

        res.cookie("token", token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: process.env.NODE_ENV === "production" ? "None" : "Lax",
            maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
        });

        return res.status(201).json({
            success: true,
            user: sanitizeUser(newUser),
            message: "User registered successfully"
        });

    } catch (error) {
        next(error);
    }
};

export const signIn = async (req, res, next) => {
    try {
        const { email, password } = req.body;

        // Validazione base input
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!email || !emailRegex.test(email)) {
             return res.status(400).json({ 
                success: false, 
                code: "VALIDATION_ERROR", 
                field: "email", 
                message: "Please provide a valid email address." 
            });
        }

        if (!password || password.length < 1) {
             return res.status(400).json({ 
                success: false, 
                code: "VALIDATION_ERROR", 
                field: "password", 
                message: "Password is required." 
            });
        }

        const user = await User.findOne({ email });
        if (!user) {
            return res.status(400).json({ success: false, message: "Invalid credentials" });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).json({ success: false, message: "Invalid credentials" });
        }

        let token;
        try {
            token = genToken(user._id);
        } catch (tokenError) {
            console.error("Token generation failed:", tokenError.message);
            return next(new AppError("Error generating authentication token", 500));
        }

        res.cookie("token", token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: process.env.NODE_ENV === "production" ? "None" : "Lax",
            maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
        });

        return res.status(200).json({
            success: true,
            user: sanitizeUser(user),
            message: "Logged in successfully"
        });

    } catch (error) {
        next(error);
    }
};

export const logout = (req, res) => {
    try {
        res.cookie("token", "", {
            maxAge: 0,
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: process.env.NODE_ENV === "production" ? "None" : "Lax"
        });
        return res.status(200).json({ success: true, message: "Logged out successfully" });
    } catch (error) {
        console.error("Logout Error:", error.message);
        return res.status(500).json({ success: false, message: "Internal Server Error" });
    }
};

export const getMe = async (req, res, next) => {
    try {
        const user = await User.findById(req.userId);
        if (!user) {
            return res.status(404).json({ success: false, message: "User not found" });
        }
        return res.status(200).json({ success: true, user: sanitizeUser(user) });
    } catch (error) {
        next(error);
    }
};
