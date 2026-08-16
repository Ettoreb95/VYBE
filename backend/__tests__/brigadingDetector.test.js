import { describe, it, expect, jest, beforeEach } from '@jest/globals';

const aggregateMock = jest.fn();
const applyBrigadingPenaltyMock = jest.fn();
const warnMock = jest.fn();

jest.unstable_mockModule('../models/report.model.js', () => ({
  default: {
    aggregate: aggregateMock,
  },
}));

jest.unstable_mockModule('../services/shadowScore.service.js', () => ({
  applyBrigadingPenalty: applyBrigadingPenaltyMock,
}));

jest.unstable_mockModule('../utils/logger.js', () => ({
  default: {
    info: jest.fn(),
    warn: warnMock,
    error: jest.fn(),
    debug: jest.fn(),
  },
}));

const service = await import('../services/brigadingDetector.service.js');

describe('brigadingDetector.service', () => {
  beforeEach(() => {
    aggregateMock.mockReset();
    applyBrigadingPenaltyMock.mockReset();
    warnMock.mockReset();
  });

  it('detectBrigadingClusters: usa aggregation su Report e normalizza output', async () => {
    aggregateMock.mockResolvedValue([
      {
        _id: 'targetA',
        reporterIds: ['r1', 'r2', 'r3', 'r4', 'r5'],
        count: 5,
      },
    ]);

    const res = await service.detectBrigadingClusters(30, 5);

    expect(aggregateMock).toHaveBeenCalledTimes(1);
    const pipeline = aggregateMock.mock.calls[0][0];
    expect(pipeline[0]).toEqual(
      expect.objectContaining({
        $match: expect.objectContaining({ targetType: 'user' }),
      }),
    );
    expect(pipeline[pipeline.length - 1]).toEqual(
      expect.objectContaining({
        $match: { count: { $gte: 5 } },
      }),
    );

    expect(res).toEqual([
      {
        targetUserId: 'targetA',
        reporterIds: ['r1', 'r2', 'r3', 'r4', 'r5'],
        count: 5,
      },
    ]);
  });

  it('flagBrigadingParticipants: dedupe + applica penalità a tutti i reporter', async () => {
    applyBrigadingPenaltyMock.mockResolvedValue(undefined);

    await service.flagBrigadingParticipants(['u1', 'u2', 'u2', 'u3']);

    expect(applyBrigadingPenaltyMock).toHaveBeenCalledTimes(3);
    expect(applyBrigadingPenaltyMock).toHaveBeenCalledWith('u1');
    expect(applyBrigadingPenaltyMock).toHaveBeenCalledWith('u2');
    expect(applyBrigadingPenaltyMock).toHaveBeenCalledWith('u3');
    expect(warnMock).not.toHaveBeenCalled();
  });

  it('flagBrigadingParticipants: logga warn se qualche update fallisce', async () => {
    applyBrigadingPenaltyMock
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce(undefined);

    await service.flagBrigadingParticipants(['u1', 'u2', 'u3']);

    expect(applyBrigadingPenaltyMock).toHaveBeenCalledTimes(3);
    expect(warnMock).toHaveBeenCalledTimes(1);
    expect(warnMock.mock.calls[0][0]).toBe(
      '[BrigadingDetector] Failed to flag brigading participants',
    );
  });
});

describe('brigadingDetector.worker', () => {
  beforeEach(() => {
    jest.resetModules();
  });

  it('runBrigadingDetectorOnce: skip se già processato in Redis', async () => {
    const detectClustersMock = jest
      .fn()
      .mockResolvedValue([
        { targetUserId: 't1', reporterIds: ['a', 'b', 'c', 'd', 'e'], count: 5 },
      ]);
    const flagParticipantsMock = jest.fn().mockResolvedValue(undefined);
    const existsMock = jest.fn().mockResolvedValue(1);
    const sAddMock = jest.fn();
    const expireMock = jest.fn();

    jest.unstable_mockModule('../services/brigadingDetector.service.js', () => ({
      detectBrigadingClusters: detectClustersMock,
      flagBrigadingParticipants: flagParticipantsMock,
    }));

    jest.unstable_mockModule('../config/redis.js', () => ({
      default: {
        exists: existsMock,
        sAdd: sAddMock,
        expire: expireMock,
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

    const worker = await import('../workers/brigadingDetector.worker.js');

    await worker.runBrigadingDetectorOnce(30, 5);

    expect(existsMock).toHaveBeenCalledWith('brigading:detected:t1');
    expect(sAddMock).not.toHaveBeenCalled();
    expect(expireMock).not.toHaveBeenCalled();
    expect(flagParticipantsMock).not.toHaveBeenCalled();
  });

  it('runBrigadingDetectorOnce: set Redis + TTL 24h + penalizza reporter', async () => {
    const detectClustersMock = jest
      .fn()
      .mockResolvedValue([
        { targetUserId: 't2', reporterIds: ['a', 'b', 'c', 'd', 'e'], count: 5 },
      ]);
    const flagParticipantsMock = jest.fn().mockResolvedValue(undefined);
    const existsMock = jest.fn().mockResolvedValue(0);
    const sAddMock = jest.fn().mockResolvedValue(1);
    const expireMock = jest.fn().mockResolvedValue(1);

    warnMock.mockReset();

    jest.unstable_mockModule('../services/brigadingDetector.service.js', () => ({
      detectBrigadingClusters: detectClustersMock,
      flagBrigadingParticipants: flagParticipantsMock,
    }));

    jest.unstable_mockModule('../config/redis.js', () => ({
      default: {
        exists: existsMock,
        sAdd: sAddMock,
        expire: expireMock,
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

    const worker = await import('../workers/brigadingDetector.worker.js');

    await worker.runBrigadingDetectorOnce(30, 5);

    expect(existsMock).toHaveBeenCalledWith('brigading:detected:t2');
    expect(sAddMock).toHaveBeenCalledWith('brigading:detected:t2', ['a', 'b', 'c', 'd', 'e']);
    expect(expireMock).toHaveBeenCalledWith('brigading:detected:t2', 86400);
    expect(flagParticipantsMock).toHaveBeenCalledWith(['a', 'b', 'c', 'd', 'e']);
    expect(warnMock).toHaveBeenCalledWith('[BrigadingDetector] Brigading detected', {
      targetUserId: 't2',
      count: 5,
      reporterIds: ['a', 'b', 'c', 'd', 'e'],
    });
  });
});
