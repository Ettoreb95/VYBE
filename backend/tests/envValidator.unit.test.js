/**
 * @jest-environment node
 */
import { describe, it, expect } from '@jest/globals';
import { validateEnv } from '../utils/envValidator.js';

describe('Env Validator (S19)', () => {
  it('validateEnv non lancia con variabili base in ambiente test', () => {
    const prev = { ...process.env };
    try {
      process.env.NODE_ENV = 'test';
      process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'test-access';
      process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test-refresh';
      process.env.MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/vybe_test';
      expect(validateEnv()).toBe(true);
    } finally {
      process.env = prev;
    }
  });

  it('lancia errore in produzione se manca una variabile richiesta', () => {
    const prev = { ...process.env };
    try {
      process.env.NODE_ENV = 'production';
      delete process.env.JWT_ACCESS_SECRET;
      process.env.JWT_REFRESH_SECRET = 'x';
      process.env.MONGO_URI = 'mongodb://localhost:27017/vybe_test';
      expect(() => validateEnv()).toThrow(/Missing required env vars/);
    } finally {
      process.env = prev;
    }
  });
});
