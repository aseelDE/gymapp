// Bump CACHE_VERSION on EVERY change to any app file, or the installed
// home-screen app keeps serving the old one. See CLAUDE.md.
const CACHE_VERSION = 'gymapp-v18';

const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/app.css',
  './fonts/readout.woff2',
  './js/app.js',
  './js/store.js',
  './js/calc.js',
  './js/boditrax.js',
  './js/bodymap.js',
  './js/ui.js',
  './js/charts.js',
  './js/view-today.js',
  './js/view-workout.js',
  './js/view-food.js',
  './js/view-body.js',
  './js/view-progress.js',
  './js/view-settings.js',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

// `cache: 'reload'` matters more than it looks. GitHub Pages serves these files
// with max-age=600, and addAll() goes through the HTTP cache by default -- so a
// new version could install itself out of Safari's ten-minute-old copies and
// faithfully cache the build it was meant to replace. Reload bypasses it.
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE_VERSION)
      .then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Cache first: the app must open with no network at all. Network is only ever
// used to refresh the cached copy for next launch.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => {
      // revalidate against the server, not against the HTTP cache, for the
      // same reason as the install above
      const fresh = fetch(new Request(req, { cache: 'reload' })).then(res => {
        if (res && res.ok) caches.open(CACHE_VERSION).then(c => c.put(req, res.clone()));
        return res;
      }).catch(() => hit || caches.match('./index.html'));
      return hit || fresh;
    })
  );
});
