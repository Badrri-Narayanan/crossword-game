/*
 * Offline support: precache the whole app shell, serve it cache-first.
 * Bump VERSION whenever any file in ASSETS changes; the page then offers an "Update" toast.
 */
const VERSION = 'v1.0.0';
const CACHE = `crossword-${VERSION}`;
const ASSETS = [
  './',
  'index.html',
  'css/styles.css',
  'js/words.js',
  'js/generator.js',
  'js/game.js',
  'js/storage.js',
  'js/audio.js',
  'js/board-scene.js',
  'js/app.js',
  'vendor/phaser.min.js',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('crossword-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    // Any page load (including "./?daily") gets the cached shell; the hash never reaches the server.
    event.respondWith(
      caches.match('index.html').then((cached) => cached || fetch(request))
    );
    return;
  }

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => cached || fetch(request))
  );
});
