import { describe, it, expect } from '@jest/globals';
import {
  globalLimiter,
  authLimiter,
  signinLimiter,
  passwordResetLimiter,
  uploadLimiter,
} from '../../middlewares/rateLimiter.js';

describe('rateLimiter - export check', () => {
  it('globalLimiter deve essere una funzione middleware', () => {
    expect(typeof globalLimiter).toBe('function');
  });
  it('authLimiter deve essere una funzione middleware', () => {
    expect(typeof authLimiter).toBe('function');
  });
  it('signinLimiter deve essere una funzione middleware', () => {
    expect(typeof signinLimiter).toBe('function');
  });
  it('passwordResetLimiter deve essere una funzione middleware', () => {
    expect(typeof passwordResetLimiter).toBe('function');
  });
  it('uploadLimiter deve essere una funzione middleware', () => {
    expect(typeof uploadLimiter).toBe('function');
  });
  it('rateLimit.js NON deve esistere nel filesystem', async () => {
    const fs = await import('fs');
    const path = await import('path');
    const filePath = path.resolve('backend/middlewares/rateLimit.js');
    expect(fs.existsSync(filePath)).toBe(false);
  });
});
