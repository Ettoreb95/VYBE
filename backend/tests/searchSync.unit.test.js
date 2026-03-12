/**
 * @jest-environment node
 */
import { describe, it, expect, jest } from '@jest/globals';

const mockIndex = {
  addDocuments: jest.fn().mockResolvedValue({}),
  deleteDocument: jest.fn().mockResolvedValue({}),
};
jest.unstable_mockModule('../config/meilisearch.js', () => ({
  __esModule: true,
  default: {
    index: jest.fn().mockReturnValue(mockIndex),
  },
}));

const meiliClient = (await import('../config/meilisearch.js')).default;
const { indexUser, indexPost, removeFromIndex } = await import('../utils/searchSync.js');

describe('searchSync utils (Meilisearch mocked)', () => {
  it('indexUser resolves without throwing', async () => {
    await expect(
      indexUser({ _id: '1', username: 'alice', name: 'Alice' }),
    ).resolves.toBeUndefined();
    expect(meiliClient.index).toHaveBeenCalledWith('users');
    expect(meiliClient.index().addDocuments).toHaveBeenCalled();
  });

  it('indexPost resolves without throwing', async () => {
    await expect(
      indexPost({
        _id: '2',
        content: 'hello',
        author: { username: 'alice' },
        createdAt: new Date().toISOString(),
      }),
    ).resolves.toBeUndefined();
    expect(meiliClient.index).toHaveBeenCalledWith('posts');
    expect(meiliClient.index().addDocuments).toHaveBeenCalled();
  });

  it('removeFromIndex resolves without throwing', async () => {
    await expect(removeFromIndex('posts', '2')).resolves.toBeUndefined();
    expect(meiliClient.index).toHaveBeenCalledWith('posts');
    expect(meiliClient.index().deleteDocument).toHaveBeenCalledWith('2');
  });
});
