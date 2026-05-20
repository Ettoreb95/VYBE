import redisClient from '../config/redis.js';
import logger from '../utils/logger.js';
import {
  detectBrigadingClusters,
  flagBrigadingParticipants,
} from '../services/brigadingDetector.service.js';

const TEN_MINUTES_MS = 10 * 60 * 1000;
const DETECTED_TTL_SECONDS = 24 * 60 * 60;

async function redisExists(key) {
  if (typeof redisClient?.exists === 'function') return redisClient.exists(key);
  if (typeof redisClient?.sendCommand === 'function') {
    const res = await redisClient.sendCommand(['EXISTS', key]);
    return Number(res) || 0;
  }
  return 0;
}

async function redisSAdd(key, members) {
  if (!members || members.length === 0) return;
  if (typeof redisClient?.sAdd === 'function') return redisClient.sAdd(key, members);
  if (typeof redisClient?.sendCommand === 'function') {
    return redisClient.sendCommand(['SADD', key, ...members]);
  }
}

async function redisExpire(key, ttlSeconds) {
  if (typeof redisClient?.expire === 'function') return redisClient.expire(key, ttlSeconds);
  if (typeof redisClient?.sendCommand === 'function') {
    return redisClient.sendCommand(['EXPIRE', key, String(ttlSeconds)]);
  }
}

export async function runBrigadingDetectorOnce(windowMinutes = 30, minReports = 5) {
  const clusters = await detectBrigadingClusters(windowMinutes, minReports);
  if (!clusters || clusters.length === 0) return;

  for (const cluster of clusters) {
    const targetUserId = String(cluster?.targetUserId || '');
    if (!targetUserId) continue;

    const reporterIds = Array.from(
      new Set((cluster?.reporterIds || []).map((id) => String(id))),
    ).filter(Boolean);
    const count = reporterIds.length;
    if (count < minReports) continue;

    const key = `brigading:detected:${targetUserId}`;
    const alreadyProcessed = await redisExists(key);
    if (alreadyProcessed) continue;

    await redisSAdd(key, reporterIds);
    await redisExpire(key, DETECTED_TTL_SECONDS);

    logger.warn('[BrigadingDetector] Brigading detected', {
      targetUserId,
      count,
      reporterIds,
    });

    await flagBrigadingParticipants(reporterIds);
  }
}

export function startBrigadingDetectorWorker() {
  let isRunning = false;

  const tick = async () => {
    if (isRunning) return;
    isRunning = true;
    try {
      await runBrigadingDetectorOnce(30, 5);
    } catch (err) {
      logger.warn('[BrigadingDetector] Tick failed', { error: err?.message || String(err) });
    } finally {
      isRunning = false;
    }
  };

  tick();
  const intervalId = setInterval(tick, TEN_MINUTES_MS);

  return {
    intervalId,
    stop: () => clearInterval(intervalId),
  };
}
