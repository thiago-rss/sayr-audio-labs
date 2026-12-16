const CACHE_NAME = 'sayr-portal-v2.2.0';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './assets/icon.svg',
  './portal/styles/themes.css',
  './portal/styles/portal.css',
  './portal/js/portal.js',
  './portal/js/portalMotifs.js',
  './portal/js/portalI18n.js',
  './portal/js/packRouter.js',
  './portal/js/curatedLibrary.js',
  './portal/js/packVaultStore.js',
  './portal/js/portalWorkbench.js',
  './core/themes/themes.js',
  './core/hub/studioRegistry.js',
  './core/hub/sayrSyncBridge.js',
  './core/security/securityGuard.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
