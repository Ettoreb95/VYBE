import { describe, it, expect } from '@jest/globals';
import Contribution from '../models/contribution.model.js';
import User from '../models/user.model.js';
import Post from '../models/post.model.js';

describe('Contribution Model - validazione campi', () => {
  it('P1-2: tipo obbligatorio', async () => {
    const user = await User.create({
      username: 'contrib_user',
      email: 'contrib@example.com',
      emailHash: 'hashcontrib',
      password: 'Password123!',
    });
    const post = await Post.create({
      author: user._id,
      content: 'Post base',
      topic: 'medicina',
    });
    let err = null;
    try {
      await new Contribution({
        author: user._id,
        post: post._id,
        topic: 'medicina',
        content: 'Contenuto contributo',
      }).save();
    } catch (e) {
      err = e;
    }
    expect(err?.name).toBe('ValidationError');
    expect(String(err)).toMatch(/type/);
  });
});
