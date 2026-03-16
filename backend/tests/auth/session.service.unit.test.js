import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import UserRepository from '../../repositories/user.repository.js';
import RefreshTokenRepository from '../../repositories/refreshToken.repository.js';
import { signin, refresh } from '../../services/auth/session.service.js';

const mockUserId = '507f1f77bcf86cd799439011';

describe('signin — edge cases', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('restituisce ACCOUNT_BANNED se isBanned è true', async () => {
    jest.spyOn(UserRepository, 'findOneWithSelect').mockResolvedValue({
      _id: mockUserId,
      email: 'test@test.com',
      password: 'hashed',
      isBanned: true,
      isActive: true,
      twoFactorEnabled: false,
    });

    const res = await signin({ email: 'test@test.com', password: 'Passw0rdA' });
    expect(res.statusCode).toBe(403);
    expect(res.body?.code).toBe('ACCOUNT_BANNED');
  });

  it('restituisce 429 con retryAfter se loginLockedUntil nel futuro', async () => {
    const futureDate = new Date(Date.now() + 5 * 60 * 1000);
    jest.spyOn(UserRepository, 'findOneWithSelect').mockResolvedValue({
      _id: mockUserId,
      email: 'test@test.com',
      password: 'hashed',
      isBanned: false,
      isActive: true,
      loginLockedUntil: futureDate,
      loginAttempts: 5,
    });

    const errorLike = await signin({ email: 'test@test.com', password: 'Passw0rdA' }).catch(
      (e) => e,
    );
    const out = errorLike?.statusCode ? errorLike : undefined;
    const res = out || (await signin({ email: 'test@test.com', password: 'Passw0rdA' }));

    expect(res.statusCode).toBe(429);
    expect(res.retryAfter).toBeGreaterThan(0);
  });

  it('gestisce password null senza crash', async () => {
    await expect(signin({ email: 'test@test.com', password: null })).rejects.toThrow();
  });

  it('gestisce email non trovata con messaggio generico (no user enumeration)', async () => {
    jest.spyOn(UserRepository, 'findOneWithSelect').mockResolvedValue(null);

    const error = await signin({ email: 'nonexistent@test.com', password: 'Passw0rdA' }).catch(
      (e) => e,
    );
    expect(String(error.message)).not.toContain('email');
    expect(String(error.message).toLowerCase()).not.toContain('not found');
  });
});

describe('refresh — edge cases', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('revoca tutta la famiglia su token reuse', async () => {
    const familyId = 'family-abc-123';
    jest.spyOn(RefreshTokenRepository, 'findOne').mockResolvedValue({
      token: 'old-token',
      revoked: true, // reuse
      revokedAt: new Date(),
      family: familyId,
      userId: mockUserId,
      expiresAt: new Date(Date.now() + 60_000),
    });
    jest.spyOn(RefreshTokenRepository, 'updateMany').mockResolvedValue({ modifiedCount: 3 });

    const res = await refresh({ oldToken: 'old-token', userAgent: 'jest' });
    expect(res.statusCode).toBe(401);
    expect(res.clearCookies).toBe(true);
    expect(RefreshTokenRepository.updateMany).toHaveBeenCalledWith(
      { family: familyId, userId: mockUserId, revoked: false },
      { $set: { revoked: true, revokedAt: expect.any(Date) } },
    );
  });
});
