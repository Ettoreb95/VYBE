import Event from '../models/event.model.js';
import logger from './logger.js';

export async function track(name, userId, properties = {}, req = null) {
  try {
    await Event.create({
      name,
      userId: userId || null,
      properties,
      ip: req?.ip,
      userAgent: req?.headers?.['user-agent'],
    });
  } catch (err) {
    logger.warn('Analytics track failed', { name, error: err.message });
  }
}

export async function getEventStats(name, fromDate, toDate) {
  return Event.countDocuments({
    name,
    timestamp: { $gte: fromDate, $lte: toDate },
  });
}

export async function getFunnelStats(events, userId) {
  const results = {};
  for (const name of events) {
    results[name] = await Event.countDocuments({ name, userId });
  }
  return results;
}

export async function getDailyActiveUsers(days = 30) {
  const from = new Date(Date.now() - days * 86400000);
  return Event.aggregate([
    { $match: { timestamp: { $gte: from }, userId: { $ne: null } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp' } },
        users: { $addToSet: '$userId' },
      },
    },
    { $project: { date: '$_id', dau: { $size: '$users' }, _id: 0 } },
    { $sort: { date: 1 } },
  ]);
}
