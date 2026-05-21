import { jest } from '@jest/globals';

describe('engagementScore.getHybridScore', () => {
  beforeEach(() => {
    jest.resetModules();
    process.env.PYTHON_SERVICE_URL = 'http://127.0.0.1:5999';
  });

  test('falls back to JS when Python is unavailable', async () => {
    global.fetch = jest.fn(async () => {
      throw new Error('down');
    });

    const { getHybridScore } = await import('../services/engagementScore.js');
    const out = await getHybridScore(
      { _id: 'p1', engagementScore: 50, title: '', content: '', topic: '' },
      'u1',
    );
    expect(out.mix).toBe('js');
    expect(out.pyScore).toBeNull();
    expect(out.score).toBeGreaterThan(0);
  });

  test('combines JS (60%) + Python (40%) when Python score is available', async () => {
    global.fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ success: true, data: [{ id: 'p1', score: 0.8 }] }),
    }));

    const { getHybridScore } = await import('../services/engagementScore.js');
    const out = await getHybridScore(
      { _id: 'p1', engagementScore: 50, title: '', content: '', topic: '' },
      'u1',
    );
    expect(out.mix).toBe('hybrid');
    expect(out.pyScore).toBeCloseTo(0.8, 5);
    expect(out.score).toBeGreaterThan(out.jsScore);
  });
});
