// Kumpi Market Uganda Service Worker - Reliable PWA Engine
const CACHE_NAME = 'kumpimarket-ug-v6';
const OFFLINE_URL = '/index.html';

const STATIC_PRECACHE = [
  '/manifest.webmanifest',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
  '/apple-touch-icon.png',
  '/favicon.ico'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_PRECACHE).catch(() => {});
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  // Only handle standard GET requests
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // Ignore non-http/https schemes
  if (!url.protocol.startsWith('http')) return;

  // 1. NEVER intercept backend API calls or binary APK installers
  if (url.pathname.startsWith('/api/') || url.pathname.endsWith('.apk')) return;

  // 2. NEVER intercept Vite dev-server modules or hot-reloading
  if (
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.includes('node_modules') ||
    url.search.includes('t=') ||
    url.search.includes('import')
  ) {
    return;
  }

  // 3. Navigation requests (App Launch / Refresh / Route change)
  // Use NETWORK-FIRST so the phone app always launches the live, working app!
  if (event.request.mode === 'navigate' || url.pathname === '/' || url.pathname === '/index.html') {
    event.respondWith(
      fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return networkResponse;
        })
        .catch(() => {
          // Fallback to cached index.html only when truly offline
          return caches.match(OFFLINE_URL).then((cached) => cached || caches.match('/'));
        })
    );
    return;
  }

  // 4. Static JS, CSS, fonts, and images - Stale-While-Revalidate
  // Guarantees the installed phone app ALWAYS opens immediately and never shows a blank white screen
  if (url.pathname.match(/\.(js|css|png|jpg|jpeg|svg|webp|ico|woff|woff2)$/)) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        const fetchPromise = fetch(event.request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              const copy = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
            }
            return networkResponse;
          })
          .catch(() => cachedResponse);

        return cachedResponse || fetchPromise;
      })
    );
    return;
  }

  // All other requests pass straight to the network without interference
});
