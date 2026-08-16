import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { render, screen, waitFor, act } from '@testing-library/react';
import { LanguageProvider, useLanguage } from './LanguageContext';

// Helper component to test hook
const TestComponent = () => {
  const { t, setLanguage, language, isRTL, loading } = useLanguage();
  return (
    <div>
      <span data-testid="lang">{language}</span>
      <span data-testid="rtl">{isRTL ? 'rtl' : 'ltr'}</span>
      <span data-testid="loading">{loading ? 'loading' : 'ready'}</span>
      <span data-testid="simple">{t('hello')}</span>
      <span data-testid="missing">{t('missing.key')}</span>
      <span data-testid="fallback">{t('only_en')}</span>
      <span data-testid="interpolation">{t('welcome', { name: 'Mario' })}</span>
      <span data-testid="plural-0">{t('items', { count: 0 })}</span>
      <span data-testid="plural-1">{t('items', { count: 1 })}</span>
      <span data-testid="plural-5">{t('items', { count: 5 })}</span>
      <span data-testid="gender-m">{t('user.role', { gender: 'm' })}</span>
      <span data-testid="gender-f">{t('user.role', { gender: 'f' })}</span>
      <button onClick={() => setLanguage('en')}>Set EN</button>
      <button onClick={() => setLanguage('ar')}>Set AR</button>
    </div>
  );
};

describe('LanguageContext', () => {
  beforeEach(() => {
    globalThis.__VYBE_TEST_DISABLE_I18N_PRELOAD__ = false;
    globalThis.__VYBE_TEST_I18N__ = {
      resources: {
        it: {
          hello: 'Ciao',
          welcome: 'Benvenuto {{name}}',
          items: {
            zero: 'Nessun oggetto',
            one: 'Un oggetto',
            other: '{{count}} oggetti',
          },
          user: {
            role: {
              m: 'Amministratore',
              f: 'Amministratrice',
            },
          },
        },
        en: {
          hello: 'Hello',
          welcome: 'Welcome {{name}}',
          items: {
            zero: 'No items',
            one: 'One item',
            other: '{{count}} items',
          },
          only_en: 'Only in English',
        },
        ar: {
          hello: 'مرحبا',
        },
      },
    };
    document.documentElement.lang = 'it';
    document.documentElement.dir = 'ltr';
    document.cookie = 'vybe_lang=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/';
    vi.clearAllMocks();
  });

  afterEach(() => {
    delete globalThis.__VYBE_TEST_DISABLE_I18N_PRELOAD__;
    delete globalThis.__VYBE_TEST_I18N__;
  });

  it('chiave.esistente → ritorna stringa corretta', async () => {
    render(
      <LanguageProvider>
        <TestComponent />
      </LanguageProvider>,
    );
    await waitFor(() => {
      expect(screen.getByTestId('simple').textContent).toBe('Ciao');
    });
  });

  it("t('chiave.mancante') → ritorna la chiave stessa", async () => {
    render(
      <LanguageProvider>
        <TestComponent />
      </LanguageProvider>,
    );
    await waitFor(() => {
      expect(screen.getByTestId('missing').textContent).toBe('missing.key');
    });
  });

  it('fallback to EN works', async () => {
    render(
      <LanguageProvider>
        <TestComponent />
      </LanguageProvider>,
    );
    await waitFor(() => {
      expect(screen.getByTestId('fallback').textContent).toBe('Only in English');
    });
  });

  it("t('key', { count: 1 }) → plurale singolare corretto", async () => {
    render(
      <LanguageProvider>
        <TestComponent />
      </LanguageProvider>,
    );
    await waitFor(() => {
      expect(screen.getByTestId('plural-1').textContent).toBe('Un oggetto');
    });
  });

  it("t('key', { count: 5 }) → plurale multiplo corretto", async () => {
    render(
      <LanguageProvider>
        <TestComponent />
      </LanguageProvider>,
    );
    await waitFor(() => {
      expect(screen.getByTestId('plural-5').textContent).toBe('5 oggetti');
    });
  });

  it("t('key', { count: 0 }) → plurale zero corretto", async () => {
    render(
      <LanguageProvider>
        <TestComponent />
      </LanguageProvider>,
    );
    await waitFor(() => {
      expect(screen.getByTestId('plural-0').textContent).toBe('Nessun oggetto');
    });
  });

  it("t('key', { gender: 'm' }) → genere maschile", async () => {
    render(
      <LanguageProvider>
        <TestComponent />
      </LanguageProvider>,
    );
    await waitFor(() => {
      expect(screen.getByTestId('gender-m').textContent).toBe('Amministratore');
    });
  });

  it("t('key', { gender: 'f' }) → genere femminile", async () => {
    render(
      <LanguageProvider>
        <TestComponent />
      </LanguageProvider>,
    );
    await waitFor(() => {
      expect(screen.getByTestId('gender-f').textContent).toBe('Amministratrice');
    });
  });

  it("setLanguage('en') → aggiorna stato e document.documentElement.lang", async () => {
    render(
      <LanguageProvider>
        <TestComponent />
      </LanguageProvider>,
    );

    const button = screen.getByText('Set EN');
    act(() => {
      button.click();
    });

    await waitFor(() => {
      expect(screen.getByTestId('lang').textContent).toBe('en');
      expect(screen.getByTestId('simple').textContent).toBe('Hello');
    });

    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
    expect(document.cookie).toContain('vybe_lang=en');
  });

  it("setLanguage('ar') → imposta dir=rtl e isRTL=true", async () => {
    render(
      <LanguageProvider>
        <TestComponent />
      </LanguageProvider>,
    );

    const button = screen.getByText('Set AR');
    act(() => {
      button.click();
    });

    await waitFor(() => {
      expect(screen.getByTestId('lang').textContent).toBe('ar');
      expect(screen.getByTestId('rtl').textContent).toBe('rtl');
    });

    expect(document.documentElement.dir).toBe('rtl');
  });

  it("mount con document.documentElement.lang='de-DE' → lingua iniziale de", async () => {
    document.documentElement.lang = 'de-DE';
    render(
      <LanguageProvider>
        <TestComponent />
      </LanguageProvider>,
    );
    await waitFor(() => {
      expect(screen.getByTestId('lang').textContent).toBe('de');
    });
  });

  it("mount con cookie vybe_lang='ar' → lingua iniziale ar", async () => {
    document.documentElement.lang = 'it';
    document.cookie = 'vybe_lang=ar; Path=/';
    render(
      <LanguageProvider>
        <TestComponent />
      </LanguageProvider>,
    );
    await waitFor(() => {
      expect(screen.getByTestId('lang').textContent).toBe('ar');
      expect(screen.getByTestId('rtl').textContent).toBe('rtl');
    });
  });
});
