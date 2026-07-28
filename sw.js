// Service Worker — رعايتك CRM
// Caches the app shell so the tool keeps working for field staff with weak/no connectivity.

const CACHE_VERSION = 'raayatak-v1.0.0';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './db.js'
];

// CDN assets we want available offline after first load
const RUNTIME_CACHE_ALLOW = [
  'cdn.tailwindcss.com',
  'unpkg.com',
  'cdnjs.cloudflare.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => {
      return cache.addAll(APP_SHELL).catch((err) => {
        // Non-fatal: some environments may block relative fetches during install
        console.warn('SW install cache warning:', err);
      });
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_VERSION)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== 'GET') return;

  // API calls: always go to the network. This is live data (patients,
  // nurses, shifts), never something we want to serve stale from cache.
  if (url.pathname.endsWith('api.php')) {
    event.respondWith(fetch(request).catch(() => new Response(
      JSON.stringify({ error: 'لا يوجد اتصال بالخادم حالياً' }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    )));
    return;
  }

  // App shell: cache-first, so the interface loads instantly offline
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(request).then((cached) => {
        return (
          cached ||
          fetch(request)
            .then((response) => {
              const clone = response.clone();
              caches.open(CACHE_VERSION).then((cache) => cache.put(request, clone));
              return response;
            })
            .catch(() => caches.match('./index.html'))
        );
      })
    );
    return;
  }

  // Runtime CDN assets: stale-while-revalidate
  if (RUNTIME_CACHE_ALLOW.some((host) => url.hostname.includes(host))) {
    event.respondWith(
      caches.open(CACHE_VERSION).then((cache) =>
        cache.match(request).then((cached) => {
          const fetchPromise = fetch(request)
            .then((response) => {
              cache.put(request, response.clone());
              return response;
            })
            .catch(() => cached);
          return cached || fetchPromise;
        })
      )
    );
  }
});

// Allows the page to trigger an immediate update check
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
