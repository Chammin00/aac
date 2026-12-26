const CACHE_NAME = 'amina-aac-v13';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './css/aac-theme.css',
  './css/aac-power-features.css',
  './css/aac-antislop-polish.css',
  './css/aac-ease-enhancements.css',
  './js/aac-audio.js',
  './js/aac-data.js',
  './js/phonics-data.js',
  './js/food-wheel.js',
  './js/food-wheel-3d.js',
  './js/favorites-engine.js',
  './js/device-engine.js',
  './js/aac-app.js',
  './js/aac-power-features.js',
  './js/aac-clinical-suite.js',
  './js/aac-ease-enhancements.js',
  './manifest.json',
  './assets/amina-avatar.svg',
  './read-for-me.html',
  './css/game-hud.css',
  './js/dictionary-engine.js',
  './js/ocr-engine.js',
  './js/translator-engine.js',
  './chance-invaders.html',
  './css/chance-invaders.css',
  './js/arcade/sprites.js',
  './js/arcade/audio.js',
  './js/arcade/backdrop.js',
  './js/arcade/bunkers.js',
  './js/arcade/controls.js',
  './js/arcade/game.js',
  './dallas-cowboys-studio.html',
  './css/cowboys-studio.css',
  './js/cowboys-studio.js',
  './js/lib/three.min.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    }).then(() => self.skipWaiting())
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

// Network-first with cache fallback
self.addEventListener('fetch', (event) => {
  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const resClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, resClone));
        }
        return networkResponse;
      })
      .catch(() => caches.match(event.request).then((res) => res || caches.match('./index.html')))
  );
});
