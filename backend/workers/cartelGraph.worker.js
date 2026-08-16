import InteractionHistory from '../models/interactionHistory.model.js';
import logger from '../utils/logger.js';
import {
  applyCartelClusterPenalty,
  detectCartelClusters,
} from '../services/cartelGraphDetector.service.js';

const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
const TOP_USER_LIMIT = 1000;

export async function runCartelGraphOnce() {
  const cutoff7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const rows = await InteractionHistory.aggregate([
    { $match: { lastAt: { $gte: cutoff7d } } },
    { $group: { _id: '$userId', total: { $sum: { $ifNull: ['$weeklyCount', 0] } } } },
    { $sort: { total: -1 } },
    { $limit: TOP_USER_LIMIT },
  ]);

  const userIds = (rows || []).map((r) => String(r?._id)).filter(Boolean);
  if (userIds.length < 3) return { sampled: userIds.length, clusters: 0 };

  const clusters = await detectCartelClusters(0.7, 3, userIds, 7);
  for (const cluster of clusters) {
    await applyCartelClusterPenalty(cluster);
  }

  return { sampled: userIds.length, clusters: clusters.length };
}

export function startCartelGraphWorker() {
  let isRunning = false;

  const tick = async () => {
    if (isRunning) return;
    isRunning = true;
    try {
      await runCartelGraphOnce();
    } catch (err) {
      logger.warn('[CartelGraphWorker] Tick failed', { error: err?.message || String(err) });
    } finally {
      isRunning = false;
    }
  };

  tick();
  const intervalId = setInterval(tick, TWO_HOURS_MS);

  return {
    intervalId,
    stop: () => clearInterval(intervalId),
  };
}
