/**
 * @jest-environment node
 *
 * UserService — Full Coverage Test Suite
 * =======================================
 * Metodi coperti:
 *   getSettings, updateSettings, updateProfile, getUserProfile,
 *   getFollowers, getFollowing, followUser, unfollowUser,
 *   blockUser, muteUser,
 *   addFavorite, removeFavorite, getFavorites,
 *   checkUsernameAvailability, searchUsers
 *
 * Pattern: usa authService.signup() per creare utenti reali in DB
 * (stesso approccio di auth.service.test.js) — nessun mock.
 */
import { describe, it, expect } from '@jest/globals';
import authService from '../services/auth.service.js';
import userService from '../services/user.service.js';
import User from '../models/user.model.js';
import Follow from '../models/follow.model.js';
import { hashSha256Lowercase } from '../utils/crypto.js';

// ─── helper ────────────────────────────────────────────────────────────────────
const BASE = {
  password: 'Password123!',
  name: 'Test',
  surname: 'User',
  age: 25,
  country: 'IT',
  sex: 'M',
  bio: 'bio di test',
  profession: 'developer',
  userAgent: 'jest-user-service',
};

async function createUser(overrides = {}) {
  const ts = `${Date.now()}${Math.floor(Math.random() * 9999)}`;
  const email = overrides.email ?? `usr${ts}@vybe.test`;
  const username = overrides.username ?? `usr${ts}`;
  await authService.signup({ ...BASE, email, username, ...overrides });
  const user = await User.findOne({ emailHash: hashSha256Lowercase(email) });
  return { user, email, username };
}

// ─── getSettings ───────────────────────────────────────────────────────────────
describe('UserService — getSettings', () => {
  it('ritorna le impostazioni per utente valido', async () => {
    const { user } = await createUser();
    const res = await userService.getSettings({ userId: user._id });
    expect(res.statusCode).toBe(200);
    expect(res.settings).toBeDefined();
    expect(res.settings.privacy).toBeDefined();
  });

  it('lancia NOT_FOUND per userId inesistente', async () => {
    await expect(
      userService.getSettings({ userId: '507f1f77bcf86cd799439011' }),
    ).rejects.toMatchObject({ statusCode: 404, code: 'NOT_FOUND' });
  });
});

