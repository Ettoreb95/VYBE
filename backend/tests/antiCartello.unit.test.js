import { describe, it, expect, jest, beforeEach } from '@jest/globals';

// Mock dependencies before importing the module
jest.mock('../models/report.model.js', () => {
  const find = jest.fn();
  const countDocuments = jest.fn();
  return {
    __esModule: true,
    default: { find, countDocuments },
  };
});
jest.mock('../models/user.model.js', () => {
  const findById = jest.fn();
  return {
    __esModule: true,
    default: { findById },
  };
});
jest.mock('../models/like.model.js', () => {
  const find = jest.fn();
  return {
    __esModule: true,
    default: { find },
  };
});
jest.mock('../models/follow.model.js', () => {
  const countDocuments = jest.fn();
  return {
    __esModule: true,
    default: { countDocuments },
  };
});
jest.mock('../utils/logger.js', () => {
  const warn = jest.fn();
  const error = jest.fn();
  const info = jest.fn();
  return {
    __esModule: true,
    default: { warn, error, info },
  };
});

import {
  checkViralVelocity,
  antiBrigadingMiddleware,
  antiCartelloMiddleware,
} from '../middlewares/antiCartello.js';
import * as redisModule from '../config/redis.js';

describe('antiCartello - checkViralVelocity', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns monitor action when no baseline exists', async () => {
    if (typeof redisModule.default.get !== 'function') {
      // @ts-ignore
      redisModule.default.get = jest.fn();
    }
    if (typeof redisModule.default.setex !== 'function') {
      // @ts-ignore
      redisModule.default.setex = jest.fn().mockResolvedValue('OK');
    }
    jest.spyOn(redisModule.default, 'get').mockResolvedValue(null);
    const result = await checkViralVelocity('post123', 10);
    expect(result.isViral).toBe(false);
    expect(result.velocityScore).toBe(0);
    expect(result.action).toBe('monitor');
  });

  it('returns monitor action when baseline is 0', async () => {
    if (typeof redisModule.default.get !== 'function') {
      // @ts-ignore
      redisModule.default.get = jest.fn();
    }
    jest.spyOn(redisModule.default, 'get').mockResolvedValue('0');
    const result = await checkViralVelocity('post123', 100);
    expect(result.isViral).toBe(false);
    expect(result.action).toBe('monitor');
  });

  it('detects viral velocity above 500%', async () => {
    if (typeof redisModule.default.get !== 'function') {
      // @ts-ignore
      redisModule.default.get = jest.fn();
    }
    jest.spyOn(redisModule.default, 'get').mockResolvedValue('10'); // baseline 10 likes
    const result = await checkViralVelocity('post123', 70); // +600%
    expect(result.isViral).toBe(true);
    expect(result.velocityScore).toBeGreaterThan(500);
    expect(result.action).toBe('review');
  });

  it('returns monitor when velocity below 500%', async () => {
    if (typeof redisModule.default.get !== 'function') {
      // @ts-ignore
      redisModule.default.get = jest.fn();
    }
    jest.spyOn(redisModule.default, 'get').mockResolvedValue('100'); // baseline 100 likes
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
    if (typeof redisModule.default.get !== 'function') {
      // @ts-ignore
      redisModule.default.get = jest.fn();
    }
    jest.spyOn(redisModule.default, 'get').mockResolvedValue(null);

    const req = { body: { targetId: '507f1f77bcf86cd799439011', targetType: 'post' } };
    const res = {};
    const next = jest.fn();
    await antiBrigadingMiddleware(req, res, next);
    expect(next).toHaveBeenCalled();
    expect(req.brigadingCheck).toBeDefined();
    expect(req.brigadingCheck.isBrigading).toBe(false);
  });

  it('calls next() even on error (fail-open)', async () => {
    // Usa un ObjectId NON valido per generare un CastError e verificare il fail-open
    if (typeof redisModule.default.get !== 'function') {
      // @ts-ignore
      redisModule.default.get = jest.fn();
    }
    jest.spyOn(redisModule.default, 'get').mockResolvedValue(null);

    const req = { body: { targetId: 'invalid_object_id', targetType: 'post' } };
    const res = {};
    const next = jest.fn();
    await antiBrigadingMiddleware(req, res, next);
    expect(next).toHaveBeenCalled();
  });
});
