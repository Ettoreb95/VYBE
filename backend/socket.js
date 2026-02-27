import { Server } from "socket.io";
import http from "http";
import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const server = http.createServer(app);

// Parse CORS_ORIGIN from environment variable
const corsOrigins = process.env.CORS_ORIGIN 
    ? process.env.CORS_ORIGIN.split(',').map(origin => origin.trim()) 
    : ["http://localhost:5173", "http://localhost:3000"];

const io = new Server(server, {
    cors: {
        origin: corsOrigins,
        methods: ["GET", "POST"],
        credentials: true
    },
});

app.use(cors({
    origin: corsOrigins,
    credentials: true
}));
app.use(express.json());
app.use(cookieParser());

// Mappa per supportare multi-device: Map<userId, Set<socketId>>
const userSocketMap = new Map();

/**
 * Restituisce tutti i socketId associati a un utente.
 * @param {string} userId 
 * @returns {string[]} Array di socketId
 */
export const getSocketIds = (userId) => {
    const sockets = userSocketMap.get(userId);
    return sockets ? Array.from(sockets) : [];
};

// Middleware di autenticazione per Socket.io
io.use((socket, next) => {
    try {
        // Cerca il token in auth object (standard v4) o query params (fallback)
        const token = socket.handshake.auth?.token || socket.handshake.query?.token;

        if (!token) {
            return next(new Error("Authentication error: Token missing"));
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        
        if (!decoded || !decoded.userId) {
            return next(new Error("Authentication error: Invalid token"));
        }

        // Allega userId al socket per uso successivo
        socket.userId = decoded.userId;
        next();

    } catch (error) {
        console.error("Socket Auth Error:", error.message);
        next(new Error("Authentication error: Invalid or expired token"));
    }
});

io.on("connection", (socket) => {
    const userId = socket.userId;
    console.log(`User connected: ${userId} (Socket ID: ${socket.id})`);

    // Aggiungi il socket al set dell'utente
    if (!userSocketMap.has(userId)) {
        userSocketMap.set(userId, new Set());
    }
    userSocketMap.get(userId).add(socket.id);

    // Emetti lista utenti online (solo gli userId)
    io.emit("getOnlineUsers", Array.from(userSocketMap.keys()));

    socket.on("disconnect", () => {
        console.log(`User disconnected: ${userId} (Socket ID: ${socket.id})`);
        
        // Rimuovi il socket specifico dal set
        const userSockets = userSocketMap.get(userId);
        if (userSockets) {
            userSockets.delete(socket.id);
            
            // Se l'utente non ha più socket attivi, rimuovilo dalla mappa e notifica
            if (userSockets.size === 0) {
                userSocketMap.delete(userId);
                io.emit("getOnlineUsers", Array.from(userSocketMap.keys()));
            }
        }
    });
});

export { app, io, server };
