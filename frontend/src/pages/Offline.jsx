import React from 'react';
import { useLanguage } from '../contexts/LanguageContext';

const Offline = () => {
  const { t } = useLanguage();

  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-[var(--bg-surface)] p-6 rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] border border-[var(--border-subtle)] text-center">
        <h1 className="text-3xl font-bold mb-4 text-[var(--text-primary)]">{t('offline.title')}</h1>
        <p className="text-[var(--text-secondary)] mb-6">{t('offline.description')}</p>
        <div className="flex items-center justify-center gap-3">
          <a
            href="/"
            className="inline-flex items-center px-4 py-2 rounded-md bg-[var(--accent)] text-white hover:opacity-90 transition"
          >
            {t('offline.backHome')}
          </a>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center px-4 py-2 rounded-md border border-[var(--border)] text-[var(--text-primary)] hover:bg-[var(--bg-card)] transition"
          >
            {t('offline.retry')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Offline;
