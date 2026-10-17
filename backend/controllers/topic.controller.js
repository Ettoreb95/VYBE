import { joinTopicService } from '../services/topic.service.js';
import logger from '../utils/logger.js';

/**
 * POST /api/v1/topics/:topicId/join
 * Self-join esplicito a un topic (level 1). Idempotente.
 */
export const joinTopic = async (req, res) => {
  try {
    const result = await joinTopicService({ userId: req.userId, topic: req.params.topicId });
    return res.status(result.statusCode).json(result.body);
  } catch (error) {
    logger.error('Join Topic Error:', error.message);
    return res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
};

/**
 * GET /api/v1/topics/:topicId
 * Il primo accesso al topic attiva automaticamente la membership (level 1):
 * è il percorso di onboarding che abilita un utente fresh a pubblicare.
 */
export const getTopic = async (req, res) => {
  try {
    const result = await joinTopicService({ userId: req.userId, topic: req.params.topicId });
    return res.status(result.statusCode).json(result.body);
  } catch (error) {
    logger.error('Get Topic Error:', error.message);
    return res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
};
