import { describe, it, expect } from 'vitest';
import { validateLocale } from './i18nValidator';

const schema = {
  common: {
    save: '',
    cancel: '',
  },
  auth: {
    login: '',
    logout: '',
  },
  nested: {
    deep: {
      key: '',
    },
  },
};

describe('i18nValidator', () => {
  it('validateLocale(it, schema) → coverage 100%', () => {
    const locale = {
      common: {
        save: 'Salva',
        cancel: 'Annulla',
      },
      auth: {
        login: 'Accedi',
        logout: 'Esci',
      },
      nested: {
        deep: {
          key: 'Valore',
        },
      },
    };

    const report = validateLocale(locale, schema);
    expect(report.missing).toHaveLength(0);
    expect(report.extra).toHaveLength(0);
    expect(report.coverage).toBe('100%');
  });

  it('validateLocale(localeIncompleto, schema) → lista chiavi mancanti corretta', () => {
    const locale = {
      common: {
        save: 'Salva',
        // cancel missing
      },
      auth: {
        // login missing
        logout: 'Esci',
      },
      nested: {
        deep: {
          // key missing
        },
      },
    };

    const report = validateLocale(locale, schema);
    expect(report.missing).toContain('common.cancel');
    expect(report.missing).toContain('auth.login');
    expect(report.missing).toContain('nested.deep.key');
    expect(report.coverage).not.toBe('100%');
  });

  it('validateLocale(localeExtra, schema) → lista chiavi extra corretta', () => {
    const locale = {
      common: {
        save: 'Salva',
        cancel: 'Annulla',
        extraKey: 'Extra', // extra
      },
      auth: {
        login: 'Accedi',
        logout: 'Esci',
      },
      nested: {
        deep: {
          key: 'Valore',
        },
      },
      rootExtra: 'Root Extra', // extra
    };

    const report = validateLocale(locale, schema);
    expect(report.extra).toContain('common.extraKey');
    expect(report.extra).toContain('rootExtra');
    expect(report.coverage).toBe('100%'); // Extra keys don't reduce coverage
  });

  it("report formato: { missing: [], extra: [], coverage: '100%' }", () => {
    const locale = {
      common: { save: '', cancel: '' },
      auth: { login: '', logout: '' },
      nested: { deep: { key: '' } },
    };
    const report = validateLocale(locale, schema);
    expect(report).toHaveProperty('missing');
    expect(report).toHaveProperty('extra');
    expect(report).toHaveProperty('coverage');
    expect(Array.isArray(report.missing)).toBe(true);
    expect(Array.isArray(report.extra)).toBe(true);
    expect(typeof report.coverage).toBe('string');
  });
});
