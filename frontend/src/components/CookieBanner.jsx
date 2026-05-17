import { useState, useEffect } from 'react';
import { useLanguage } from '../contexts/LanguageContext';

const CookieBanner = () => {
  const [visible, setVisible] = useState(false);
  const { t } = useLanguage();

  useEffect(() => {
    const consent = localStorage.getItem('cookie-consent');
    if (!consent) setVisible(true);
  }, []);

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
    <div className="fixed bottom-0 left-0 right-0 z-50 bg-gray-900 text-white p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
      <p className="text-sm">
        {t('cookieBanner.textBefore')}{' '}
        <a href="/privacy" className="underline text-blue-400">
          {t('cookieBanner.privacyLink')}
        </a>
        {t('cookieBanner.textAfter')}
      </p>
      <div className="flex gap-2">
        <button
          onClick={decline}
          className="px-4 py-2 text-sm border border-gray-500 rounded hover:bg-gray-700"
        >
          {t('cookieBanner.decline')}
        </button>
        <button
          onClick={accept}
          className="px-4 py-2 text-sm bg-blue-600 rounded hover:bg-blue-700"
        >
          {t('cookieBanner.accept')}
        </button>
      </div>
    </div>
  );
};

export default CookieBanner;
