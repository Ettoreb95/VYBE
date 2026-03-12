import { getVariant } from '../utils/abTesting.js';
import { track } from '../utils/analytics.js';

export function withExperiment(experimentName) {
  return async (req, res, next) => {
    try {
      const userId = req.userId;
      if (!userId) return next();
      const variant = await getVariant(experimentName, userId);
      req.variant = variant;
      res.setHeader('X-AB-Variant', variant);
      await track(
        `ab_${experimentName}_${variant}`,
        userId,
        {
          experimentName,
          variant,
        },
        req,
      );
      return next();
    } catch (_e) {
      return next();
    }
  };
}
