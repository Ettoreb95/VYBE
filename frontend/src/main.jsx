import React from 'react'
import ReactDOM from 'react-dom/client'
import { Provider } from 'react-redux'
import { BrowserRouter } from 'react-router-dom'
import { ToastProvider } from './components/ToastProvider'
import store from './redux/store'
import './styles/tokens.css'
import './styles/global.css'
import App from './App.jsx'
import './index.css'
import monitoring from './monitoring'

// Initialize monitoring
monitoring.init();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <ToastProvider>
          <App />
        </ToastProvider>
      </BrowserRouter>
    </Provider>
  </React.StrictMode>,
)
