import React from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../contexts/LanguageContext';
import PropTypes from 'prop-types';

const Footer = ({ compact = false }) => {
  const currentYear = new Date().getFullYear();
  const { t, language, setLanguage, supportedLanguages, loading } = useLanguage();
  const containerClassName = compact
    ? 'mx-auto w-full max-w-[560px] px-4 sm:px-6'
    : 'mx-auto w-full max-w-[1240px] px-3 sm:px-4 md:px-5 lg:px-6';
  const linkClassName =
    'rounded-full px-1.5 py-1 text-[13px] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)]';

  return (
    <footer className="mt-auto w-full pb-[calc(var(--page-bottom-safe)+0.75rem)] pt-3 transition-colors duration-300 sm:pt-4">
      <div className={containerClassName}>
        <div className="glass-shell flex flex-col items-center justify-between gap-3 px-4 py-3 text-center sm:px-5 sm:py-3.5 md:flex-row md:text-left">
          <div className="flex items-center gap-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--text-secondary)]">
              VYBE
            </span>
            <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[var(--glass-border)]" />
            <span className="text-xs text-[var(--text-muted)]">&copy; {currentYear}</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-1 gap-y-1 text-[var(--text-secondary)]">
            <Link
              to="/privacy"
              className={linkClassName}
              aria-label={t('footer.links.privacy')}
              title={t('footer.links.privacy')}
            >
              {t('footer.links.privacy')}
            </Link>
            <span aria-hidden="true" className="px-1.5 text-[var(--text-muted)]">
              •
            </span>
            <Link
              to="/terms"
              className={linkClassName}
              aria-label={t('footer.links.terms')}
              title={t('footer.links.terms')}
            >
              {t('footer.links.terms')}
            </Link>
            <span aria-hidden="true" className="px-1.5 text-[var(--text-muted)]">
              •
            </span>
            <Link
              to="/contact"
              className={linkClassName}
              aria-label={t('footer.links.contact')}
              title={t('footer.links.contact')}
            >
              {t('footer.links.contact')}
            </Link>
          </div>

          <div className="flex w-full items-center justify-center md:w-auto md:justify-end">
            <label htmlFor="footer-language" className="sr-only">
              {t('language.platformLabel')}
            </label>
            <select
              id="footer-language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              disabled={loading}
              aria-label={t('language.platformLabel')}
              className="rounded-full border border-[var(--glass-border)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] shadow-[var(--shadow-sm)] transition-colors focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)]"
            >
              {supportedLanguages.map((l) => (
                <option key={l.code} value={l.code}>
                  {t(`language.names.${l.code}`, undefined, l.nativeLabel)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;

Footer.propTypes = {
  compact: PropTypes.bool,
};
