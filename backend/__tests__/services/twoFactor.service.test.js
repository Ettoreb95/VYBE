import { describe, it, expect, beforeAll } from '@jest/globals';
import { authenticator, totp } from 'otplib';

describe('2FA con otplib', () => {
  let secret;

  beforeAll(() => {
    secret = authenticator.generateSecret();
  });

  it('genera un secret base32 valido', () => {
    expect(typeof secret).toBe('string');
    expect(secret.length).toBeGreaterThan(10);
  });

  it('genera un TOTP valido e lo verifica', () => {
    const token = totp.generate(secret);
    expect(typeof token).toBe('string');
    expect(token.length).toBeGreaterThan(5);
    expect(totp.check(token, secret)).toBe(true);
  });

  it('genera un otpauth URI', () => {
    const uri = authenticator.keyuri('user@example.com', 'VYBE', secret);
    expect(typeof uri).toBe('string');
    expect(uri.startsWith('otpauth://totp/')).toBe(true);
  });
});
