import mongoose from "mongoose";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Read package.json to get version
const packageJsonPath = path.join(__dirname, "..", "package.json");
const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, "utf-8"));

export const getHealth = (req, res) => {
    res.status(200).json({
        status: "ok",
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        environment: process.env.NODE_ENV || "development",
        version: packageJson.version || "1.0.0"
    });
};

export const getDbHealth = (req, res) => {
    const state = mongoose.connection.readyState;
    // 0: disconnected, 1: connected, 2: connecting, 3: disconnecting
    
    if (state === 1) {
        return res.status(200).json({
            status: "ok",
            message: "Database connected",
            readyState: state
        });
    } else {
        return res.status(503).json({
            status: "error",
            message: "Database not ready",
            readyState: state
        });
    }
};
