import { createClient } from "redis";
import logger from "../utils/logger.js";

const client = createClient({
  socket: {
    host: process.env.REDIS_HOST || "localhost",
    port: parseInt(process.env.REDIS_PORT || "6379", 10)
  },
  password: process.env.REDIS_PASSWORD || undefined
});

client.on("error", (err) => {
  logger.warn(`[Redis] connection error: ${err.message}`);
});

client.on("connect", () => {
  logger.info("[Redis] connected");
});

// Connessione lazy — non blocca il boot se Redis non è disponibile
client.connect().catch((err) => {
  logger.warn(`[Redis] failed to connect at startup: ${err.message}`);
});

export const cache = {
  get: async (key) => {
    try {
      const val = await client.get(key);
      return val ? JSON.parse(val) : null;
    } catch {
      return null;
    }
  },
  set: async (key, value, ttlSeconds = 60) => {
    try {
      await client.setEx(key, ttlSeconds, JSON.stringify(value));
    } catch {
      // Redis non disponibile: fail silently
    }
  },
  del: async (key) => {
    try {
      await client.del(key);
    } catch {}
  }
};

export default client;
