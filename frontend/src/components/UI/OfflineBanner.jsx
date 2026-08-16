import { usePWA } from '../../hooks/usePWA';
import { useLanguage } from '../../contexts/LanguageContext';

export function OfflineBanner() {
  const { isOnline } = usePWA();
  const { t } = useLanguage();
  if (isOnline) return null;
  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        background: '#ef4444',
        color: 'white',
        textAlign: 'center',
        padding: '8px',
        zIndex: 9999,
        fontSize: '14px',
      }}
    >
      {t('offline.banner')}
    </div>
  );
}

export default OfflineBanner;
