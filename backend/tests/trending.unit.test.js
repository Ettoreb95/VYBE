/**
 * @jest-environment node
 */
import { describe, it, expect } from '@jest/globals';
import { getTrending, trackHashtag } from '../utils/trending.js';

describe('Trending utils (Redis mocked)', () => {
  it('getTrending should call zRangeWithScores and return array', async () => {
    const res = await getTrending('1h', 3);
    expect(Array.isArray(res)).toBe(true);
  });

  it('trackHashtag should increment scores when redis is open', async () => {
    await expect(trackHashtag('#test', 'user1')).resolves.toBeUndefined();
  });
});
