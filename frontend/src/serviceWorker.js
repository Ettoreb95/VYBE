import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching';

precacheAndRoute(self.__WB_MANIFEST || []);
cleanupOutdatedCaches();

const API_CACHE = 'vybe-api-v11';
const ASSETS_CACHE = 'vybe-assets-v11';
const OFFLINE_URL = '/offline.html';
const OFFLINE_FEED_URL = '/api/v1/posts/feed?offline=1';
const DEBUG_SERVER_URL = 'http://127.0.0.1:7777/event';
const DEBUG_SESSION_ID = 'trusted-types-offline';
const DEBUG_RUN_ID = 'post-fix';
const SW_DEBUG_VERSION = 'sw-password-eye-inline-style-8';
const CURRENT_VYBE_CACHES = new Set([API_CACHE, ASSETS_CACHE]);
const LEGACY_VYBE_CACHE_PREFIXES = ['vybe-api-', 'vybe-assets-'];

// #region debug-point C:reporter
// Il collector di debug è locale: in build di produzione il reporter è inerte.
const DEBUG_ENABLED = import.meta.env.DEV === true;
const reportDebug = (hypothesisId, msg, data = {}) => {
  if (!DEBUG_ENABLED) return Promise.resolve();
  return fetch(DEBUG_SERVER_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sessionId: DEBUG_SESSION_ID,
      runId: DEBUG_RUN_ID,
      hypothesisId,
      location: 'frontend/src/serviceWorker.js',
      msg: `[DEBUG] ${msg}`,
      data,
      ts: Date.now(),
    }),
  }).catch(() => {});
};
// #endregion

self.addEventListener('install', (event) => {
  // #region debug-point C:install
  reportDebug('C', 'sw.install', {
    swDebugVersion: SW_DEBUG_VERSION,
    offlineUrl: OFFLINE_URL,
    assetsCache: ASSETS_CACHE,
  });
  // #endregion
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
      // #region debug-point C:activate
      reportDebug('C', 'sw.activate', {
        swDebugVersion: SW_DEBUG_VERSION,
        cacheNames,
      });
      // #endregion
      await Promise.all(
        cacheNames
          .filter((name) => {
            const isVybeCache = LEGACY_VYBE_CACHE_PREFIXES.some((prefix) =>
              name.startsWith(prefix),
            );
            if (!isVybeCache) return false;
            return !CURRENT_VYBE_CACHES.has(name);
          })
          .map((name) => caches.delete(name)),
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

const isBypassAssetRequest = (url) =>
  url.pathname.startsWith('/@vite/') || url.pathname.includes('hot-update');

async function tryCacheOfflineFeed(request, response) {
  try {
    const url = new URL(request.url);
    if (!url.pathname.includes('/api/v1/posts/feed')) return;
    if (!response || response.status !== 200) return;
    const cloned = response.clone();
    const data = await cloned.json();
    const posts = Array.isArray(data?.posts) ? data.posts.slice(0, 20) : [];
    const next = {
      success: Boolean(data?.success),
      message: data?.message || 'OK',
      posts,
      nextCursor: null,
      hasMore: false,
      offlineCachedAt: new Date().toISOString(),
    };
    const cache = await caches.open(API_CACHE);
    await cache.put(
      new Request(OFFLINE_FEED_URL, { headers: { accept: 'application/json' } }),
      new Response(JSON.stringify(next), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    // #region debug-point C:cache-feed
    reportDebug('C', 'sw.cacheOfflineFeed', {
      swDebugVersion: SW_DEBUG_VERSION,
      sourceUrl: request.url,
      postCount: posts.length,
      cachedAt: next.offlineCachedAt,
    });
    // #endregion
  } catch (_err) {
    // #region debug-point E:cache-feed-error
    reportDebug('E', 'sw.cacheOfflineFeed.error', {
      message: _err?.message,
      name: _err?.name,
    });
    // #endregion
    void _err;
  }
}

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
          await tryCacheOfflineFeed(request, networkResp);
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
          // #region debug-point C:navigation-offline
          reportDebug('C', 'sw.navigationOfflineFallback', {
            swDebugVersion: SW_DEBUG_VERSION,
            requestUrl: request.url,
          });
          // #endregion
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
        if (isBypassAssetRequest(url)) {
          return fetch(request);
        }

        try {
          const networkResp = await fetch(request);
          if (networkResp && networkResp.status === 200) {
            cache.put(request, networkResp.clone());
          }
          return networkResp;
        } catch (_err) {
          void _err;
          const cached = await cache.match(request);
          if (cached) return cached;
          throw _err;
        }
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
    icon: data.icon || '/pwa-192x192.png',
    badge: data.badge || '/pwa-192x192.png',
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
