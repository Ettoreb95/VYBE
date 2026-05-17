import React from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../contexts/LanguageContext';

const Footer = () => {
  const currentYear = new Date().getFullYear();
  const { t } = useLanguage();

  return (
    <footer className="w-full bg-[var(--bg-surface)] border-t border-[var(--border-subtle)] py-8 mt-auto transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row justify-between items-center gap-4 text-center md:text-left">
          <div className="flex items-center space-x-2">
            <span
              className="text-xl font-bold text-[var(--accent)] tracking-tight"
              style={{ fontFamily: 'Inter, sans-serif' }}
            >
              VYBE
            </span>
            <span className="text-[var(--text-secondary)] text-sm ml-2">&copy; {currentYear}</span>
          </div>

          <div className="flex flex-wrap justify-center gap-6">
            <Link
              to="/privacy"
              className="text-[var(--text-secondary)] hover:text-[var(--accent)] text-sm transition-colors"
              aria-label={t('footer.links.privacy')}
              title={t('footer.links.privacy')}
            >
              {t('footer.links.privacy')}
            </Link>
            <Link
              to="/terms"
              className="text-[var(--text-secondary)] hover:text-[var(--accent)] text-sm transition-colors"
              aria-label={t('footer.links.terms')}
              title={t('footer.links.terms')}
            >
              {t('footer.links.terms')}
            </Link>
            <Link
              to="/contact"
              className="text-[var(--text-secondary)] hover:text-[var(--accent)] text-sm transition-colors"
              aria-label={t('footer.links.contact')}
              title={t('footer.links.contact')}
            >
              {t('footer.links.contact')}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
