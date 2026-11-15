import axios from 'axios';
import { get as redisGet, setex as redisSetex } from '../config/redis.js';
import logger from '../utils/logger.js';
import { hashIp } from '../utils/crypto.js';

const CACHE_TTL = 3600; // 1 hour
const ABUSEIPDB_KEY = process.env.ABUSEIPDB_API_KEY;
const IPQUALITYSCORE_KEY = process.env.IPQUALITYSCORE_API_KEY;

/**
 * Check IP reputation using AbuseIPDB + IPQualityScore
 * Returns a risk score 0-100
 */
export async function checkIpReputation(ip) {
  const cacheKey = `ip:rep:${ip}`;
  try {
    const cached = await redisGet(cacheKey);
    if (cached) return JSON.parse(cached);
  } catch (_e) {
    logger.warn('Redis miss for IP reputation', { ipHash: hashIp(ip) });
  }

  const results = await Promise.allSettled([checkAbuseIPDB(ip), checkIPQualityScore(ip)]);

  let totalScore = 0;
  let sources = 0;
  const details = {};

  if (results[0].status === 'fulfilled') {
    details.abuseipdb = results[0].value;
    totalScore += results[0].value.abuseConfidenceScore || 0;
    sources++;
  }
  if (results[1].status === 'fulfilled') {
    details.ipqualityscore = results[1].value;
    totalScore += results[1].value.fraudScore || 0;
    sources++;
  }

  const avgScore = sources > 0 ? Math.round(totalScore / sources) : 0;
  const result = {
    ip,
    riskScore: avgScore,
    isHighRisk: avgScore >= 75,
    isMediumRisk: avgScore >= 40 && avgScore < 75,
    details,
    checkedAt: new Date().toISOString(),
  };

  try {
    await redisSetex(cacheKey, CACHE_TTL, JSON.stringify(result));
  } catch (_e) {
    logger.warn('Redis set failed for IP reputation', { ipHash: hashIp(ip) });
  }

  return result;
}

async function checkAbuseIPDB(ip) {
  if (!ABUSEIPDB_KEY) throw new Error('ABUSEIPDB_API_KEY not set');
  const response = await axios.get('https://api.abuseipdb.com/api/v2/check', {
    params: { ipAddress: ip, maxAgeInDays: 30 },
    headers: { Key: ABUSEIPDB_KEY, Accept: 'application/json' },
    timeout: 5000,
  });
  return response.data.data;
}

async function checkIPQualityScore(ip) {
  if (!IPQUALITYSCORE_KEY) throw new Error('IPQUALITYSCORE_API_KEY not set');
  const response = await axios.get(
    `https://ipqualityscore.com/api/json/ip/${IPQUALITYSCORE_KEY}/${ip}`,
    { params: { strictness: 1, allow_public_access_points: true }, timeout: 5000 },
  );
  return response.data;
}

/**
 * Express middleware: block or flag high-risk IPs
 */
export async function ipReputationMiddleware(req, res, next) {
  const ip = req.headers['x-forwarded-for']?.split(',')[0].trim() || req.ip;
  try {
    const rep = await checkIpReputation(ip);
    req.ipReputation = rep;
    if (rep.isHighRisk) {
      logger.warn('High-risk IP blocked', { ipHash: hashIp(ip), score: rep.riskScore });
      return res.status(403).json({
        error: 'Access denied',
        code: 'IP_HIGH_RISK',
      });
    }
    if (rep.isMediumRisk) {
      logger.info('Medium-risk IP flagged', { ipHash: hashIp(ip), score: rep.riskScore });
      req.ipFlagged = true;
    }
  } catch (err) {
    logger.error('IP reputation check failed', { ipHash: hashIp(ip), err: err.message });
    // fail-open: don't block if service is down
  }
  next();
}

export default { checkIpReputation, ipReputationMiddleware };
