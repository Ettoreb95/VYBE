import dotenv from "dotenv";
import mongoose from "mongoose";

import { server } from "./socket.js";

dotenv.config();

const PORT = process.env.PORT || 5001;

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
