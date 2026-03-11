import jwt from "jsonwebtoken";
import { cache } from "../config/redis.js";
import logger from "../utils/logger.js";

export const isAuth = async (req, res, next) => {
    try {
        const token = req.cookies?.token;

        if (!token) {
            return res.status(401).json({
                message: "Authentication token missing",
                success: false
            });
        }

        try {
            // Check blacklist in Redis
            const isBlacklisted = await cache.get(`blacklist:${token}`);
            if (isBlacklisted) {
                return res.status(401).json({
                    message: "Token revoked",
                    success: false
                });
            }

            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            
            if (!decoded || !decoded.userId) {
                return res.status(401).json({
                    message: "Invalid token structure",
                    success: false
                });
            }

            req.userId = decoded.userId;
            next();
        } catch (error) {
            // Gestione specifica per errore di scadenza o validità token
            if (error.name === 'TokenExpiredError') {
                return res.status(401).json({
                    message: "Token expired",
                    success: false
                });
            }
            if (error.name === 'JsonWebTokenError') {
                return res.status(401).json({
                    message: "Invalid token",
                    success: false
                });
            }
            throw error; // Rilancia per il catch esterno se non è un errore JWT
        }
    } catch (error) {
        logger.error("Auth Middleware Error:", error.message);
        return res.status(500).json({
            message: "Internal server error during authentication",
            success: false
        });
    }
};
