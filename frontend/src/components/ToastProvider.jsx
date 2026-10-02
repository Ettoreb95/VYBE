import React, { createContext, useContext, useState, useCallback } from 'react';
import PropTypes from 'prop-types';

const ToastContext = createContext();

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, type = 'info') => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, type }]);

    // Auto-remove after 5 seconds
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ addToast, removeToast }}>
      {children}
      <div className="pointer-events-none fixed inset-x-4 bottom-[calc(var(--app-bottom-offset)+1rem)] z-[70] flex flex-col gap-2 md:inset-x-auto md:right-4 md:w-full md:max-w-sm md:bottom-4">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex w-full min-w-0 items-start justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] px-4 py-3 text-[var(--text-on-accent)] shadow-[var(--shadow-modal)] animate-fade-in-up ${
              toast.type === 'error'
                ? 'bg-[var(--error)]'
                : toast.type === 'success'
                  ? 'bg-[var(--success)]'
                  : 'bg-[var(--info)]'
            }`}
          >
            <span className="min-w-0 flex-1 break-words text-sm font-medium">{toast.message}</span>
            <button
              onClick={() => removeToast(toast.id)}
              aria-label="Chiudi notifica"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-base leading-none text-white/80 transition-colors hover:bg-white/10 hover:text-white"
            >
              &times;
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export default ToastProvider;

ToastProvider.propTypes = {
  children: PropTypes.node,
};
