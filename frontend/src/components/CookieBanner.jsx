import { useState, useEffect } from 'react';

const CookieBanner = () => {
  const [visible, setVisible] = useState(false);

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
        Utilizziamo cookie tecnici per il funzionamento del servizio. Consulta la nostra{' '}
        <a href="/privacy" className="underline text-blue-400">
          Privacy Policy
        </a>
        .
      </p>
      <div className="flex gap-2">
        <button
          onClick={decline}
          className="px-4 py-2 text-sm border border-gray-500 rounded hover:bg-gray-700"
        >
          Rifiuta
        </button>
        <button
          onClick={accept}
          className="px-4 py-2 text-sm bg-blue-600 rounded hover:bg-blue-700"
        >
          Accetta
        </button>
      </div>
    </div>
  );
};

export default CookieBanner;
