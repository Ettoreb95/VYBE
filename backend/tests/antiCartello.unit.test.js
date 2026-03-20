import { describe, it, expect, jest, beforeEach } from '@jest/globals';

// Mock dependencies before importing the module
jest.mock('../../models/report.model.js', () => ({
  default: {
    find: jest.fn(),
    countDocuments: jest.fn(),
  },
}));
jest.mock('../../models/user.model.js', () => ({
  default: { findById: jest.fn() },
}));
jest.mock('../../models/like.model.js', () => ({
  default: { find: jest.fn() },
}));
jest.mock('../../models/follow.model.js', () => ({
  default: { countDocuments: jest.fn() },
}));
jest.mock('../../config/redis.js', () => ({
  default: {
    get: jest.fn().mockResolvedValue(null),
    setex: jest.fn().mockResolvedValue('OK'),
  },
}));
jest.mock('../../utils/logger.js', () => ({
  default: {
    warn: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
  },
}));

import { checkViralVelocity, antiBrigadingMiddleware, antiCartelloMiddleware } from '../../middlewares/antiCartello.js';
import redis from '../../config/redis.js';

describe('antiCartello - checkViralVelocity', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns monitor action when no baseline exists', async () => {
    redis.get.mockResolvedValue(null);
    const result = await checkViralVelocity('post123', 10);
    expect(result.isViral).toBe(false);
    expect(result.velocityScore).toBe(0);
    expect(result.action).toBe('monitor');
    expect(redis.setex).toHaveBeenCalled();
  });

  it('returns monitor action when baseline is 0', async () => {
    redis.get.mockResolvedValue('0');
    const result = await checkViralVelocity('post123', 100);
    expect(result.isViral).toBe(false);
    expect(result.action).toBe('monitor');
  });

  it('detects viral velocity above 500%', async () => {
    redis.get.mockResolvedValue('10'); // baseline 10 likes
    const result = await checkViralVelocity('post123', 70); // +600%
    expect(result.isViral).toBe(true);
    expect(result.velocityScore).toBeGreaterThan(500);
    expect(result.action).toBe('review');
  });

  it('returns monitor when velocity below 500%', async () => {
    redis.get.mockResolvedValue('100'); // baseline 100 likes
    const result = await checkViralVelocity('post456', 150); // +50%
    expect(result.isViral).toBe(false);
    expect(result.velocityScore).toBe(50);
    expect(result.action).toBe('monitor');
  });
});

describe('antiCartello - antiBrigadingMiddleware (alias antiCartelloMiddleware)', () => {
  it('antiBrigadingMiddleware and antiCartelloMiddleware are the same function', () => {
    expect(antiBrigadingMiddleware).toBe(antiCartelloMiddleware);
  });

  it('calls next() when no targetId in body', async () => {
    const req = { body: {} };
    const res = {};
    const next = jest.fn();
    await antiBrigadingMiddleware(req, res, next);
    expect(next).toHaveBeenCalled();
  });

  it('calls next() and attaches brigadingCheck on success', async () => {
    // Mock Report.find to return fewer than threshold reports
    const { default: Report } = await import('../../models/report.model.js');
    Report.find.mockResolvedValue([]);
    redis.get.mockResolvedValue(null);

    const req = { body: { targetId: 'target123', targetType: 'post' } };
    const res = {};
    const next = jest.fn();
    await antiBrigadingMiddleware(req, res, next);
    expect(next).toHaveBeenCalled();
    expect(req.brigadingCheck).toBeDefined();
    expect(req.brigadingCheck.isBrigading).toBe(false);
  });

  it('calls next() even on error (fail-open)', async () => {
    const { default: Report } = await import('../../models/report.model.js');
    Report.find.mockRejectedValue(new Error('DB error'));
    redis.get.mockResolvedValue(null);

    const req = { body: { targetId: 'target999', targetType: 'post' } };
    const res = {};
    const next = jest.fn();
    await antiBrigadingMiddleware(req, res, next);
    expect(next).toHaveBeenCalled();
  });
});
