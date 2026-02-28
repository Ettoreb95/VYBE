import express from "express";
import dotenv from "dotenv";
import mongoose from "mongoose";
import cookieParser from "cookie-parser";

import authRoutes from "./routes/auth.routes.js";
import userRoutes from "./routes/user.routes.js";
import postRoutes from "./routes/post.routes.js";
import commentRoutes from "./routes/comment.routes.js";
import { app, server } from "./socket.js";
import AppError from "./utils/AppError.js";

dotenv.config();

const PORT = process.env.PORT || 5001;

app.use("/api/auth", authRoutes);
app.use("/api/user", userRoutes);
app.use("/api/posts", postRoutes);
app.use("/api/comments", commentRoutes);

// Global Error Handler
app.use((err, req, res, next) => {
    // Default values
    err.statusCode = err.statusCode || 500;
    err.status = err.status || 'error';

    if (process.env.NODE_ENV === 'development') {
        // In development mostra tutto lo stack
        console.error('ERROR 💥', err);
        res.status(err.statusCode).json({
            success: false,
            status: err.status,
            error: err,
            message: err.message,
            stack: err.stack,
            code: err.code || 'INTERNAL_ERROR'
        });
    } else {
        // In production
        if (err.isOperational) {
            // Errori operazionali fidati: invia messaggio al client
            res.status(err.statusCode).json({
                success: false,
                code: err.code || 'ERROR',
                message: err.message
            });
        } else {
            // Errori di programmazione o sconosciuti: non mostrare dettagli
            console.error('ERROR 💥', err);
            
            // 1) Logga l'errore (potresti usare winston o altro)
            
            // 2) Invia messaggio generico
            res.status(500).json({
                success: false,
                code: 'INTERNAL_ERROR',
                message: 'Internal Server Error'
            });
        }
    }
});

const connectToMongoDB = async () => {
    try {
        // Connect to MongoDB
        if (!process.env.MONGO_URI) {
            console.log("MONGO_URI not defined, skipping DB connection for now.");
            return;
        }
        await mongoose.connect(process.env.MONGO_URI);
        console.log("Connected to MongoDB");
    } catch (error) {
        console.log("Error connecting to MongoDB", error.message);
    }
};

server.listen(PORT, () => {
    connectToMongoDB();
    console.log(`Server running on port ${PORT}`);
});
