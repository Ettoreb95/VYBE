import React from 'react';
import ReactDOM from 'react-dom/client';
import { Provider } from 'react-redux';
import { PersistGate } from 'redux-persist/integration/react';
import { BrowserRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { LanguageProvider } from './contexts/LanguageContext';
import { ToastProvider } from './components/ToastProvider';
import store from './redux/store';
import { persistor } from './redux/store';
import { applyFeedLayout, getStoredFeedLayout } from './utils/feedLayout';
import './styles/tokens.css';
import './styles/global.css';
import App from './App.jsx';
import './index.css';
import { monitoring } from './services';

// Initialize monitoring
monitoring.init();

const SW_RESET_VERSION = '2026-08-22-password-eye-button-inline-4';
const SW_RESET_STORAGE_KEY = 'vybe:sw-reset-version';

if ('serviceWorker' in navigator && 'caches' in globalThis) {
  (async () => {
    try {
      const host = window.location.hostname;
      const isLocal =
        host === 'localhost' ||
        host === '127.0.0.1' ||
        host === '0.0.0.0' ||
        host.endsWith('.local');
      const shouldForceReset = import.meta.env.DEV || isLocal;
      const cacheResetDone = localStorage.getItem(SW_RESET_STORAGE_KEY) === SW_RESET_VERSION;

      const cacheStorage = globalThis.caches;
      const keys = await cacheStorage.keys();
      const hasVybeCache = keys.some((k) => k.startsWith('vybe-'));
      if (!hasVybeCache) {
        if (!cacheResetDone) localStorage.setItem(SW_RESET_STORAGE_KEY, SW_RESET_VERSION);
        return;
      }

      const hasLegacyVybeCache = keys.some(
        (k) => k.startsWith('vybe-assets-v1') || k.startsWith('vybe-api-v1'),
      );
      const shouldResetByVersion = !cacheResetDone;
      if (!shouldForceReset && !hasLegacyVybeCache && !shouldResetByVersion) return;

      localStorage.setItem(SW_RESET_STORAGE_KEY, SW_RESET_VERSION);
      await Promise.all(
        keys.filter((k) => k.startsWith('vybe-')).map((k) => cacheStorage.delete(k)),
      );
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
      window.location.reload();
    } catch (_err) {
      void _err;
    }
  })();
}

applyFeedLayout(getStoredFeedLayout() || 'card');

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Provider store={store}>
      <PersistGate loading={null} persistor={persistor}>
        <HelmetProvider>
          <BrowserRouter>
            <LanguageProvider>
              <ToastProvider>
                <App />
              </ToastProvider>
            </LanguageProvider>
          </BrowserRouter>
        </HelmetProvider>
      </PersistGate>
    </Provider>
  </React.StrictMode>,
);
