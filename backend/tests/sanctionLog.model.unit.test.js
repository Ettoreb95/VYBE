import { describe, it, expect } from '@jest/globals';
import SanctionLog from '../models/sanctionLog.model.js';
import User from '../models/user.model.js';

describe('SanctionLog Model - creazione documento', () => {
  it('P1-3: creazione corretta con temp_suspension ed expiresAt', async () => {
    const moderator = await User.create({
      username: 'moderator1',
      email: 'mod1@example.com',
      emailHash: 'hashmod1',
      password: 'Password123!',
      role: 'moderator',
    });
    const target = await User.create({
      username: 'target1',
      email: 'target1@example.com',
      emailHash: 'hashtarget1',
      password: 'Password123!',
    });
    const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const doc = await SanctionLog.create({
      user: target._id,
      issuedBy: moderator._id,
      type: 'temp_suspension',
      reason: 'Violazione delle regole',
      topic: 'medicina',
      expiresAt: expires,
      isAppealed: false,
    });
    expect(doc).toBeTruthy();
    expect(doc.type).toBe('temp_suspension');
    expect(doc.expiresAt instanceof Date).toBe(true);
    expect(doc.user.toString()).toBe(target._id.toString());
    expect(doc.issuedBy.toString()).toBe(moderator._id.toString());
    expect(doc.reason).toBe('Violazione delle regole');
  });
});
