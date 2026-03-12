import { describe, it, expect } from '@jest/globals';
import { getVariant, getExperimentStats } from '../utils/abTesting.js';

describe('A/B Testing Utils', () => {
  it('restituisce sempre lo stesso variant per lo stesso userId (idempotenza)', async () => {
    const experiment = 'exp_test';
    const userId = '507f1f77bcf86cd799439011';
    const v1 = await getVariant(experiment, userId);
    const v2 = await getVariant(experiment, userId);
    expect(v1).toBe(v2);
    expect(['A', 'B']).toContain(v1);
  });

  it('distribuzione approssimativamente 50/50 su 100 userId diversi', async () => {
    const experiment = 'exp_balance';
    let countA = 0;
    let countB = 0;
    for (let i = 0; i < 100; i++) {
      const hex = (i % 16).toString(16);
      const userId = `00000000000000000000000${hex}`;
      const v = await getVariant(experiment, userId);
      if (v === 'A') countA += 1;
      else if (v === 'B') countB += 1;
    }
    expect(countA + countB).toBe(100);
    expect(countA).toBeGreaterThanOrEqual(40);
    expect(countA).toBeLessThanOrEqual(60);
    expect(countB).toBeGreaterThanOrEqual(40);
    expect(countB).toBeLessThanOrEqual(60);
  });

  it('getExperimentStats restituisce la struttura corretta', async () => {
    const stats = await getExperimentStats('some_experiment');
    expect(stats).toHaveProperty('experiment', 'some_experiment');
    expect(stats).toHaveProperty('A');
    expect(stats).toHaveProperty('B');

    expect(stats.A).toHaveProperty('exposures');
    expect(stats.A).toHaveProperty('conversions');
    expect(stats.A).toHaveProperty('rate');
    expect(typeof stats.A.exposures).toBe('number');
    expect(typeof stats.A.conversions).toBe('number');
    expect(typeof stats.A.rate).toBe('string');

    expect(stats.B).toHaveProperty('exposures');
    expect(stats.B).toHaveProperty('conversions');
    expect(stats.B).toHaveProperty('rate');
    expect(typeof stats.B.exposures).toBe('number');
    expect(typeof stats.B.conversions).toBe('number');
    expect(typeof stats.B.rate).toBe('string');
  });
});
