/**
 * @jest-environment node
 */
import { describe, it, expect } from '@jest/globals';
import { fetchUrlMetadata } from '../utils/urlMetadata.js';

describe('urlMetadata utils', () => {
  it('rejects on invalid URL', async () => {
    await expect(fetchUrlMetadata('not a url')).rejects.toThrow('Invalid URL');
  });
});
