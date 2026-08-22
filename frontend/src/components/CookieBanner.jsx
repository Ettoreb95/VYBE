import { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../contexts/LanguageContext';

const CookieBanner = () => {
  const [visible, setVisible] = useState(false);
  const { t } = useLanguage();
  const bannerRef = useRef(null);

  useEffect(() => {
    const consent = localStorage.getItem('cookie-consent');
    if (!consent) setVisible(true);
  }, []);

  useEffect(() => {
    const root = document.documentElement;

    if (!visible) {
      root.style.setProperty('--cookie-banner-offset', '0px');
      return undefined;
    }

    const updateOffset = () => {
      const height = bannerRef.current?.offsetHeight || 0;
      root.style.setProperty('--cookie-banner-offset', `${height + 12}px`);
    };

    updateOffset();
    window.addEventListener('resize', updateOffset);

    let resizeObserver;
    if (typeof ResizeObserver !== 'undefined' && bannerRef.current) {
      resizeObserver = new ResizeObserver(updateOffset);
      resizeObserver.observe(bannerRef.current);
    }

    return () => {
      window.removeEventListener('resize', updateOffset);
      resizeObserver?.disconnect();
      root.style.setProperty('--cookie-banner-offset', '0px');
    };
  }, [visible]);

  const accept = () => {
    localStorage.setItem('cookie-consent', 'accepted');
    setVisible(false);
  };

  const decline = () => {
    localStorage.setItem('cookie-consent', 'declined');
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      ref={bannerRef}
      className="fixed inset-x-4 bottom-[calc(var(--mobile-nav-offset)+0.75rem)] z-[60] mx-auto flex w-auto max-w-4xl flex-col gap-4 rounded-[var(--radius-xl)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-[var(--text-primary)] shadow-[var(--shadow-modal)] sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="min-w-0 text-sm leading-relaxed text-[var(--text-secondary)]">
        {t('cookieBanner.textBefore')}{' '}
        <a href="/privacy" className="font-medium text-[var(--accent)] underline">
          {t('cookieBanner.privacyLink')}
        </a>
        {t('cookieBanner.textAfter')}
      </p>
      <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
        <button
          onClick={decline}
          className="rounded-[var(--radius-md)] border border-[var(--border-medium)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-hover)]"
        >
          {t('cookieBanner.decline')}
        </button>
        <button
          onClick={accept}
          className="rounded-[var(--radius-md)] bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--text-on-accent)] transition-colors hover:bg-[var(--accent-hover)]"
        >
          {t('cookieBanner.accept')}
        </button>
      </div>
    </div>
  );
};

export default CookieBanner;
