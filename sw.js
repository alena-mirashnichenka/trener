// Работа без интернета: все файлы приложения лежат в памяти телефона.
// Список и версию обновляет команда npm run release, руками их не меняем.
const VERSION = '725c665c7ca8';
const FILES = [
  'css/style.css',
  'icons/apple-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-512.png',
  'index.html',
  'js/app.js',
  'js/backup.js',
  'js/body.js',
  'js/chart.js',
  'js/device.js',
  'js/exercises.js',
  'js/figures.js',
  'js/install.js',
  'js/inventory.js',
  'js/plates.js',
  'js/program.js',
  'js/progress.js',
  'js/progression.js',
  'js/schedule.js',
  'js/screens/backup.js',
  'js/screens/calc.js',
  'js/screens/card.js',
  'js/screens/inventory.js',
  'js/screens/measures.js',
  'js/screens/onboarding.js',
  'js/screens/program.js',
  'js/screens/progress.js',
  'js/screens/schedule.js',
  'js/screens/settings.js',
  'js/screens/today.js',
  'js/screens/workout.js',
  'js/session.js',
  'js/store.js',
  'js/technique.js',
  'js/ui.js',
  'manifest.webmanifest'
];

const PREFIX = 'trainer-'; // на том же адресе могут жить другие сайты, их память не трогаем
const CACHE = PREFIX + VERSION;

self.addEventListener('install', (e) => {
  // Новая версия скачивается целиком. Не скачалась - остаётся прежняя.
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(request.mode === 'navigate' ? 'index.html' : request, { ignoreSearch: true });
    return saved ?? fetch(request);
  })());
});
