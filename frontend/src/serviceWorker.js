import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching';

precacheAndRoute(self.__WB_MANIFEST || []);
cleanupOutdatedCaches();

const API_CACHE = 'vybe-api-v1';
const ASSETS_CACHE = 'vybe-assets-v1';
const OFFLINE_URL = '/offline.html';

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(ASSETS_CACHE);
      await cache.addAll([OFFLINE_URL]);
    })(),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();
      const keep = new Set([API_CACHE, ASSETS_CACHE]);
      await Promise.all(
        cacheNames.filter((name) => !keep.has(name)).map((name) => caches.delete(name)),
      );
    })(),
  );
  self.clients.claim();
});

const isApiRequest = (request, url) => {
  const accept = request.headers.get('accept') || '';
  if (accept.includes('application/json')) return true;
  if (url.pathname.startsWith('/api')) return true;
  return false;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;
  const isNavigation =
    request.mode === 'navigate' ||
    (request.destination === '' && request.headers.get('accept')?.includes('text/html'));
  const isAsset = ['style', 'script', 'image', 'font'].includes(request.destination);

  if (isApiRequest(request, url)) {
    event.respondWith(
      (async () => {
        try {
          const networkResp = await fetch(request);
          const cache = await caches.open(API_CACHE);
          cache.put(request, networkResp.clone());
          return networkResp;
        } catch (_err) {
          void _err;
          const cached = await caches.match(request);
          if (cached) return cached;
          return new Response(JSON.stringify({ success: false, message: 'Offline' }), {
            status: 503,
            headers: { 'Content-Type': 'application/json' },
          });
        }
      })(),
    );
    return;
  }

  if (isNavigation && sameOrigin) {
    event.respondWith(
      (async () => {
        try {
          const networkResp = await fetch(request);
          return networkResp;
        } catch (_err) {
          void _err;
          const cachedPage = await caches.match(OFFLINE_URL);
          return (
            cachedPage ||
            new Response('<h1>Offline</h1>', { headers: { 'Content-Type': 'text/html' } })
          );
        }
      })(),
    );
    return;
  }

  if (sameOrigin && isAsset) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(ASSETS_CACHE);
        const cached = await cache.match(request);
        if (cached) return cached;
        const networkResp = await fetch(request);
        if (networkResp && networkResp.status === 200) {
          cache.put(request, networkResp.clone());
        }
        return networkResp;
      })(),
    );
  }
});

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: 'VYBE', body: event.data?.text() };
  }

  const title = data.title || 'VYBE';
  const options = {
    body: data.body || 'Nuova notifica',
    icon: data.icon || '/icons/icon-192.png',
    badge: data.badge || '/icons/icon-192.png',
    data: {
      url: data.url || '/notifications',
      ...data.data,
    },
    actions: data.actions || [{ action: 'open', title: 'Apri' }],
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const urlToOpen = event.notification.data?.url || '/';

  event.waitUntil(
    (async () => {
      const allClients = await clients.matchAll({ type: 'window', includeUncontrolled: true });
      const client = allClients.find((c) => 'focus' in c) || null;
      if (client) {
        client.focus();
        client.navigate(urlToOpen);
      } else {
        await clients.openWindow(urlToOpen);
      }
    })(),
  );
});
