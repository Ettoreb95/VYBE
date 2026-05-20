import { describe, it, expect, jest, beforeEach } from '@jest/globals';

const ihFindMock = jest.fn();
const ihAggregateMock = jest.fn();
const updateShadowScoreMock = jest.fn();
const redisExistsMock = jest.fn();
const redisSetExMock = jest.fn();
const warnMock = jest.fn();

jest.unstable_mockModule('../models/interactionHistory.model.js', () => ({
  default: {
    find: ihFindMock,
    aggregate: ihAggregateMock,
  },
}));

jest.unstable_mockModule('../config/redis.js', () => ({
  default: {
    exists: redisExistsMock,
    setEx: redisSetExMock,
  },
}));

jest.unstable_mockModule('../utils/logger.js', () => ({
  default: {
    info: jest.fn(),
    warn: warnMock,
    error: jest.fn(),
    debug: jest.fn(),
  },
}));

jest.unstable_mockModule('../services/shadowScore.service.js', () => ({
  updateShadowScore: updateShadowScoreMock,
}));

const svc = await import('../services/cartelGraphDetector.service.js');

describe('cartelGraphDetector.service', () => {
  beforeEach(() => {
    ihFindMock.mockReset();
    ihAggregateMock.mockReset();
    updateShadowScoreMock.mockReset();
    redisExistsMock.mockReset();
    redisSetExMock.mockReset();
    warnMock.mockReset();
  });

  it('buildReciprocityMatrix: calcola ab/ba e reciprocityRatio', async () => {
    ihFindMock.mockReturnValue({
      select: () => ({
        lean: async () => [
          {
            userId: 'A',
            targetUserId: 'B',
            events: [new Date(), new Date(), new Date(), new Date(), new Date(), new Date()],
            weeklyCount: 6,
            lastAt: new Date(),
          },
          {
            userId: 'B',
            targetUserId: 'A',
            events: [new Date(), new Date(), new Date(), new Date(), new Date()],
            weeklyCount: 5,
            lastAt: new Date(),
          },
        ],
      }),
    });

    const matrix = await svc.buildReciprocityMatrix(['A', 'B'], 7);
    const key = Object.keys(matrix)[0];
    expect(key).toBe('A:B');
    expect(matrix[key].ab).toBeGreaterThanOrEqual(6);
    expect(matrix[key].ba).toBeGreaterThanOrEqual(5);
    expect(matrix[key].reciprocityRatio).toBeCloseTo(5 / 6, 3);
  });

  it('detectCartelClusters: trova cluster con union-find su coppie sospette', async () => {
    ihFindMock.mockReturnValue({
      select: () => ({
        lean: async () => [
          {
            userId: 'A',
            targetUserId: 'B',
            events: Array.from({ length: 6 }, () => new Date()),
            lastAt: new Date(),
          },
          {
            userId: 'B',
            targetUserId: 'A',
            events: Array.from({ length: 6 }, () => new Date()),
            lastAt: new Date(),
          },
          {
            userId: 'B',
            targetUserId: 'C',
            events: Array.from({ length: 5 }, () => new Date()),
            lastAt: new Date(),
          },
          {
            userId: 'C',
            targetUserId: 'B',
            events: Array.from({ length: 5 }, () => new Date()),
            lastAt: new Date(),
          },
        ],
      }),
    });

    const clusters = await svc.detectCartelClusters(0.7, 3, ['A', 'B', 'C'], 7);
    expect(Array.isArray(clusters)).toBe(true);
    expect(clusters.length).toBe(1);
    expect(clusters[0].userIds.sort()).toEqual(['A', 'B', 'C']);
    expect(clusters[0].avgReciprocity).toBeGreaterThanOrEqual(0.7);
  });

  it('applyCartelClusterPenalty: salva su Redis e penalizza utenti (dedupe via exists)', async () => {
    redisExistsMock.mockResolvedValue(0);
    redisSetExMock.mockResolvedValue('OK');
    updateShadowScoreMock.mockResolvedValue(50);

    const clusterId = await svc.applyCartelClusterPenalty({
      userIds: ['u1', 'u2', 'u3'],
      avgReciprocity: 0.9,
      riskLevel: 'high',
    });

    expect(clusterId).toBeTruthy();
    expect(redisSetExMock).toHaveBeenCalledTimes(1);
    expect(redisSetExMock.mock.calls[0][1]).toBe(172800);
    expect(warnMock).toHaveBeenCalledTimes(1);
    expect(updateShadowScoreMock).toHaveBeenCalledWith('u1', 'cartelParticipant');
    expect(updateShadowScoreMock).toHaveBeenCalledWith('u2', 'cartelParticipant');
    expect(updateShadowScoreMock).toHaveBeenCalledWith('u3', 'cartelParticipant');
  });

  it('applyCartelClusterPenalty: se cluster già visto in Redis, non riprocessa', async () => {
    redisExistsMock.mockResolvedValue(1);

    await svc.applyCartelClusterPenalty({
      userIds: ['u1', 'u2', 'u3'],
      avgReciprocity: 0.9,
      riskLevel: 'high',
    });

    expect(redisSetExMock).not.toHaveBeenCalled();
    expect(updateShadowScoreMock).not.toHaveBeenCalled();
  });
});
