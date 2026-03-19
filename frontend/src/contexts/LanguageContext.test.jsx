import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { render, screen, waitFor, act } from '@testing-library/react';
import { LanguageProvider, useLanguage } from './LanguageContext';
import { i18nCache } from '../utils/i18nCache';

// Mock locales - Inline to avoid hoisting issues
vi.mock('../locales/it.js', () => ({
  default: {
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
}));

vi.mock('../locales/en.js', () => ({
  default: {
    hello: 'Hello',
    welcome: 'Welcome {{name}}',
    items: {
      zero: 'No items',
      one: 'One item',
      other: '{{count}} items',
    },
    only_en: 'Only in English',
  },
}));

vi.mock('../locales/es.js', () => ({ default: {} }));
vi.mock('../locales/fr.js', () => ({
  default: {
    hello: 'Bonjour',
    welcome: 'Bienvenue {{name}}',
    items: {
      zero: 'Aucun élément',
      one: 'Un élément',
      other: '{{count}} éléments',
    },
    user: {
      role: {
        m: 'Administrateur',
        f: 'Administratrice',
      },
    },
  },
}));

// Helper component to test hook
const TestComponent = () => {
  const { t, setLanguage, language } = useLanguage();
  return (
    <div>
      <span data-testid="lang">{language}</span>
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
      <button onClick={() => setLanguage('xx')}>Set XX</button>
    </div>
  );
};

describe('LanguageContext', () => {
  beforeEach(() => {
    globalThis.__VYBE_TEST_DISABLE_I18N_PRELOAD__ = true;
    localStorage.clear();
    vi.clearAllMocks();
    i18nCache.clear();
  });

  afterEach(() => {
    delete globalThis.__VYBE_TEST_DISABLE_I18N_PRELOAD__;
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

  it("setLanguage('en') → aggiorna localStorage e stato", async () => {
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

    expect(localStorage.getItem('vybe_language')).toBe('en');
  });

  it("setLanguage('xx') → non cambia lingua (lingua non supportata)", async () => {
    render(
      <LanguageProvider>
        <TestComponent />
      </LanguageProvider>,
    );

    const button = screen.getByText('Set XX');
    act(() => {
      button.click();
    });

    await waitFor(() => {
      expect(screen.getByTestId('lang').textContent).toBe('it');
    });
  });

  it("mount con localStorage['vybe_language']='fr' → lingua iniziale FR", async () => {
    localStorage.setItem('vybe_language', 'fr');
    render(
      <LanguageProvider>
        <TestComponent />
      </LanguageProvider>,
    );
    await waitFor(() => {
      expect(screen.getByTestId('lang').textContent).toBe('fr');
    });
  });
});
