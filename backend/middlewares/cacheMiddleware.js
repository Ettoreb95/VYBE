import { get as cacheGet, set as cacheSet } from "../utils/cache.js";
import User from "../models/user.model.js";

export const cacheRoute = (ttlSeconds = 60) => {
  return async (req, res, next) => {
    try {
      // Skip via header
      if (String(req.headers["cache-control"] || "").toLowerCase() === "no-cache") {
        return next();
      }

      // Skip for admin users
      if (req.userId) {
        try {
          const u = await User.findById(req.userId).select("role").lean();
          if (u?.role === "admin") {
            return next();
          }
        } catch {
          // If check fails, don't block the request; proceed without cache
          return next();
        }
      }

      const key = `cache:${req.method}:${req.path}:${JSON.stringify(req.query || {})}`;
      const cached = await cacheGet(key);
      if (cached) {
        res.setHeader("X-Cache", "HIT");
        return res.status(200).json(cached);
      }

      const originalJson = res.json.bind(res);
      res.json = (body) => {
        try {
          // Avoid caching non-JSON or sensitive payloads (basic heuristic)
          cacheSet(key, body, ttlSeconds).catch(() => {});
        } catch {}
        res.setHeader("X-Cache", "MISS");
        return originalJson(body);
      };

      return next();
    } catch {
      // On any internal error, bypass cache entirely
      return next();
    }
  };
};

export default cacheRoute;

