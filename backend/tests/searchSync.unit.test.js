/**
 * @jest-environment node
 */
import { describe, it, expect, jest } from '@jest/globals';

const addDocuments = jest.fn().mockResolvedValue();
const deleteDocument = jest.fn().mockResolvedValue();
const index = jest.fn().mockReturnValue({ addDocuments, deleteDocument });

jest.mock('../config/meilisearch.js', () => ({
  __esModule: true,
  default: { index },
}));

import { indexUser, indexPost, removeFromIndex } from '../utils/searchSync.js';

describe('searchSync utils (Meilisearch mocked)', () => {
  it('indexUser resolves without throwing', async () => {
    await expect(
      indexUser({ _id: '1', username: 'alice', name: 'Alice' }),
    ).resolves.toBeUndefined();
    expect(index).toHaveBeenCalledWith('users');
    expect(addDocuments).toHaveBeenCalled();
  });

  it('indexPost resolves without throwing', async () => {
    await expect(
      indexPost({ _id: '2', content: 'hello', author: { username: 'alice' }, createdAt: new Date().toISOString() }),
    ).resolves.toBeUndefined();
    expect(index).toHaveBeenCalledWith('posts');
    expect(addDocuments).toHaveBeenCalled();
  });

  it('removeFromIndex resolves without throwing', async () => {
    await expect(removeFromIndex('posts', '2')).resolves.toBeUndefined();
    expect(index).toHaveBeenCalledWith('posts');
    expect(deleteDocument).toHaveBeenCalledWith('2');
  });
});
