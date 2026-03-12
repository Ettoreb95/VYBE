import { cache } from '../config/redis.js';
import { track, getEventStats } from './analytics.js';

export async function getVariant(experimentName, userId) {
  const key = `ab:${experimentName}:${userId}`;
  const cached = await cache.get(key);
  if (cached) return cached;
  const lastHex = userId.toString().slice(-1);
  const variant = parseInt(lastHex, 16) % 2 === 0 ? 'A' : 'B';
  await cache.set(key, variant, 86400 * 30);
  return variant;
}

export async function trackConversion(experimentName, userId, variant) {
  await track(`ab_${experimentName}_${variant}_conversion`, userId, {
    experimentName,
    variant,
  });
}

export async function getExperimentStats(experimentName) {
  const now = new Date();
  const from = new Date(0);
  const [exposureA, exposureB, convA, convB] = await Promise.all([
    getEventStats(`ab_${experimentName}_A`, from, now),
    getEventStats(`ab_${experimentName}_B`, from, now),
    getEventStats(`ab_${experimentName}_A_conversion`, from, now),
    getEventStats(`ab_${experimentName}_B_conversion`, from, now),
  ]);
  return {
    experiment: experimentName,
    A: {
      exposures: exposureA,
      conversions: convA,
      rate: exposureA ? ((convA / exposureA) * 100).toFixed(2) + '%' : '0%',
    },
    B: {
      exposures: exposureB,
      conversions: convB,
      rate: exposureB ? ((convB / exposureB) * 100).toFixed(2) + '%' : '0%',
    },
  };
}
