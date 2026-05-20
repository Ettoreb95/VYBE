import Report from '../models/report.model.js';
import logger from '../utils/logger.js';
import { applyBrigadingPenalty } from './shadowScore.service.js';

export async function detectBrigadingClusters(windowMinutes = 30, minReports = 5) {
  const windowMs = Math.max(1, Number(windowMinutes)) * 60 * 1000;
  const since = new Date(Date.now() - windowMs);

  const rows = await Report.aggregate([
    {
      $match: {
        targetType: 'user',
        createdAt: { $gte: since },
      },
    },
    {
      $group: {
        _id: '$targetId',
        reporterIds: { $addToSet: '$reporter' },
      },
    },
    {
      $project: {
        reporterIds: 1,
        count: { $size: '$reporterIds' },
      },
    },
    {
      $match: {
        count: { $gte: Math.max(1, Number(minReports)) },
      },
    },
  ]);

  return (rows || []).map((row) => ({
    targetUserId: String(row?._id),
    reporterIds: (row?.reporterIds || []).map((id) => String(id)),
    count: Number(row?.count) || 0,
  }));
}

export async function flagBrigadingParticipants(reporterIds = []) {
  const uniqueReporterIds = Array.from(new Set((reporterIds || []).map((id) => String(id))));
  if (uniqueReporterIds.length === 0) return;

  const results = await Promise.allSettled(
    uniqueReporterIds.map((userId) => applyBrigadingPenalty(userId)),
  );
  const failed = results
    .map((r, i) => ({ r, userId: uniqueReporterIds[i] }))
    .filter(({ r }) => r.status === 'rejected')
    .map(({ userId, r }) => ({ userId, error: r.reason?.message || String(r.reason) }));

  if (failed.length > 0) {
    logger.warn('[BrigadingDetector] Failed to flag brigading participants', {
      failedCount: failed.length,
      failed,
    });
  }
}
