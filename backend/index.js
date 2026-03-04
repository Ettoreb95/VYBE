app.use('/api/search', searchRoutes);
import dotenv from "dotenv";
import mongoose from "mongoose";
import logger from "./utils/logger.js";

import { server } from "./socket.js";

dotenv.config();

const PORT = process.env.PORT || 5001;

const connectToMongoDB = async () => {
    try {
        // Connect to MongoDB
        if (!process.env.MONGO_URI) {
            logger.warn("MONGO_URI not defined, skipping DB connection for now.");
            return;
        }
        await mongoose.connect(process.env.MONGO_URI);
        logger.info("Connected to MongoDB");
    } catch (error) {
        logger.error("Error connecting to MongoDB", { error: error.message });
    }
};

server.listen(PORT, () => {
    connectToMongoDB();
    logger.info(`Server running on port ${PORT}`);
});
