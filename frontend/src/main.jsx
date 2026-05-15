import React from 'react';
import ReactDOM from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { LanguageProvider } from './contexts/LanguageContext';
import { ToastProvider } from './components/ToastProvider';
import store from './redux/store';
import { applyFeedLayout, getStoredFeedLayout } from './utils/feedLayout';
import './styles/tokens.css';
import './styles/global.css';
import App from './App.jsx';
import './index.css';
import monitoring from './monitoring';

// Initialize monitoring
monitoring.init();

applyFeedLayout(getStoredFeedLayout() || 'card');

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Provider store={store}>
      <HelmetProvider>
        <BrowserRouter>
          <LanguageProvider>
            <ToastProvider>
              <App />
            </ToastProvider>
          </LanguageProvider>
        </BrowserRouter>
      </HelmetProvider>
    </Provider>
  </React.StrictMode>,
);
