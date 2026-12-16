const CACHE_NAME = 'pe889-v3';
const PRECACHE_URLS = [
  '/index.html',
  '/secret-room.html',
  '/encyclopedia.html',
  '/scanner.html',
  '/war-stats.html',
  '/market-stats.html',
  '/assets/tailwind.min.css',
  '/assets/fonts.css',
  '/assets/ux-boost.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Never cache authenticated or private API requests; network-first only for public read-only API
  if (url.hostname === 'api.tramfius.ru') {
    if (req.headers.get('authorization') || url.pathname.includes('/auth/') || url.pathname.includes('/admin/')) {
      return;
    }
    if (!url.pathname.includes('/scanner/')) return;
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, clone));
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Same-origin static assets
  if (url.origin === self.location.origin) {
    const isMedia = /\.(woff2|webp|png|jpg|jpeg|gif|svg)$/i.test(url.pathname);
    if (isMedia) {
      event.respondWith(
        caches.match(req).then((cached) => {
          if (cached) return cached;
          return fetch(req).then((res) => {
            if (res.ok) {
              const clone = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(req, clone));
            }
            return res;
          });
        })
      );
      return;
    }

    // Network-first for HTML pages so updates appear immediately without stale cache
    const isHtml = req.mode === 'navigate' || url.pathname === '/' || /\.html$/i.test(url.pathname);
    const matchTarget = url.pathname === '/' ? '/index.html' : req;
    if (isHtml) {
      event.respondWith(
        fetch(req, { cache: 'no-cache' })
          .then((res) => {
            if (res.ok) {
              const clone = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(matchTarget, clone));
            }
            return res;
          })
          .catch(() => caches.match(matchTarget, { ignoreSearch: true }))
      );
      return;
    }

    // Stale-while-revalidate for CSS/JS
    event.respondWith(
      caches.match(matchTarget, { ignoreSearch: true }).then((cached) => {
        const networkFetch = fetch(req).then((res) => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(matchTarget, clone));
          }
          return res;
        }).catch(() => cached);
        return cached || networkFetch;
      })
    );
  }
});
