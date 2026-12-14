// TaxFlow Pro Service Worker - Network-First Navigation & Safe Offline Fallback
const CACHE_NAME = 'taxflow-pro-cache-v2';
const STATIC_ASSETS = [
  '/manifest.json',
  '/icon-192.svg',
  '/icon-512.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch(() => undefined);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = event.request.url;
  // Skip non-GET, API calls, Vite dev modules, and cross-origin requests
  if (
    event.request.method !== 'GET' ||
    url.includes('/api/') ||
    url.includes('/@vite') ||
    url.includes('/@react-refresh') ||
    url.includes('/src/') ||
    url.includes('/node_modules/') ||
    !url.startsWith(self.location.origin)
  ) {
    return;
  }

  // Always use Network-First for HTML/navigation so fresh builds never break
  if (event.request.mode === 'navigate' || event.request.destination === 'document') {
    event.respondWith(
      fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.ok) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy)).catch(() => undefined);
          }
          return networkResponse;
        })
        .catch(() =>
          caches.match('/index.html').then((cached) => cached || new Response('Offline', { status: 503 }))
        )
    );
    return;
  }

  // Stale-while-revalidate for static assets
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      const fetchPromise = fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.ok && STATIC_ASSETS.some((a) => url.endsWith(a))) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => undefined);
          }
          return networkResponse;
        })
        .catch(() => cachedResponse || new Response('', { status: 504 }));

      return cachedResponse || fetchPromise;
    })
  );
});
