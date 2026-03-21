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

  it('lancia errore in produzione se JWT_ACCESS_SECRET e troppo corto', () => {
    const prev = { ...process.env };
    try {
      process.env.NODE_ENV = 'production';
      process.env.JWT_ACCESS_SECRET = 'short-secret'; // < 32 chars
      process.env.JWT_REFRESH_SECRET = 'this-is-a-valid-refresh-secret-32c';
      process.env.MONGO_URI = 'mongodb://localhost:27017/vybe_test';
      expect(() => validateEnv()).toThrow(/too short/);
    } finally {
      process.env = prev;
    }
  });

  it('lancia errore in produzione se JWT_REFRESH_SECRET e troppo corto', () => {
    const prev = { ...process.env };
    try {
      process.env.NODE_ENV = 'production';
      process.env.JWT_ACCESS_SECRET = 'this-is-a-valid-access-secret-32c';
      process.env.JWT_REFRESH_SECRET = 'tooshort'; // < 32 chars
      process.env.MONGO_URI = 'mongodb://localhost:27017/vybe_test';
      expect(() => validateEnv()).toThrow(/too short/);
    } finally {
      process.env = prev;
    }
  });

  it('non lancia in produzione con variabili valide e abbastanza lunghe', () => {
    const prev = { ...process.env };
    try {
      process.env.NODE_ENV = 'production';
      process.env.JWT_ACCESS_SECRET = 'this-is-a-valid-access-secret-32chars';
      process.env.JWT_REFRESH_SECRET = 'this-is-a-valid-refresh-secret-32ch';
      process.env.MONGO_URI = 'mongodb://localhost:27017/vybe_test';
      expect(validateEnv()).toBe(true);
    } finally {
      process.env = prev;
    }
  });
});
