import { describe, it, expect } from '@jest/globals';
import User from '../../models/user.model.js';

describe('User model — rimozione array follow', () => {
  it('NON deve avere campo followers nello schema', () => {
    expect(User.schema.paths.followers).toBeUndefined();
  });

  it('NON deve avere campo following nello schema', () => {
    expect(User.schema.paths.following).toBeUndefined();
  });

  it('deve avere followersCount come virtual', () => {
    const virtuals = User.schema.virtuals;
    expect(virtuals.followersCount).toBeDefined();
  });

  it('deve avere followingCount come virtual', () => {
    const virtuals = User.schema.virtuals;
    expect(virtuals.followingCount).toBeDefined();
  });

  it('deve mantenere blockedUsers nello schema', () => {
    expect(User.schema.paths.blockedUsers).toBeDefined();
  });
});
