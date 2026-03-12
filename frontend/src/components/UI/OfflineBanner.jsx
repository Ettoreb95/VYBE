import { usePWA } from '../../hooks/usePWA';

export function OfflineBanner() {
  const { isOnline } = usePWA();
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
      ⚡ Sei offline — alcune funzionalità non sono disponibili
    </div>
  );
}

export default OfflineBanner;

