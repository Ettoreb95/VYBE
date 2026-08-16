import { get as redisGet, setex as redisSetex } from '../config/redis.js';
import logger from '../utils/logger.js';

export async function ipReputation(req, res, next) {
  const ip = req.ip;
  const key = `ip:blocked:${ip}`;
  try {
    const blocked = await redisGet(key);
    if (blocked) {
      logger.warn('Blocked IP attempted access', { ip, path: req.path });
      return res.status(403).json({ error: 'Access denied' });
    }
  } catch {
    // Redis error → fail open
  }
  next();
}

export async function blockIp(ip, ttlSeconds = 3600) {
  await redisSetex(`ip:blocked:${ip}`, ttlSeconds, '1');
  logger.info('IP blocked', { ip, ttlSeconds });
}
