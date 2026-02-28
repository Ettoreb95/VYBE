import mongoose from "mongoose";
import fs from "fs";
import path from "path";

// Read package.json to get version
const packageJson = JSON.parse(
    fs.readFileSync(path.resolve("./package.json"), "utf-8")
);

export const getHealth = (req, res) => {
    res.status(200).json({
        status: "ok",
        uptime: process.uptime(),
        env: process.env.NODE_ENV,
        version: packageJson.version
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
