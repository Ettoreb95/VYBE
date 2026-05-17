import React from 'react';
import { useLanguage } from '../contexts/LanguageContext';

const Contact = () => {
  const { t } = useLanguage();

  return (
    <div className="prose prose-invert max-w-none">
      <h1 className="text-3xl font-bold mb-6 text-[var(--text-primary)]">
        {t('contact.pageTitle')}
      </h1>
      <p className="text-[var(--text-secondary)] mb-4">{t('contact.subtitle')}</p>
      <div className="bg-[var(--bg-surface)] p-6 rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] border border-[var(--border-subtle)]">
        <p className="text-[var(--text-primary)] mb-4">{t('contact.channelsTitle')}</p>
        <ul className="list-disc list-inside text-[var(--text-secondary)] space-y-2 mb-6">
          <li>
            <span className="font-semibold text-[var(--text-primary)]">
              {t('contact.channels.emailLabel')}
            </span>{' '}
            <a href="mailto:support@vybe.com" className="text-[var(--accent)] hover:underline">
              support@vybe.com
            </a>
          </li>
          <li>
            <span className="font-semibold text-[var(--text-primary)]">
              {t('contact.channels.twitterLabel')}
            </span>{' '}
            <a href="https://twitter.com/vybe" className="text-[var(--accent)] hover:underline">
              @vybe
            </a>
          </li>
          <li>
            <span className="font-semibold text-[var(--text-primary)]">
              {t('contact.channels.addressLabel')}
            </span>{' '}
            {t('contact.channels.addressValue')}
          </li>
        </ul>
        <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">
          {t('contact.supportHoursTitle')}
        </h2>
        <p className="text-[var(--text-secondary)]">{t('contact.supportHoursBody')}</p>
      </div>
    </div>
  );
};

export default Contact;
