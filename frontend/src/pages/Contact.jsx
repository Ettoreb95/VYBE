import React from 'react';
import { useLanguage } from '../contexts/LanguageContext';

const Contact = () => {
  const { t } = useLanguage();

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="space-y-6">
        <section className="glass-shell px-6 py-8 text-center sm:px-8 sm:py-10">
          <div className="mx-auto max-w-3xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--text-muted)]">
              Contatti
            </p>
            <h1 className="mt-3 text-3xl font-extrabold tracking-[-0.05em] text-[var(--text-primary)] sm:text-4xl">
              {t('contact.pageTitle')}
            </h1>
            <p className="mx-auto mt-4 max-w-[62ch] text-sm leading-7 text-[var(--text-secondary)] sm:text-[15px]">
              {t('contact.subtitle')}
            </p>
          </div>
        </section>

        <section className="mx-auto grid w-full max-w-4xl gap-4 sm:grid-cols-3">
          <article className="glass-surface px-5 py-5 text-center sm:px-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
              {t('contact.channels.emailLabel')}
            </p>
            <a
              href="mailto:support@vybe.com"
              className="mt-3 block break-all text-base font-semibold text-[var(--accent)] hover:underline"
            >
              support@vybe.com
            </a>
          </article>

          <article className="glass-surface px-5 py-5 text-center sm:px-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
              {t('contact.channels.twitterLabel')}
            </p>
            <a
              href="https://twitter.com/vybe"
              className="mt-3 block text-base font-semibold text-[var(--accent)] hover:underline"
            >
              @vybe
            </a>
          </article>

          <article className="glass-surface px-5 py-5 text-center sm:px-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
              {t('contact.channels.addressLabel')}
            </p>
            <p className="mt-3 text-sm leading-7 text-[var(--text-secondary)] sm:text-[15px]">
              {t('contact.channels.addressValue')}
            </p>
          </article>
        </section>

        <section className="mx-auto w-full max-w-4xl">
          <article className="glass-surface px-5 py-5 text-center sm:px-6 sm:py-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
              {t('contact.supportHoursTitle')}
            </p>
            <p className="mx-auto mt-4 max-w-[56ch] text-sm leading-7 text-[var(--text-secondary)] sm:text-[15px]">
              {t('contact.supportHoursBody')}
            </p>
          </article>
        </section>
      </div>
    </div>
  );
};

export default Contact;
