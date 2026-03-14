/**
 * @jest-environment node
 */
import { describe, it, expect, beforeEach } from '@jest/globals';
import userService from '../services/user.service.js';
import UserRepository from '../repositories/user.repository.js';
import AppError from '../utils/AppError.js';

describe('UserService', () => {
  let userA;
  let userB;

  beforeEach(async () => {
    userA = await UserRepository.create({
      username: 'service_user_a',
      email: 'service_a@example.com',
      password: 'hash',
      name: 'Mario',
      surname: 'Rossi',
      age: 30,
      country: 'IT',
      sex: 'M',
    });
    userB = await UserRepository.create({
      username: 'service_user_b',
      email: 'service_b@example.com',
      password: 'hash',
      name: 'Luigi',
      surname: 'Verdi',
      age: 28,
      country: 'IT',
      sex: 'M',
    });
  });

  it('updateProfile valida i dati personali e rifiuta input non valido', async () => {
    await expect(
      userService.updateProfile({
        userId: userA._id,
        name: 'M', // troppo corto
        surname: 'V', // troppo corto
        age: 10, // fuori range
        country: 'ZZ', // non ISO valido
        sex: 'X', // non valido
      }),
    ).rejects.toBeInstanceOf(AppError);
  });

  it('followUser impedisce il self-follow', async () => {
    const res = await userService.followUser({
      targetUserId: String(userA._id),
      currentUserId: String(userA._id),
    });
    expect(res.statusCode).toBe(400);
    expect(res.payload?.success).toBe(false);
  });

  it('followUser e getUserProfile riflettono isFollowing', async () => {
    const res = await userService.followUser({
      targetUserId: String(userB._id),
      currentUserId: String(userA._id),
    });
    expect(res.statusCode).toBe(200);
    const profile = await userService.getUserProfile({
      username: 'service_user_b',
      currentUserId: String(userA._id),
    });
    expect(profile.statusCode).toBe(200);
    expect(profile.payload?.isFollowing).toBe(true);
  });

  it('getFollowers / getFollowing restituiscono liste coerenti', async () => {
    await userService.followUser({
      targetUserId: String(userB._id),
      currentUserId: String(userA._id),
    });
    const followers = await userService.getFollowers({ id: String(userB._id) });
    expect(followers.statusCode).toBe(200);
    expect(Array.isArray(followers.users)).toBe(true);
    const following = await userService.getFollowing({ id: String(userA._id) });
    expect(following.statusCode).toBe(200);
    expect(Array.isArray(following.users)).toBe(true);
  });
});
