import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import store from '../../redux/store';
import { LanguageProvider } from '../../contexts/LanguageContext';
import Offline from '../Offline';

describe('Offline', () => {
  beforeEach(() => {
    globalThis.__VYBE_TEST_DISABLE_I18N_PRELOAD__ = false;
    globalThis.__VYBE_TEST_I18N__ = {
      resources: {
        it: {
          offline: {
            title: 'Sei offline',
            description:
              'Nessuna connessione a Internet. Alcune funzionalità potrebbero non essere disponibili.',
            backHome: 'Torna alla Home',
            retry: 'Riprova',
            banner: '⚡ Sei offline — alcune funzionalità non sono disponibili',
          },
        },
        en: {
          offline: {
            title: 'You are offline',
            description: 'No internet connection. Some features may be unavailable.',
            backHome: 'Back to Home',
            retry: 'Retry',
            banner: '⚡ You are offline — some features are unavailable',
          },
        },
      },
    };
    document.cookie = 'vybe_lang=it; Path=/';
    document.documentElement.lang = 'it';
    document.documentElement.dir = 'ltr';
  });

  afterEach(() => {
    delete globalThis.__VYBE_TEST_DISABLE_I18N_PRELOAD__;
    delete globalThis.__VYBE_TEST_I18N__;
    document.cookie = 'vybe_lang=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/';
  });

  it('renderizza senza crash', () => {
    render(
      <Provider store={store}>
        <MemoryRouter>
          <LanguageProvider>
            <Offline />
          </LanguageProvider>
        </MemoryRouter>
      </Provider>,
    );
    expect(screen.getByText(/Sei offline/i)).toBeDefined();
  });
});
