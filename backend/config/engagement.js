// backend/config/engagement.js

const num = (v, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

export const getEngagementConfig = () => {
  // Weights (>= 0). Se somma != 1, normalizzo per mantenere scala consistente.
  const wLikes    = Math.max(0, num(process.env.ENG_WEIGHT_LIKES, 0.40));
  const wComments = Math.max(0, num(process.env.ENG_WEIGHT_COMMENTS, 0.35));
  const wShares   = Math.max(0, num(process.env.ENG_WEIGHT_SHARES, 0.25));

  const sum = wLikes + wComments + wShares;
  const weights = sum > 0
    ? { likes: wLikes / sum, comments: wComments / sum, shares: wShares / sum }
    : { likes: 0.40, comments: 0.35, shares: 0.25 };

  // Time decay (opzionale)
  const decayDays   = Math.max(0, num(process.env.ENG_DECAY_DAYS, 7));      // soglia
  const decayFactor = clamp(num(process.env.ENG_DECAY_FACTOR, 0.5), 0, 1);  // moltiplicatore

  return { weights, decay: { days: decayDays, factor: decayFactor } };
};
