import { useCallback, useEffect, useMemo, useState } from 'react';
import { getVapidPublicKey, subscribePush, unsubscribePush } from '../api/pushApi';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function usePushNotifications() {
  const isProd = import.meta.env.PROD;
  const isSupported = useMemo(() => {
    if (!isProd) return false;
    return (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      'serviceWorker' in navigator &&
      'PushManager' in window
    );
  }, [isProd]);

  const [permission, setPermission] = useState(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'default',
  );
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [lastError, setLastError] = useState(null);

  useEffect(() => {
    if (typeof Notification === 'undefined') return;
    setPermission(Notification.permission);
  }, []);

  const ensureSubscription = useCallback(async () => {
    if (!isSupported) return { ok: false, reason: 'NOT_SUPPORTED' };
    setLastError(null);
    const nextPerm = await Notification.requestPermission();
    setPermission(nextPerm);
    if (nextPerm !== 'granted') return { ok: false, reason: 'DENIED' };

    const reg = await navigator.serviceWorker.ready;
    const existing = await reg.pushManager.getSubscription();
    if (existing) {
      try {
        await subscribePush(existing.toJSON());
      } catch (_err) {
        void _err;
      }
      setIsSubscribed(true);
      return { ok: true, subscription: existing };
    }

    const vapid = await getVapidPublicKey();
    const publicKey =
      vapid?.data?.publicKey || vapid?.publicKey || vapid?.data?.vapidPublicKey || '';
    if (!publicKey) {
      setLastError('VAPID_PUBLIC_KEY_MISSING');
      return { ok: false, reason: 'VAPID_PUBLIC_KEY_MISSING' };
    }

    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(String(publicKey)),
    });

    await subscribePush(sub.toJSON());
    setIsSubscribed(true);
    return { ok: true, subscription: sub };
  }, [isSupported]);

  const disablePush = useCallback(async () => {
    if (!isSupported) return { ok: false, reason: 'NOT_SUPPORTED' };
    setLastError(null);
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) {
      setIsSubscribed(false);
      return { ok: true };
    }
    try {
      await unsubscribePush(sub.endpoint);
    } catch (_err) {
      void _err;
    }
    await sub.unsubscribe();
    setIsSubscribed(false);
    return { ok: true };
  }, [isSupported]);

  const showNotificationIfBackground = useCallback(
    async ({ title, body, icon, url }) => {
      if (!isSupported) return;
      if (permission !== 'granted') return;
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') return;
      try {
        const reg = await navigator.serviceWorker.ready;
        await reg.showNotification(title || 'VYBE', {
          body: body || '',
          icon: icon || '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          data: { url: url || '/notifications' },
        });
      } catch (_err) {
        void _err;
      }
    },
    [isSupported, permission],
  );

  return {
    isSupported,
    permission,
    isSubscribed,
    lastError,
    enablePush: ensureSubscription,
    disablePush,
    showNotificationIfBackground,
  };
}

export default usePushNotifications;
