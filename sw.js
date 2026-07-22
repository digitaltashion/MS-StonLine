// =========================================================
// MS StoneLine — Service Worker
// Offline-first: precache the app shell, then serve
// CDN vendor libraries and static assets from cache with
// background revalidation. No network calls are required
// for the app to function after first load.
// =========================================================

importScripts('https://storage.googleapis.com/workbox-cdn/releases/7.1.0/workbox-sw.js');

const APP_VERSION = 'msstoneline-v24';

if (workbox) {
  workbox.core.setCacheNameDetails({ prefix: APP_VERSION });

  const APP_SHELL = [
    './',
    './index.html',
    './manifest.json',
    './css/main.css',
    './css/components.css',
    './css/animations.css',
    './css/print.css',
    './js/app.js',
    './js/db/db.js',
    './js/utils/helpers.js',
    './js/utils/format.js',
    './js/utils/license.js',
    './js/components/toast.js',
    './js/components/calculator.js',
    './js/modules/router.js',
    './js/modules/dashboard.js',
    './js/modules/customers.js',
    './js/modules/sites.js',
    './js/modules/products.js',
    './js/modules/billing.js',
    './js/modules/bills.js',
    './js/modules/contracts.js',
    './js/modules/quotations.js',
    './js/modules/employees.js',
    './js/modules/expenses.js',
    './js/modules/reports.js',
    './js/modules/settings.js',
    './js/modules/backup.js',
    './icons/icon-192.png',
    './icons/icon-512.png',
    './icons/icon-maskable-512.png',
    './icons/apple-touch-icon.png',
    './icons/favicon-32.png'
  ];

  workbox.precaching.precacheAndRoute(APP_SHELL.map(url => ({ url, revision: APP_VERSION })));

  // Vendor CDN scripts — cache-first, they rarely change and enable full offline use.
  workbox.routing.registerRoute(
    ({ url }) => (
      url.origin === 'https://cdnjs.cloudflare.com' ||
      url.origin === 'https://unpkg.com' ||
      url.origin === 'https://fonts.googleapis.com' ||
      url.origin === 'https://fonts.gstatic.com'
    ),
    new workbox.strategies.CacheFirst({
      cacheName: APP_VERSION + '-vendor',
      plugins: [new workbox.expiration.ExpirationPlugin({ maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 180 })]
    })
  );

  // App's own static assets — stale-while-revalidate so updates roll out smoothly.
  workbox.routing.registerRoute(
    ({ request, url }) => url.origin === self.location.origin && (request.destination === 'script' || request.destination === 'style' || request.destination === 'image'),
    new workbox.strategies.StaleWhileRevalidate({ cacheName: APP_VERSION + '-static' })
  );

  // Navigation requests fall back to the cached app shell when offline.
  workbox.routing.registerRoute(
    ({ request }) => request.mode === 'navigate',
    new workbox.strategies.NetworkFirst({
      cacheName: APP_VERSION + '-pages',
      networkTimeoutSeconds: 3,
      plugins: [new workbox.expiration.ExpirationPlugin({ maxEntries: 5 })]
    })
  );

  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', (event) => {
    event.waitUntil(
      caches.keys().then(keys => Promise.all(
        keys.filter(k => !k.startsWith(APP_VERSION)).map(k => caches.delete(k))
      ))
    );
    self.clients.claim();
  });
} else {
  // Fallback: minimal manual cache-first if Workbox failed to load (e.g. fully offline first install).
  const CACHE = 'msstoneline-fallback-v8';
  self.addEventListener('install', (e) => {
    self.skipWaiting();
  });
  self.addEventListener('fetch', (e) => {
    e.respondWith(
      caches.match(e.request).then(cached => cached || fetch(e.request).catch(() => cached))
    );
  });
}
