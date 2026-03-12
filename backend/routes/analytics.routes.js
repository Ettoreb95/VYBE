import express from 'express';
import { isAuth } from '../middlewares/isAuth.js';
import { isAdmin } from '../middlewares/isAdmin.js';
import { getEventStats, getFunnelStats, getDailyActiveUsers } from '../utils/analytics.js';
import { getExperimentStats } from '../utils/abTesting.js';

const router = express.Router();

router.use(isAuth, isAdmin);

router.get('/events', async (req, res) => {
  try {
    const { name, from, to } = req.query;
    if (!name) {
      return res.status(400).json({ success: false, message: 'Missing event name' });
    }
    const fromDate = from ? new Date(from) : new Date(Date.now() - 30 * 86400000);
    const toDate = to ? new Date(to) : new Date();
    const count = await getEventStats(name, fromDate, toDate);
    return res.status(200).json({
      success: true,
      message: 'Event stats fetched',
      data: { name, from: fromDate.toISOString(), to: toDate.toISOString(), count },
    });
  } catch (_e) {
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

router.get('/funnel', async (req, res) => {
  try {
    const { events, userId } = req.query;
    if (!events || !userId) {
      return res.status(400).json({ success: false, message: 'Missing events or userId' });
    }
    const list = events
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const stats = await getFunnelStats(list, userId);
    return res.status(200).json({
      success: true,
      message: 'Funnel stats fetched',
      data: stats,
    });
  } catch (_e) {
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

router.get('/dau', async (req, res) => {
  try {
    const days = req.query.days ? parseInt(req.query.days) : 30;
    const data = await getDailyActiveUsers(isNaN(days) ? 30 : days);
    return res.status(200).json({
      success: true,
      message: 'DAU fetched',
      data,
    });
  } catch (_e) {
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

router.get('/ab/:experimentName', async (req, res) => {
  try {
    const { experimentName } = req.params;
    if (!experimentName) {
      return res.status(400).json({ success: false, message: 'Missing experimentName' });
    }
    const stats = await getExperimentStats(experimentName);
    return res.status(200).json({
      success: true,
      message: 'AB experiment stats fetched',
      data: stats,
    });
  } catch (_e) {
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

export default router;
