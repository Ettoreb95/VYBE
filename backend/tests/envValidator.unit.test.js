/**
 * @jest-environment node
 */
import { describe, it, expect } from '@jest/globals';
import { validateEnv } from '../utils/envValidator.js';

const createProductionBaseline = () => ({
  NODE_ENV: 'production',
  MONGO_URI: 'mongodb://localhost:27017/vybe_test',
  JWT_ACCESS_SECRET: 'this-is-a-valid-access-secret-32chars',
  JWT_REFRESH_SECRET: 'this-is-a-valid-refresh-secret-32ch',
  JWT_SECRET: 'this-is-a-valid-legacy-secret-32chars',
  MASTER_ENCRYPTION_KEY: 'a'.repeat(64),
  LOG_IP_SALT: 'b'.repeat(32),
  CORS_ORIGIN: 'https://frontend.local',
  FRONTEND_URL: 'https://frontend.local',
  BACKEND_URL: 'https://api.local',
  EMAIL_PROVIDER: 'resend',
  EMAIL_FROM: 'noreply@vybe.local',
  RESEND_API_KEY: 're_test_key',
  REDIS_DISABLED: 'true',
});

describe('Env Validator (S19)', () => {
  it('validateEnv non lancia con variabili base in ambiente test', () => {
    const env = {
      NODE_ENV: 'test',
      JWT_ACCESS_SECRET: 'this-is-a-valid-access-secret-32chars',
      JWT_REFRESH_SECRET: 'this-is-a-valid-refresh-secret-32ch',
      JWT_SECRET: 'this-is-a-valid-legacy-secret-32chars',
      LOG_IP_SALT: 'b'.repeat(32),
      MONGO_URI: 'mongodb://localhost:27017/vybe_test',
    };

    expect(validateEnv(env, { loadFromFiles: false })).toBe(true);
  });

  it('lancia errore in produzione se manca una variabile richiesta', () => {
    const env = createProductionBaseline();
    delete env.JWT_ACCESS_SECRET;
    delete env.JWT_SECRET;

    expect(() => validateEnv(env, { loadFromFiles: false })).toThrow(
      /Environment validation failed/,
    );
  });

  it('lancia errore in produzione se JWT_ACCESS_SECRET e troppo corto', () => {
    const env = createProductionBaseline();
    env.JWT_ACCESS_SECRET = 'short-secret'; // < 32 chars

    expect(() => validateEnv(env, { loadFromFiles: false })).toThrow(/Too short/);
  });

  it('lancia errore in produzione se JWT_REFRESH_SECRET e troppo corto', () => {
    const env = createProductionBaseline();
    env.JWT_REFRESH_SECRET = 'tooshort'; // < 32 chars

    expect(() => validateEnv(env, { loadFromFiles: false })).toThrow(/Too short/);
  });

  it('lancia errore se Redis e abilitato ma manca REDIS_HOST', () => {
    const env = createProductionBaseline();
    env.REDIS_DISABLED = 'false';
    env.REDIS_PORT = '6379';
    env.REDIS_PASSWORD = 'redis-password';

    expect(() => validateEnv(env, { loadFromFiles: false })).toThrow(/REDIS_HOST/);
  });

  it('non lancia in produzione con variabili valide e abbastanza lunghe', () => {
    const env = createProductionBaseline();
    expect(validateEnv(env, { loadFromFiles: false })).toBe(true);
  });

  it('accetta JWT_SECRET come fallback legacy se JWT_ACCESS_SECRET manca', () => {
    const env = createProductionBaseline();
    delete env.JWT_ACCESS_SECRET;
    env.JWT_SECRET = 'this-is-a-valid-legacy-secret-32chars';

    expect(validateEnv(env, { loadFromFiles: false })).toBe(true);
  });

  it('accetta configurazione smtp via variabili BREVO_SMTP_*', () => {
    const env = createProductionBaseline();
    env.EMAIL_PROVIDER = 'smtp';
    delete env.RESEND_API_KEY;
    env.EMAIL_FROM = 'Edithia Bot <edithia.bot@gmail.com>';
    env.BREVO_SMTP_HOST = 'smtp-relay.brevo.com';
    env.BREVO_SMTP_PORT = '587';
    env.BREVO_SMTP_USER = 'apikey';
    env.BREVO_SMTP_KEY = 'brevo-secret';

    expect(validateEnv(env, { loadFromFiles: false })).toBe(true);
  });

  it('accetta configurazione brevo via API HTTP', () => {
    const env = createProductionBaseline();
    env.EMAIL_PROVIDER = 'brevo';
    delete env.RESEND_API_KEY;
    env.EMAIL_FROM = 'E.D.I.T.H. <edithia.bot@gmail.com>';
    env.BREVO_API_KEY = 'xkeysib-test-key';

    expect(validateEnv(env, { loadFromFiles: false })).toBe(true);
  });
});
