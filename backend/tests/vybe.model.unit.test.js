import { describe, it, expect } from '@jest/globals';
import Vybe from '../models/vybe.model.js';
import User from '../models/user.model.js';
import Post from '../models/post.model.js';

describe('Vybe Model - vincolo unicità', () => {
  it('P0-7: unico VYBE per utente per post (duplicate key)', async () => {
    await Vybe.syncIndexes();
    const user = await User.create({
      username: 'vybe_user',
      email: 'vybe@example.com',
      emailHash: 'hashvybe',
      password: 'Password123!',
    });
    const post = await Post.create({
      author: user._id,
      content: 'Post vybe',
      topic: 'medicina',
    });
    await Vybe.create({ user: user._id, post: post._id, topic: 'medicina', type: 'utile' });
    let dupErr = null;
    try {
      await Vybe.create({ user: user._id, post: post._id, topic: 'medicina', type: 'utile' });
    } catch (e) {
      dupErr = e;
    }
    expect(dupErr).toBeTruthy();
    expect(dupErr?.code).toBe(11000);
  });
});
