import { jest, describe, it, expect } from '@jest/globals';
import {
  getEmailDomain,
  isDisposableEmail,
  isReservedTestDomain,
  hasDeliverableMailbox,
  checkEmailDeliverability,
} from '../utils/emailGuard.js';

describe('emailGuard', () => {
  describe('getEmailDomain', () => {
    it('estrae il dominio normalizzato in minuscolo', () => {
      expect(getEmailDomain('User@Example.COM')).toBe('example.com');
    });

    it('ritorna stringa vuota per input non validi', () => {
      expect(getEmailDomain('not-an-email')).toBe('');
      expect(getEmailDomain(null)).toBe('');
      expect(getEmailDomain(undefined)).toBe('');
    });
  });

  describe('isDisposableEmail', () => {
    it('riconosce i domini temporanei noti', () => {
      expect(isDisposableEmail('x@mailinator.com')).toBe(true);
      expect(isDisposableEmail('x@yopmail.com')).toBe(true);
      expect(isDisposableEmail('x@10minutemail.com')).toBe(true);
      expect(isDisposableEmail('x@guerrillamail.com')).toBe(true);
    });

    it('riconosce anche i sottodomini dei domini temporanei', () => {
      expect(isDisposableEmail('x@inbox.yopmail.com')).toBe(true);
    });

    it('non segnala i domini normali', () => {
      expect(isDisposableEmail('x@gmail.com')).toBe(false);
      expect(isDisposableEmail('x@vybe.com')).toBe(false);
    });
  });

  describe('isReservedTestDomain', () => {
    it('riconosce domini e TLD riservati (RFC 2606/6761)', () => {
      expect(isReservedTestDomain('example.com')).toBe(true);
      expect(isReservedTestDomain('localhost')).toBe(true);
      expect(isReservedTestDomain('vybe.local')).toBe(true);
      expect(isReservedTestDomain('foo.test')).toBe(true);
    });

    it('non segnala i domini reali', () => {
      expect(isReservedTestDomain('gmail.com')).toBe(false);
      expect(isReservedTestDomain('')).toBe(false);
    });
  });

  describe('hasDeliverableMailbox', () => {
    const makeResolver = ({ mx = [], a = [], error = null } = {}) => ({
      resolveMx: jest.fn(async () => {
        if (error) throw error;
        return mx;
      }),
      resolve4: jest.fn(async () => {
        if (error) throw error;
        return a;
      }),
    });

    it('ritorna true quando esistono record MX', async () => {
      const resolver = makeResolver({ mx: [{ exchange: 'mx1.vybe-ok.org', priority: 10 }] });
      await expect(hasDeliverableMailbox('mx-ok-1.com', resolver)).resolves.toBe(true);
    });

    it('usa il fallback A quando non ci sono record MX', async () => {
      const resolver = makeResolver({ mx: [], a: ['1.2.3.4'] });
      await expect(hasDeliverableMailbox('a-fallback-1.com', resolver)).resolves.toBe(true);
      expect(resolver.resolve4).toHaveBeenCalledTimes(1);
    });

    it('ritorna false quando non esistono né MX né A', async () => {
      const resolver = makeResolver({ mx: [], a: [] });
      await expect(hasDeliverableMailbox('no-dns-1.com', resolver)).resolves.toBe(false);
    });

    it('fail-closed (false) su dominio inesistente', async () => {
      const err = new Error('not found');
      err.code = 'ENOTFOUND';
      const resolver = makeResolver({ error: err });
      await expect(hasDeliverableMailbox('nxdomain-1.com', resolver)).resolves.toBe(false);
    });

    it('fail-open (true) su errore DNS transitorio', async () => {
      const err = new Error('timeout');
      err.code = 'ETIMEOUT';
      const resolver = makeResolver({ error: err });
      await expect(hasDeliverableMailbox('transient-1.com', resolver)).resolves.toBe(true);
    });

    it('usa la cache in memoria per lookups ripetuti', async () => {
      const resolver = makeResolver({ mx: [{ exchange: 'mx', priority: 1 }] });
      await hasDeliverableMailbox('cache-me-1.com', resolver);
      await hasDeliverableMailbox('cache-me-1.com', resolver);
      expect(resolver.resolveMx).toHaveBeenCalledTimes(1);
    });

    it('ritorna false per dominio vuoto', async () => {
      await expect(hasDeliverableMailbox('')).resolves.toBe(false);
    });
  });

  describe('checkEmailDeliverability', () => {
    it('email senza dominio valido -> EMAIL_INVALID', async () => {
      const res = await checkEmailDeliverability('not-an-email');
      expect(res).toMatchObject({ ok: false, code: 'EMAIL_INVALID', field: 'email' });
    });

    it('dominio temporaneo -> EMAIL_DISPOSABLE', async () => {
      const res = await checkEmailDeliverability('bot@mailinator.com');
      expect(res).toMatchObject({ ok: false, code: 'EMAIL_DISPOSABLE', field: 'email' });
    });

    it('dominio riservato ai test -> ok senza interrogare il DNS', async () => {
      await expect(checkEmailDeliverability('user@example.com')).resolves.toEqual({ ok: true });
    });
  });
});
