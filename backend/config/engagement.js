const toNumber = (v, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

const clamp01 = (n) => Math.min(1, Math.max(0, n));

export const getEngagementConfig = () => {
  const env = process.env;

  const wLikes    = Math.max(0, toNumber(env.ENGAGEMENT_WEIGHT_LIKES,    0.40));
  const wComments = Math.max(0, toNumber(env.ENGAGEMENT_WEIGHT_COMMENTS, 0.35));
  const wShares   = Math.max(0, toNumber(env.ENGAGEMENT_WEIGHT_SHARES,   0.25));

  const sum = wLikes + wComments + wShares;
  const weights = sum > 0
    ? { likes: wLikes / sum, comments: wComments / sum, shares: wShares / sum }
    : { likes: 0.40, comments: 0.35, shares: 0.25 };

  const decayDays   = Math.max(0, toNumber(env.ENGAGEMENT_DECAY_DAYS,   7));
  const decayFactor = clamp01(toNumber(env.ENGAGEMENT_DECAY_FACTOR,     0.5));

  return { weights, decay: { days: decayDays, factor: decayFactor } };
};
