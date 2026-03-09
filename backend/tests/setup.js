import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { beforeAll, afterAll, afterEach, jest } from '@jest/globals';

// Mock Redis globally
jest.mock('../config/redis.js', () => ({
    __esModule: true,
    default: {
        sendCommand: () => Promise.resolve('OK'),
        connect: () => Promise.resolve(),
        quit: () => Promise.resolve(),
        isOpen: true,
        on: () => {},
    },
    cache: {
        get: () => Promise.resolve(null),
        set: () => Promise.resolve(),
    }
}));

let mongoServer;

beforeAll(async () => {
    // Only use external MONGO_URI if explicitly in CI environment or forced
    // This prevents local .env file from breaking tests when local Mongo is not running
    const useRealMongo = process.env.CI === 'true' || process.env.FORCE_REAL_MONGO === 'true';

    if (useRealMongo && process.env.MONGO_URI) {
        if (mongoose.connection.readyState === 0) {
            await mongoose.connect(process.env.MONGO_URI);
        }
    } else {
        // Local testing with MongoMemoryServer
        // We need to unset MONGO_URI if it was loaded from .env to avoid confusion
        // But we can just ignore it and use the memory server URI
        mongoServer = await MongoMemoryServer.create();
        const uri = mongoServer.getUri();
        // Override the process.env.MONGO_URI with the memory server URI for the application to use
        process.env.MONGO_URI = uri; 
        await mongoose.connect(uri);
    }
});

afterAll(async () => {
    await mongoose.disconnect();
    if (mongoServer) {
        await mongoServer.stop();
        // Clean up the overridden env var
        delete process.env.MONGO_URI;
    }
});

afterEach(async () => {
    if (mongoose.connection.readyState !== 0) {
        const collections = mongoose.connection.collections;
        for (const key in collections) {
            await collections[key].deleteMany({});
        }
    }
});

if (!process.env.JWT_SECRET) process.env.JWT_SECRET = 'test-secret';
if (!process.env.NODE_ENV) process.env.NODE_ENV = 'test';

export {};
