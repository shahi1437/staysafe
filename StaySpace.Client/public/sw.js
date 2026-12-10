const CACHE_VERSION = 'v2';
const CACHE_NAME = `stayspace-client-shell-${CACHE_VERSION}`;
const IMAGE_CACHE_NAME = `stayspace-public-images-${CACHE_VERSION}`;
const MAX_PUBLIC_IMAGES = 40;

const APP_SHELL_ASSETS = [
  '/',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
];

// Sensitive or private paths that MUST NEVER be written to public caches
const NEVER_CACHE_PREFIXES = [
  '/api/',
  '/uploads/',
  '/portal/',
  '/admin/',
  '/auth/',
  '/login',
  '/register',
  '/profile',
  '/notifications',
  '/safety/',
  '/agreements/',
  '/payment/',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL_ASSETS).catch(() => {})),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  const validCaches = new Set([CACHE_NAME, IMAGE_CACHE_NAME]);
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('stayspace-') && !validCaches.has(key))
          .map((oldKey) => caches.delete(oldKey)),
      ),
    ),
  );
  self.clients.claim();
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'CLEAR_CACHES') {
    event.waitUntil(
      caches.keys().then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith('stayspace-')).map((k) => caches.delete(k))),
      ),
    );
  }
});

function isSensitivePath(pathname) {
  return NEVER_CACHE_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length > maxEntries) {
    await Promise.all(keys.slice(0, keys.length - maxEntries).map((req) => cache.delete(req)));
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache API responses, auth routes, private agreements/safety/portal routes, or uploads
  if (isSensitivePath(url.pathname)) {
    return;
  }

  // SPA navigation: Network-first with cached shell fallback offline
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match('/')),
    );
    return;
  }

  // Public images: Cache-first with bounded size
  if (request.destination === 'image') {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(IMAGE_CACHE_NAME).then((cache) => {
              cache.put(request, copy).then(() => trimCache(IMAGE_CACHE_NAME, MAX_PUBLIC_IMAGES));
            });
          }
          return response;
        });
      }),
    );
    return;
  }

  // Public static assets: Stale-While-Revalidate
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);

      return cached || networkFetch;
    }),
  );
});
