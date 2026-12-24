/* FRY CHICK — service worker
   Strategy:
   - precache the app shell (pages, css, js, fonts, images, menu data) on install
   - HTML: network first, fall back to the cached page (so the site opens offline)
   - everything else: cache first, revalidate in the background (stale-while-revalidate)
   Bump CACHE when the shell changes. */
var CACHE = 'frychick-v7';

var SHELL = [
  './',
  'index.html',
  'menu.html',
  'cart.html',
  'track.html',
  'branch.html',
  'offers.html',
  'assets/app.css',
  'assets/fonts.css',
  'assets/data.js',
  'assets/site.js',
  'config.js',
  'driver.html',
  'assets/driver.css',
  'assets/driver.js',
  'assets/fonts/cairo-arabic.woff2',
  'assets/fonts/cairo-latin.woff2',
  'data/menu.json',
  'manifest.webmanifest',
  'img/logo.webp',
  'img/mark.webp',
  'pics/p-hero.webp',
  'pics/p-magnum.webp',
  'pics/p-bomb.webp',
  'pics/p-box.webp',
  'pics/p-wrap.webp',
  'pics/p-trio.webp',
  'pics/p-meal2.webp',
  'img/meal4.webp',
  'img/meal8.webp',
  'img/strips3.webp',
  'img/strips9.webp',
  'img/kids.webp',
  'img/fries.webp',
  'img/fries2.webp',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/favicon-32.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(SHELL.map(function (u) {
        return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) { if (k !== CACHE) return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;

  /* اللوحة مش بتتكاش: عايزينها تفتح بآخر نسخة على طول */
  if (url.pathname.indexOf('admin.html') > -1 || /assets\/admin\.(js|css)$/.test(url.pathname)) return;

  var isPage = req.mode === 'navigate' || (req.headers.get('accept') || '').indexOf('text/html') > -1;

  if (isPage) {
    e.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
        return res;
      }).catch(function () {
        return caches.match(req).then(function (hit) { return hit || caches.match('index.html'); });
      })
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && res.status === 200) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    })
  );
});
