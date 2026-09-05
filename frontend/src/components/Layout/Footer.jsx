import React from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../contexts/LanguageContext';
import PropTypes from 'prop-types';

const Footer = ({ compact = false }) => {
  const currentYear = new Date().getFullYear();
  const { t, language, setLanguage, supportedLanguages, loading } = useLanguage();
  const containerClassName = compact
    ? 'mx-auto w-full max-w-[560px] px-4 sm:px-6'
    : 'mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8';

  return (
    <footer className="mt-auto w-full border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] py-6 transition-colors duration-300">
      <div className={containerClassName}>
        <div className="flex flex-col items-center justify-between gap-4 text-center md:flex-row md:text-left">
          <div className="flex items-center space-x-2">
            <span
              className="text-xl font-bold text-[var(--accent)] tracking-tight"
              style={{ fontFamily: 'Inter, sans-serif' }}
            >
              VYBE
            </span>
            <span className="text-[var(--text-secondary)] text-sm ml-2">&copy; {currentYear}</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-y-2 text-sm text-[var(--text-secondary)]">
            <Link
              to="/privacy"
              className="transition-colors hover:text-[var(--accent)]"
              aria-label={t('footer.links.privacy')}
              title={t('footer.links.privacy')}
            >
              {t('footer.links.privacy')}
            </Link>
            <span aria-hidden="true" className="px-2">
              |
            </span>
            <Link
              to="/terms"
              className="transition-colors hover:text-[var(--accent)]"
              aria-label={t('footer.links.terms')}
              title={t('footer.links.terms')}
            >
              {t('footer.links.terms')}
            </Link>
            <span aria-hidden="true" className="px-2">
              |
            </span>
            <Link
              to="/contact"
              className="transition-colors hover:text-[var(--accent)]"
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
              className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] rounded-[var(--radius-md)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-colors"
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
