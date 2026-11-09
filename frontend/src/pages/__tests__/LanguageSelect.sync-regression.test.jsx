import React from 'react';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import userReducer from '../../redux/userSlice';
import notificationsReducer from '../../redux/notificationsSlice';
import { LanguageProvider, useLanguage } from '../../contexts/LanguageContext';
import { ToastProvider } from '../../components/ToastProvider';
import App from '../../App';

const Harness = () => {
  const { setLanguage, language } = useLanguage();
  return (
    <div>
      <button type="button" onClick={() => setLanguage('en')}>
        Switch EN
      </button>
      <span data-testid="ctx-lang">{language}</span>
    </div>
  );
};

const createStore = (preloadedUser = {}) =>
  configureStore({
    reducer: {
      user: userReducer,
      notifications: notificationsReducer,
    },
    preloadedState: {
      user: {
        currentUser: {
          _id: 'u1',
          username: 'DemoUser',
          role: 'user',
          uiPrefs: { language: 'it' },
        },
        isInitialized: true,
        loading: false,
        error: null,
        ...preloadedUser,
      },
      notifications: {
        items: [],
        unreadCount: 0,
        loading: false,
        error: null,
      },
    },
  });

describe('Language select regression (App language sync must not override manual setLanguage)', () => {
  beforeEach(() => {
    globalThis.__VYBE_TEST_DISABLE_I18N_PRELOAD__ = false;
    globalThis.__VYBE_TEST_I18N__ = {
      resources: {
        it: { common: { metaTitle: 'VYBE' } },
        en: { common: { metaTitle: 'VYBE' } },
      },
    };
    document.documentElement.lang = 'it';
    document.documentElement.dir = 'ltr';
    document.cookie = 'vybe_lang=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/';
    window.history.pushState({}, '', '/preview-home');
  });

  afterEach(() => {
    delete globalThis.__VYBE_TEST_DISABLE_I18N_PRELOAD__;
    delete globalThis.__VYBE_TEST_I18N__;
  });

  it("non forza preferredLanguage='it' quando l'utente cambia lingua a runtime", async () => {
    const store = createStore();

    render(
      <Provider store={store}>
        <HelmetProvider>
          <MemoryRouter initialEntries={['/preview-home']}>
            <LanguageProvider>
              <Harness />
              <ToastProvider>
                <App />
              </ToastProvider>
            </LanguageProvider>
          </MemoryRouter>
        </HelmetProvider>
      </Provider>,
    );

    screen.getByText('Switch EN').click();

    await waitFor(() => {
      expect(screen.getByTestId('ctx-lang').textContent).toBe('en');
      expect(document.documentElement.lang).toBe('en');
    });

    await new Promise((r) => setTimeout(r, 0));
    expect(document.documentElement.lang).toBe('en');
  });
});