// ─── updateSettings ────────────────────────────────────────────────────────────
describe('UserService — updateSettings', () => {
  it('aggiorna privacy.profileVisibility', async () => {
    const { user } = await createUser();
    const res = await userService.updateSettings({
      userId: user._id,
      privacy: { profileVisibility: 'private' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.settings.privacy.profileVisibility).toBe('private');
  });

  it('aggiorna notificationSettings (likes: false)', async () => {
    const { user } = await createUser();
    const res = await userService.updateSettings({
      userId: user._id,
      notificationSettings: { likes: false, comments: true },
    });
    expect(res.statusCode).toBe(200);
    expect(res.settings.notificationSettings.likes).toBe(false);
    expect(res.settings.notificationSettings.comments).toBe(true);
  });

  it('aggiorna preferredLanguage', async () => {
    const { user } = await createUser();
    const res = await userService.updateSettings({
      userId: user._id,
      preferredLanguage: 'it',
    });
    expect(res.statusCode).toBe(200);
    expect(res.settings.preferredLanguage).toBe('it');
  });

  it('aggiorna uiPrefs', async () => {
    const { user } = await createUser();
    const res = await userService.updateSettings({
      userId: user._id,
      uiPrefs: { theme: 'dark' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.settings.uiPrefs.theme).toBe('dark');
  });

  it('dual-write: privacy.allowMessageFrom → privacySettings.directMessageVisibility', async () => {
    const { user } = await createUser();
    const res = await userService.updateSettings({
      userId: user._id,
      privacy: { allowMessageFrom: 'nobody' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.settings.privacySettings.directMessageVisibility).toBe('Nobody');
  });

  it('lancia NOT_FOUND per userId inesistente', async () => {
    await expect(
      userService.updateSettings({
        userId: '507f1f77bcf86cd799439011',
        privacy: { profileVisibility: 'public' },
      }),
    ).rejects.toMatchObject({ statusCode: 404, code: 'NOT_FOUND' });
  });
});

// ─── updateProfile ─────────────────────────────────────────────────────────────
describe('UserService — updateProfile', () => {
  it('aggiorna bio e profession', async () => {
    const { user } = await createUser();
    const res = await userService.updateProfile({
      userId: user._id,
      bio: 'nuova bio aggiornata',
      profession: 'designer',
    });
    expect(res.statusCode).toBe(200);
    const updated = await User.findById(user._id);
    expect(updated.bio).toBe('nuova bio aggiornata');
    expect(updated.profession).toBe('designer');
  });

  it('aggiorna username se disponibile', async () => {
    const { user } = await createUser();
    const newUsername = `newusr${Date.now()}`;
    const res = await userService.updateProfile({
      userId: user._id,
      username: newUsername,
    });
    expect(res.statusCode).toBe(200);
    const updated = await User.findById(user._id);
    expect(updated.username).toBe(newUsername);
  });

  it('rifiuta username già occupato da altro utente', async () => {
    const { user: userA } = await createUser();
    const { username: takenUsername } = await createUser();
    await expect(
      userService.updateProfile({ userId: userA._id, username: takenUsername }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it('rifiuta età < 13 con VALIDATION_ERROR', async () => {
    const { user } = await createUser();
    await expect(
      userService.updateProfile({
        userId: user._id,
        age: 10,
        name: 'Test',
        surname: 'User',
        country: 'IT',
        sex: 'M',
      }),
    ).rejects.toMatchObject({ statusCode: 400, code: 'VALIDATION_ERROR' });
  });

  it('rifiuta country non ISO valida', async () => {
    const { user } = await createUser();
    await expect(
      userService.updateProfile({
        userId: user._id,
        age: 25,
        name: 'Test',
        surname: 'User',
        country: 'ZZ',
        sex: 'M',
      }),
    ).rejects.toMatchObject({ statusCode: 400, code: 'VALIDATION_ERROR' });
  });

  it('lancia NOT_FOUND per userId inesistente', async () => {
    await expect(
      userService.updateProfile({
        userId: '507f1f77bcf86cd799439011',
        bio: 'irrelevante',
      }),
    ).rejects.toMatchObject({ statusCode: 404, code: 'NOT_FOUND' });
  });
});

// ─── getUserProfile ────────────────────────────────────────────────────────────
describe('UserService — getUserProfile', () => {
  it('ritorna profilo con stats (CACHE MISS prima chiamata)', async () => {
    const { username } = await createUser();
    const res = await userService.getUserProfile({ username });
    expect(res.statusCode).toBe(200);
    expect(res.payload.user.username).toBe(username);
    expect(res.payload.stats).toBeDefined();
    expect(typeof res.payload.stats.followersCount).toBe('number');
  });

  it('ritorna 404 per username inesistente', async () => {
    const res = await userService.getUserProfile({
      username: `nonexistent_${Date.now()}`,
    });
    expect(res.statusCode).toBe(404);
  });

  it('isFollowing=true se currentUserId segue il profilo', async () => {
    const { user: follower } = await createUser();
    const { user: target, username } = await createUser();
    await Follow.create({ follower: follower._id, following: target._id });
    const res = await userService.getUserProfile({
      username,
      currentUserId: follower._id,
    });
    expect(res.payload.isFollowing).toBe(true);
    await Follow.deleteOne({ follower: follower._id, following: target._id });
  });

  it('isFollowing=false se currentUserId NON segue', async () => {
    const { user: stranger } = await createUser();
    const { username } = await createUser();
    const res = await userService.getUserProfile({
      username,
      currentUserId: stranger._id,
    });
    expect(res.payload.isFollowing).toBe(false);
  });
});

// ─── followUser / unfollowUser ─────────────────────────────────────────────────
describe('UserService — followUser / unfollowUser', () => {
  it('followUser crea documento Follow in DB', async () => {
    const { user: A } = await createUser();
    const { user: B } = await createUser();
    const res = await userService.followUser({
      currentUserId: A._id,
      targetUserId: B._id,
    });
    expect(res.statusCode).toBe(200);
    const exists = await Follow.exists({ follower: A._id, following: B._id });
    expect(exists).toBeTruthy();
    await Follow.deleteOne({ follower: A._id, following: B._id });
  });

  it('followUser impedisce self-follow (400)', async () => {
    const { user } = await createUser();
    const res = await userService.followUser({
      currentUserId: user._id,
      targetUserId: user._id.toString(),
    });
    expect(res.statusCode).toBe(400);
    expect(res.payload.message).toMatch(/yourself/i);
  });

  it('followUser è idempotente: 400 se già seguito', async () => {
    const { user: A } = await createUser();
    const { user: B } = await createUser();
    await Follow.create({ follower: A._id, following: B._id });
    const res = await userService.followUser({
      currentUserId: A._id,
      targetUserId: B._id,
    });
    expect(res.statusCode).toBe(400);
    expect(res.payload.message).toMatch(/already following/i);
    await Follow.deleteOne({ follower: A._id, following: B._id });
  });

  it('followUser ritorna 404 se targetUser non esiste', async () => {
    const { user: A } = await createUser();
    const res = await userService.followUser({
      currentUserId: A._id,
      targetUserId: '507f1f77bcf86cd799439011',
    });
    expect(res.statusCode).toBe(404);
  });

  it('unfollowUser rimuove il documento Follow', async () => {
    const { user: A } = await createUser();
    const { user: B } = await createUser();
    await Follow.create({ follower: A._id, following: B._id });
    const res = await userService.unfollowUser({
      currentUserId: A._id,
      targetUserId: B._id,
    });
    expect(res.statusCode).toBe(200);
    const exists = await Follow.exists({ follower: A._id, following: B._id });
    expect(exists).toBeFalsy();
  });

  it('unfollowUser ritorna 400 se non stai seguendo', async () => {
    const { user: A } = await createUser();
    const { user: B } = await createUser();
    const res = await userService.unfollowUser({
      currentUserId: A._id,
      targetUserId: B._id,
    });
    expect(res.statusCode).toBe(400);
    expect(res.payload.message).toMatch(/not following/i);
  });

  it('unfollowUser ritorna 404 se targetUser non esiste', async () => {
    const { user: A } = await createUser();
    const res = await userService.unfollowUser({
      currentUserId: A._id,
      targetUserId: '507f1f77bcf86cd799439011',
    });
    expect(res.statusCode).toBe(404);
  });
});

// ─── getFollowers / getFollowing ───────────────────────────────────────────────
describe('UserService — getFollowers / getFollowing', () => {
  it('getFollowers include il follower appena creato', async () => {
    const { user: A } = await createUser();
    const { user: B } = await createUser();
    await Follow.create({ follower: A._id, following: B._id });
    const res = await userService.getFollowers({ id: B._id });
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.users)).toBe(true);
    const ids = res.users.map((u) => String(u._id));
    expect(ids).toContain(String(A._id));
    await Follow.deleteOne({ follower: A._id, following: B._id });
  });

  it('getFollowing include il followed appena creato', async () => {
    const { user: A } = await createUser();
    const { user: B } = await createUser();
    await Follow.create({ follower: A._id, following: B._id });
    const res = await userService.getFollowing({ id: A._id });
    expect(res.statusCode).toBe(200);
    const ids = res.users.map((u) => String(u._id));
    expect(ids).toContain(String(B._id));
    await Follow.deleteOne({ follower: A._id, following: B._id });
  });

  it('getFollowers rispetta il limit', async () => {
    const { user: target } = await createUser();
    // crea 3 followers
    const followers = [];
    for (let i = 0; i < 3; i++) {
      const { user } = await createUser();
      await Follow.create({ follower: user._id, following: target._id });
      followers.push(user._id);
    }
    const res = await userService.getFollowers({ id: target._id, limit: 2 });
    expect(res.users.length).toBeLessThanOrEqual(2);
    // cleanup
    for (const fId of followers) {
      await Follow.deleteOne({ follower: fId, following: target._id });
    }
  });
});

// ─── blockUser / muteUser ─────────────────────────────────────────────────────
describe('UserService — blockUser / muteUser', () => {
  it('blockUser aggiunge target alla lista blocked', async () => {
    const { user: A } = await createUser();
    const { user: B } = await createUser();
    const res = await userService.blockUser({
      userId: A._id,
      targetUserId: B._id.toString(),
    });
    expect(res.statusCode).toBe(200);
    const updated = await User.findById(A._id);
    expect(updated.blocked.map(String)).toContain(String(B._id));
  });

  it('blockUser è idempotente: messaggio "already blocked"', async () => {
    const { user: A } = await createUser();
    const { user: B } = await createUser();
    await userService.blockUser({ userId: A._id, targetUserId: B._id.toString() });
    const res = await userService.blockUser({
      userId: A._id,
      targetUserId: B._id.toString(),
    });
    expect(res.statusCode).toBe(200);
    expect(res.message).toMatch(/already blocked/i);
    // verifica nessuna duplicazione
    const updated = await User.findById(A._id);
    const count = updated.blocked.filter((id) => id.toString() === B._id.toString()).length;
    expect(count).toBe(1);
  });

  it('blockUser lancia NOT_FOUND per targetUser inesistente', async () => {
    const { user: A } = await createUser();
    await expect(
      userService.blockUser({
        userId: A._id,
        targetUserId: '507f1f77bcf86cd799439011',
      }),
    ).rejects.toMatchObject({ statusCode: 404, code: 'NOT_FOUND' });
  });

  it('muteUser aggiunge target alla lista muted', async () => {
    const { user: A } = await createUser();
    const { user: B } = await createUser();
    const res = await userService.muteUser({
      userId: A._id,
      targetUserId: B._id.toString(),
    });
    expect(res.statusCode).toBe(200);
    const updated = await User.findById(A._id);
    expect(updated.muted.map(String)).toContain(String(B._id));
  });

  it('muteUser è idempotente: messaggio "already muted"', async () => {
    const { user: A } = await createUser();
    const { user: B } = await createUser();
    await userService.muteUser({ userId: A._id, targetUserId: B._id.toString() });
    const res = await userService.muteUser({
      userId: A._id,
      targetUserId: B._id.toString(),
    });
    expect(res.statusCode).toBe(200);
    expect(res.message).toMatch(/already muted/i);
  });

  it('muteUser lancia NOT_FOUND per userId inesistente', async () => {
    await expect(
      userService.muteUser({
        userId: '507f1f77bcf86cd799439011',
        targetUserId: '507f1f77bcf86cd799439012',
      }),
    ).rejects.toMatchObject({ statusCode: 404, code: 'NOT_FOUND' });
  });
});

// ─── checkUsernameAvailability ────────────────────────────────────────────────
describe('UserService — checkUsernameAvailability', () => {
  it('available=true per username libero', async () => {
    const res = await userService.checkUsernameAvailability({
      username: `free_${Date.now()}`,
    });
    expect(res.statusCode).toBe(200);
    expect(res.available).toBe(true);
  });

  it('available=false per username già occupato', async () => {
    const { username } = await createUser();
    const res = await userService.checkUsernameAvailability({ username });
    expect(res.statusCode).toBe(200);
    expect(res.available).toBe(false);
  });

  it('lancia VALIDATION_ERROR per username vuoto', async () => {
    await expect(userService.checkUsernameAvailability({ username: '' })).rejects.toMatchObject({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
    });
  });

  it('lancia VALIDATION_ERROR per username undefined', async () => {
    await expect(
      userService.checkUsernameAvailability({ username: undefined }),
    ).rejects.toMatchObject({ statusCode: 400, code: 'VALIDATION_ERROR' });
  });
});

// ─── searchUsers ──────────────────────────────────────────────────────────────
describe('UserService — searchUsers', () => {
  it('trova utenti che matchano la query username', async () => {
    const ts = Date.now();
    const { username } = await createUser({ username: `searchable${ts}` });
    const res = await userService.searchUsers({ q: `searchable${ts}` });
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.users)).toBe(true);
    const found = res.users.find((u) => u.username === username);
    expect(found).toBeDefined();
  });

  it('trova utenti che matchano la query name', async () => {
    const ts = Date.now();
    const { user } = await createUser({ name: `Findme${ts}` });
    const res = await userService.searchUsers({ q: `Findme${ts}` });
    expect(res.statusCode).toBe(200);
    const found = res.users.find((u) => String(u._id) === String(user._id));
    expect(found).toBeDefined();
  });

  it('lancia VALIDATION_ERROR per query vuota', async () => {
    await expect(userService.searchUsers({ q: '' })).rejects.toMatchObject({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
    });
  });

  it('non ritorna utenti bannati', async () => {
    const ts = Date.now();
    const { user } = await createUser({ username: `banned${ts}` });
    await User.findByIdAndUpdate(user._id, { isBanned: true });
    const res = await userService.searchUsers({ q: `banned${ts}` });
    expect(res.statusCode).toBe(200);
    const found = res.users.find((u) => String(u._id) === String(user._id));
    expect(found).toBeUndefined();
  });
});

// ─── addFavorite / removeFavorite / getFavorites ──────────────────────────────
describe('UserService — favorites', () => {
  it('addFavorite lancia VALIDATION_ERROR se postId è null', async () => {
    const { user } = await createUser();
    await expect(userService.addFavorite({ userId: user._id, postId: null })).rejects.toMatchObject(
      { statusCode: 400, code: 'VALIDATION_ERROR' },
    );
  });

  it('addFavorite lancia NOT_FOUND se post non esiste', async () => {
    const { user } = await createUser();
    await expect(
      userService.addFavorite({
        userId: user._id,
        postId: '507f1f77bcf86cd799439011',
      }),
    ).rejects.toMatchObject({ statusCode: 404, code: 'NOT_FOUND' });
  });

  it('getFavorites ritorna array vuoto per nuovo utente', async () => {
    const { user } = await createUser();
    const res = await userService.getFavorites({ userId: user._id });
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.favorites)).toBe(true);
    expect(res.favorites.length).toBe(0);
  });

  it('getFavorites lancia NOT_FOUND per userId inesistente', async () => {
    await expect(
      userService.getFavorites({ userId: '507f1f77bcf86cd799439011' }),
    ).rejects.toMatchObject({ statusCode: 404, code: 'NOT_FOUND' });
  });

  it('removeFavorite è safe su utente senza preferiti (no throw)', async () => {
    const { user } = await createUser();
    const res = await userService.removeFavorite({
      userId: user._id,
      postId: '507f1f77bcf86cd799439011',
    });
    expect(res.statusCode).toBe(200);
  });

  it('removeFavorite lancia NOT_FOUND per userId inesistente', async () => {
    await expect(
      userService.removeFavorite({
        userId: '507f1f77bcf86cd799439011',
        postId: '507f1f77bcf86cd799439012',
      }),
    ).rejects.toMatchObject({ statusCode: 404, code: 'NOT_FOUND' });
  });
});
