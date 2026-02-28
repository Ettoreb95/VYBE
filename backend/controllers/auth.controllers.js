import User from "../models/user.model.js";
import { genToken } from "../config/token.js";
import { sanitizeUser } from "../utils/sanitizeUser.js";
import bcrypt from "bcryptjs";
import AppError from "../utils/AppError.js";
import { validateSignupInput, validateEmail, validatePassword } from "../utils/validators.js";
import { ErrorCodes } from "../utils/errorCodes.js";

export const signUp = async (req, res, next) => {
    try {
        const { username, email, password } = req.body;

        // Validazione Input
        const validation = validateSignupInput({ username, email, password });
        if (!validation.valid) {
            return next(new AppError(validation.error, 400, ErrorCodes.VALIDATION_ERROR, validation.field));
        }

        const existingUser = await User.findOne({ $or: [{ email }, { username }] });
        if (existingUser) {
            if (existingUser.email === email) {
                return next(new AppError("Email already in use", 400, ErrorCodes.VALIDATION_ERROR, "email"));
            }
            if (existingUser.username === username) {
                return next(new AppError("Username already taken", 400, ErrorCodes.VALIDATION_ERROR, "username"));
            }
            return next(new AppError("User already exists", 400, ErrorCodes.USER_EXISTS));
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
            return next(new AppError("Error generating authentication token", 500, ErrorCodes.INTERNAL_ERROR));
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
        const emailValidation = validateEmail(email);
        if (!emailValidation.valid) {
            return next(new AppError(emailValidation.error, 400, ErrorCodes.VALIDATION_ERROR, "email"));
        }

        const passwordValidation = validatePassword(password);
        if (!passwordValidation.valid) {
            return next(new AppError(passwordValidation.error, 400, ErrorCodes.VALIDATION_ERROR, "password"));
        }

        const user = await User.findOne({ email });
        if (!user) {
            return next(new AppError("Invalid credentials", 400, ErrorCodes.INVALID_CREDENTIALS));
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return next(new AppError("Invalid credentials", 400, ErrorCodes.INVALID_CREDENTIALS));
        }

        let token;
        try {
            token = genToken(user._id);
        } catch (tokenError) {
            console.error("Token generation failed:", tokenError.message);
            return next(new AppError("Error generating authentication token", 500, ErrorCodes.INTERNAL_ERROR));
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

export const logout = (req, res, next) => {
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
        return next(new AppError("Internal Server Error", 500, ErrorCodes.INTERNAL_ERROR));
    }
};

export const getMe = async (req, res, next) => {
    try {
        const user = await User.findById(req.userId);
        if (!user) {
            return next(new AppError("User not found", 404, ErrorCodes.NOT_FOUND));
        }
        return res.status(200).json({ success: true, user: sanitizeUser(user) });
    } catch (error) {
        next(error);
    }
};
