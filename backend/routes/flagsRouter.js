import express from 'express';
import { isEnabled } from '../config/featureFlags.js';

const router = express.Router();

router.get('/:flagName', async (req, res) => {
  const { flagName } = req.params;
  try {
    const context = {};
    const enabled = await isEnabled(flagName, context);
    res.json({ enabled: Boolean(enabled) });
  } catch {
    res.json({ enabled: false });
  }
});

export default router;
