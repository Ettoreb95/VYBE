import User from "../models/user.model.js";
import { genToken } from "../config/token.js";
import { sanitizeUser } from "../utils/sanitizeUser.js";
import bcrypt from "bcryptjs";

export const signUp = async (req, res) => {
    try {
        const { username, email, password } = req.body;

        if (!username || !email || !password) {
            return res.status(400).json({ success: false, message: "All fields are required" });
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
            return res.status(500).json({ success: false, message: "Error generating authentication token" });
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
        console.error("SignUp Error:", error.message);
        return res.status(500).json({ success: false, message: "Internal Server Error" });
    }
};

export const signIn = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ success: false, message: "Email and password are required" });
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
            return res.status(500).json({ success: false, message: "Error generating authentication token" });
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
        console.error("SignIn Error:", error.message);
        return res.status(500).json({ success: false, message: "Internal Server Error" });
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

export const getMe = async (req, res) => {
    try {
        const user = await User.findById(req.userId);
        if (!user) {
            return res.status(404).json({ success: false, message: "User not found" });
        }
        return res.status(200).json({ success: true, user: sanitizeUser(user) });
    } catch (error) {
        console.error("GetMe Error:", error.message);
        return res.status(500).json({ success: false, message: "Internal Server Error" });
    }
};
