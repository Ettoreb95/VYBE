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
