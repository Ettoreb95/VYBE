import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import mongoose from 'mongoose';
import crypto from 'crypto';

let generateTokenPair, refreshTokens, revokeAllUserTokens;
let RefreshToken;

beforeAll(async () => {
  process.env.JWT_SECRET = 'test-secret-sprint31';
  process.env.JWT_ACCESS_SECRET = 'test-access-secret-32chars!!';
  const mod = await import('../../services/auth/session.service.js');
  generateTokenPair = mod.generateTokenPair;
  refreshTokens = mod.refreshTokens;
  revokeAllUserTokens = mod.revokeAllUserTokens;
  const rtMod = await import('../../models/RefreshToken.js');
  RefreshToken = rtMod.default;
});

afterAll(async () => {
  // connection handled by global setup
});

beforeEach(async () => {
  await RefreshToken.deleteMany({});
});

describe('Refresh Token Rotation', () => {
  const userId = new mongoose.Types.ObjectId();

  it('generateTokenPair: crea access + refresh token', async () => {
    const { accessToken, refreshToken, family } = await generateTokenPair(userId);
    expect(accessToken).toBeDefined();
    expect(refreshToken).toBeDefined();
    expect(family).toBeDefined();
    const stored = await RefreshToken.findOne({ userId });
    expect(stored).not.toBeNull();
    expect(stored.revokedAt).toBeNull();
  });

  it('refreshTokens: ruota il token e invalida il precedente', async () => {
    const { refreshToken: raw } = await generateTokenPair(userId);
    const { accessToken: newAccess, refreshToken: newRefresh } = await refreshTokens(raw);
    expect(newAccess).toBeDefined();
    expect(newRefresh).toBeDefined();
    expect(newRefresh).not.toBe(raw);
    const oldHashed = crypto.createHash('sha256').update(raw).digest('hex');
    const oldStored = await RefreshToken.findOne({ token: oldHashed });
    expect(oldStored.revokedAt).not.toBeNull();
  });

  it('refreshTokens: token riusato → invalida tutta la famiglia (theft detection)', async () => {
    const { refreshToken: raw, family } = await generateTokenPair(userId);
    await refreshTokens(raw); // prima rotazione — valida
    await expect(refreshTokens(raw)).rejects.toThrow('TOKEN_REUSE_DETECTED');
    const allFamily = await RefreshToken.find({ family });
    expect(allFamily.every((t) => t.revokedAt !== null)).toBe(true);
  });

  it('revokeAllUserTokens: revoca tutti i token attivi', async () => {
    await generateTokenPair(userId);
    await generateTokenPair(userId);
    await revokeAllUserTokens(userId);
    const active = await RefreshToken.find({ userId, revokedAt: null });
    expect(active.length).toBe(0);
  });

  it('refreshTokens: token scaduto → errore REFRESH_TOKEN_EXPIRED', async () => {
    const { refreshToken: raw } = await generateTokenPair(userId);
    const hashed = crypto.createHash('sha256').update(raw).digest('hex');
    await RefreshToken.updateOne({ token: hashed }, { expiresAt: new Date(Date.now() - 1000) });
    await expect(refreshTokens(raw)).rejects.toThrow('REFRESH_TOKEN_EXPIRED');
  });
});
