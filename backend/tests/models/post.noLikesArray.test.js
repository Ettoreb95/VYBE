import { describe, it, expect } from '@jest/globals';
import Post from '../../models/post.model.js';

describe('Post model — rimozione array likes', () => {
  it('NON deve avere campo likes nello schema', () => {
    expect(Post.schema.paths.likes).toBeUndefined();
  });

  it('deve avere likesCount come virtual', () => {
    expect(Post.schema.virtuals.likesCount).toBeDefined();
  });
});
