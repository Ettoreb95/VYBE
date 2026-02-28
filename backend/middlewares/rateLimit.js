import { rateLimit } from "express-rate-limit";

export const authLimiter = rateLimit({
	windowMs: 15 * 60 * 1000, // 15 minutes
	limit: 20, // 20 requests per 15 min
	standardHeaders: 'draft-7',
	legacyHeaders: false,
    message: {
        success: false,
        code: "RATE_LIMIT_EXCEEDED",
        message: "Too many login attempts, please try again after 15 minutes"
    }
});

export const writeLimiter = rateLimit({
    windowMs: 10 * 60 * 1000, // 10 minutes
    limit: 50, // 50 requests per 10 min
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
        success: false,
        code: "RATE_LIMIT_EXCEEDED",
        message: "Too many write attempts, please try again after 10 minutes"
    }
});

export const generalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 300, // 300 requests per 15 min
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
        success: false,
        code: "RATE_LIMIT_EXCEEDED",
        message: "Too many requests, please try again after 15 minutes"
    }
});
