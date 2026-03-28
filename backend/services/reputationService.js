import User from '../models/user.model.js';
import logger from '../utils/logger.js';
import { TOPIC_LEVELS } from '../config/topicLevels.js';
/**
 * incrementTopicMetric(userId, topic, field, value)
 * - Aggiorna atomicamente una metrica nella membership del topic
 * - Non crea membership se assente
 */
export async function incrementTopicMetric(userId, topic, field, value) {
  try {
    await User.updateOne(
      { _id: userId, 'topicMemberships.topic': topic },
      { $inc: { [`topicMemberships.$[tm].${field}`]: value } },
      { arrayFilters: [{ 'tm.topic': topic }] },
    );
    const doc = await User.findOne(
      { _id: userId, 'topicMemberships.topic': topic },
      { 'topicMemberships.$': 1 },
    ).lean();
    return doc?.topicMemberships?.[0] || null;
  } catch (err) {
    logger.error('[ReputationService] incrementTopicMetric error', { error: err.message });
    return null;
  }
}

/**
 * recalculateBadge(userId, topic)
 * - Ricalcola il livello badge in base a TOPIC_LEVELS (4→0)
 * - Aggiorna se cambia e notifica via evento socket + Event telemetry
 */
export async function recalculateBadge(userId, topic) {
  try {
    const doc = await User.findOne(
      { _id: userId, 'topicMemberships.topic': topic },
      { 'topicMemberships.$': 1 },
    ).lean();
    const m = doc?.topicMemberships?.[0];
    if (!m) return;

    let newLevel = 0;
    for (let lvl = 4; lvl >= 1; lvl--) {
      const cfg = TOPIC_LEVELS[lvl];
      if (m.vybeReceived >= cfg.vybeMin && m.contributionsCount >= cfg.contribMin) {
        newLevel = lvl;
        break;
      }
    }

    if (m.level !== newLevel) {
      await User.updateOne(
        { _id: userId, 'topicMemberships.topic': topic },
        { $set: { 'topicMemberships.$[tm].level': newLevel } },
        { arrayFilters: [{ 'tm.topic': topic }] },
      );
      const refreshed = await User.findOne(
        { _id: userId, 'topicMemberships.topic': topic },
        { 'topicMemberships.$': 1 },
      ).lean();
      return refreshed?.topicMemberships?.[0] || null;
    }
    return m;
  } catch (err) {
    logger.error('[ReputationService] recalculateBadge error', { error: err.message });
  }
}

/**
 * processIspiraCascade(sharerId, originalAuthorId, topic, currentMetrics)
 * - Incrementa ispiraReceived per condivisore (+1) e autore (+0.3 arrotondato a 1 decimale)
 * - Ricalcola badge per entrambi
 */
export async function processIspiraCascade(
  sharerId,
  originalAuthorId,
  topic,
  _currentMetrics = null,
) {
  try {
    await incrementTopicMetric(sharerId, topic, 'ispiraReceived', 1);
    const incOriginal = Math.round(0.3 * 10) / 10;
    await incrementTopicMetric(originalAuthorId, topic, 'ispiraReceived', incOriginal);
  } catch (err) {
    logger.error('[ReputationService] ispira increment failed', {
      sharerId,
      originalAuthorId,
      topic,
      err: err?.message || String(err),
    });
  }

  try {
    await recalculateBadge(sharerId, topic);
  } catch (err) {
    logger.warn('[ReputationService] badge recalculation failed for sharer', {
      sharerId,
      topic,
      err: err?.message || String(err),
    });
  }

  try {
    await recalculateBadge(originalAuthorId, topic);
  } catch (err) {
    logger.warn('[ReputationService] badge recalculation failed for original author', {
      originalAuthorId,
      topic,
      err: err?.message || String(err),
    });
  }
}
