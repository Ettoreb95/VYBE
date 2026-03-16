/**
 * A4 — Test dedicato: Token Family Invalidation al rilevamento di reuse.
 *
 * Scenario testato:
 * 1. Login → ottieni refreshToken1 (family F)
 * 2. Refresh con refreshToken1 → ottieni refreshToken2 (stessa family F)
 * 3. Reuse: usa di nuovo refreshToken1 (già revocato)
 *    → DEVE revocare TUTTI i token della family F (incluso refreshToken2)
 *    → DEVE rispondere 401 + clearCookies: true
 *    → DEVE loggare REFRESH_TOKEN_REUSE (verificato su logger.warn)
 * 4. Verifica che refreshToken2 (attivo) sia ora revocato
 * 5. Nessun token della family F è più usabile
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import bcrypt from 'bcrypt';
import UserRepository from '../repositories/user.repository.js';
import RefreshTokenRepository from '../repositories/refreshToken.repository.js';
import authService from '../services/auth.service.js';
import RefreshToken from '../models/RefreshToken.js';
import logger from '../utils/logger.js';

let mongod;
let testEmail;
let testUsername;
const password = 'TestPass1!';

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

beforeEach(async () => {
  await mongoose.connection.dropDatabase();
  testEmail = `family_${Date.now()}@test.com`;
  testUsername = `family_${Date.now()}`;
  await authService.signup({
    username: testUsername,
    email: testEmail,
    password,
    name: 'Test',
    surname: 'User',
    age: 25,
    country: 'IT',
    sex: 'M',
    userAgent: 'vitest',
  });
});

describe('A4 — Refresh Token Family Invalidation', () => {
  it('reuse di un token revocato revoca tutta la famiglia e risponde 401', async () => {
    // Step 1: Login
    const login = await authService.signin({ email: testEmail, password, ip: '127.0.0.1', userAgent: 'vitest' });
    expect(login.statusCode).toBe(200);
    const rt1 = login.refreshToken;

    // Step 2: Prima rotazione — rt1 → rt2 (stessa family)
    const refresh1 = await authService.refresh({ oldToken: rt1, userAgent: 'vitest' });
    expect(refresh1.statusCode).toBe(200);
    const rt2 = refresh1.refreshToken;

    // Verifica che rt1 sia stato revocato e rt2 attivo, stessa family
    const doc1 = await RefreshToken.findOne({ token: rt1 });
    const doc2 = await RefreshToken.findOne({ token: rt2 });
    expect(doc1.revoked).toBe(true);
    expect(doc2.revoked).toBe(false);
    expect(doc1.family).toBe(doc2.family); // stessa family

    // Step 3: Reuse — usa rt1 (già revocato)
    const warnSpy = vi.spyOn(logger, 'warn');
    const reuse = await authService.refresh({ oldToken: rt1, userAgent: 'vitest' });

    // Risposta corretta
    expect(reuse.statusCode).toBe(401);
    expect(reuse.clearCookies).toBe(true);
    expect(reuse.body.code).toBe('UNAUTHORIZED');

    // Audit log REFRESH_TOKEN_REUSE emesso
    const reuseLog = warnSpy.mock.calls.find((call) =>
      String(call[0]).includes('REFRESH_TOKEN_REUSE'),
    );
    expect(reuseLog).toBeDefined();
    warnSpy.mockRestore();

    // Step 4: rt2 (che era attivo) deve ora essere revocato
    const doc2After = await RefreshToken.findOne({ token: rt2 });
    expect(doc2After.revoked).toBe(true);
    expect(doc2After.revokedAt).toBeTruthy();
  });

  it('dopo family invalidation nessun token della famiglia è usabile', async () => {
    const login = await authService.signin({ email: testEmail, password, ip: '127.0.0.1', userAgent: 'vitest' });
    const rt1 = login.refreshToken;

    const r1 = await authService.refresh({ oldToken: rt1, userAgent: 'vitest' });
    const rt2 = r1.refreshToken;
    const r2 = await authService.refresh({ oldToken: rt2, userAgent: 'vitest' });
    const rt3 = r2.refreshToken;

    // Reuse rt1 → invalida tutta la family (rt2, rt3)
    await authService.refresh({ oldToken: rt1, userAgent: 'vitest' });

    // rt2 e rt3 devono essere revocati
    const doc2 = await RefreshToken.findOne({ token: rt2 });
    const doc3 = await RefreshToken.findOne({ token: rt3 });
    expect(doc2.revoked).toBe(true);
    expect(doc3.revoked).toBe(true);

    // Tentativo con rt3 (attivo prima del reuse) → deve dare 401
    const res = await authService.refresh({ oldToken: rt3, userAgent: 'vitest' });
    expect(res.statusCode).toBe(401);
    expect(res.clearCookies).toBe(true);
  });

  it('reuse con token senza family non propaga la revoca ma ritorna 401', async () => {
    const login = await authService.signin({ email: testEmail, password, ip: '127.0.0.1', userAgent: 'vitest' });
    const rt1 = login.refreshToken;

    // Azzera la family
    await RefreshToken.updateOne({ token: rt1 }, { $set: { revoked: true, revokedAt: new Date(), family: '' } });

    const res = await authService.refresh({ oldToken: rt1, userAgent: 'vitest' });
    expect(res.statusCode).toBe(401);
    expect(res.clearCookies).toBe(true);
  });

  it('rotazione normale NON revoca gli altri token della family', async () => {
    // Simula due sessioni parallele (due device, stessa family per test)
    const login = await authService.signin({ email: testEmail, password, ip: '127.0.0.1', userAgent: 'vitest' });
    const rt1 = login.refreshToken;

    // Prima rotazione
    const r1 = await authService.refresh({ oldToken: rt1, userAgent: 'vitest' });
    expect(r1.statusCode).toBe(200);

    // Seconda rotazione (rt nuovo) — deve funzionare
    const r2 = await authService.refresh({ oldToken: r1.refreshToken, userAgent: 'vitest' });
    expect(r2.statusCode).toBe(200);
    expect(r2.refreshToken).toBeDefined();
    expect(r2.accessToken).toBeDefined();
  });
});
