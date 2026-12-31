/* GDG SRU · Campus Service Worker (Offline Resilience & PWA)
   Caches core shells and assets for seamless offline browsing on campus Wi-Fi.
*/
const CACHE_NAME = 'gdg-sru-v151';
const CORE_SHELLS = [
  '/',
  '/index.html',
  '/events/',
  '/events/register/',
  '/event.html',
  '/team/',
  '/blog/',
  '/post.html',
  '/join/',
  '/member-badge/',
  '/certificates/',
  '/verify/',
  '/leaderboard/',
  '/resources/',
  '/projects/',
  '/privacy/',
  '/easter-eggs/',
  '/wheel/',
  '/favicon.svg',
  '/assets/brand/gdg-logo.svg',
  '/manifest.webmanifest',
  '/assets/fonts/fonts.css',
  '/assets/fonts/genty.woff',
  '/assets/fonts/cert-fonts.css',
  '/assets/css/site-nav.css',
  '/assets/css/site-base.css',
  '/assets/css/site-shared-pages.css',
  '/assets/css/page-home.css',
  '/assets/css/page-events.css',
  '/assets/css/page-projects.css',
  '/assets/css/page-team.css',
  '/assets/css/page-blogs.css',
  '/assets/css/page-certificates.css',
  '/assets/css/page-join.css',
  '/assets/css/custom-select.css',
  '/assets/css/student-ux.css',
  '/assets/css/blog-reader.css',
  '/assets/js/app.js',
  '/assets/js/card-system.js',
  '/assets/js/page-transitions.js',
  '/assets/js/easter-eggs.js',
  '/assets/js/command-palette.js',
  '/assets/js/card-tilt.js',
  '/assets/js/pwa.js',
  '/assets/js/member-pass.js',
  '/assets/js/qr-svg.js',
  '/assets/js/event-register.js',
  '/assets/js/config-loader.js',
  '/assets/js/custom-select.js',
  '/assets/js/page-visibility-guard.js',
  '/assets/js/student-ux.js',
  '/assets/js/blog-reader.js',
  '/assets/js/wheel.js',
  '/assets/js/cert-engine.js',
  '/assets/data/certificate-default-template.html',
  '/assets/js/vendor/supabase.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      // Use catch on individual resources so missing non-critical resources won't fail install
      return Promise.all(
        CORE_SHELLS.map((url) => {
          return cache.add(new Request(url, { cache: 'reload' })).catch((err) => {
            console.warn('[SW] Pre-cache skipped:', url, err);
          });
        })
      );
    })
  );
  self.skipWaiting();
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
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Ignore cross-origin Supabase API / CDN / analytics requests for stale-while-revalidate
  if (url.origin !== self.location.origin) {
    return;
  }

  // Network-First & NO caching for Admin / Private Studio portals & API routes
  if (
    url.pathname === '/admin' || url.pathname.startsWith('/admin/') ||
    url.pathname === '/studio' || url.pathname.startsWith('/studio/') ||
    url.pathname === '/brand-portal' || url.pathname.startsWith('/brand-portal/') ||
    url.pathname === '/id-portal' || url.pathname.startsWith('/id-portal/') ||
    url.pathname.startsWith('/api/') ||
    url.pathname.includes('mission-control') ||
    url.pathname.startsWith('/assets/admin/') ||
    url.pathname.startsWith('/assets/shared/')
  ) {
    event.respondWith(
      fetch(req).catch(() => new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } }))
    );
    return;
  }

  // 1. Network-First for HTML navigations & runtime config (ensures fresh CMS/deploys immediately)
  const isHtmlOrConfig = req.mode === 'navigate'
    || req.headers.get('accept')?.includes('text/html')
    || url.pathname.endsWith('/config.js');
  if (isHtmlOrConfig) {
    event.respondWith(
      fetch(new Request(req, { cache: 'no-cache' }))
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
          }
          return networkResponse;
        })
        .catch(async () => {
          const cached = await caches.match(req);
          if (cached) return cached;
          if (req.mode === 'navigate' || req.headers.get('accept')?.includes('text/html')) {
            return (await caches.match('/')) || (await caches.match('/index.html')) || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
          }
          return new Response('', { status: 503, statusText: 'Offline' });
        })
    );
    return;
  }

  // 2. Stale-While-Revalidate for JS/CSS so page switches & reloads are instant (<5ms from cache)
  // Versioned ?v= URLs naturally cache-bust on deploys without blocking transitions on 30+ 304 round-trips.
  const isCodeAsset = (url.pathname.startsWith('/assets/js/') && url.pathname.endsWith('.js'))
    || (url.pathname.startsWith('/assets/css/') && url.pathname.endsWith('.css'))
    || (url.pathname.startsWith('/assets/fonts/') && url.pathname.endsWith('.css'));
  if (isCodeAsset) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(req) || await cache.match(url.pathname);
        const fetchPromise = fetch(req).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            cache.put(req, networkResponse.clone());
          }
          return networkResponse;
        }).catch(() => cached || new Response('', { status: 503, statusText: 'Offline' }));
        return cached || fetchPromise;
      })
    );
    return;
  }

  // 2. Cache-First for versioned immutable fonts & vendor libraries (avoids multi-MB background refetches)
  const isImmutableAsset = (url.pathname.startsWith('/assets/fonts/') && !url.pathname.endsWith('.css')) || url.pathname.startsWith('/assets/vendor/');

  // 3. Stale-While-Revalidate for static sub-assets (images, media, avatars)
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cachedResponse = await cache.match(req);
      if (isImmutableAsset && cachedResponse) {
        return cachedResponse;
      }

      const fetchPromise = fetch(req)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            cache.put(req, networkResponse.clone());
          }
          return networkResponse;
        })
        .catch(async () => {
          return cachedResponse || new Response('', { status: 408, statusText: 'Offline' });
        });

      return cachedResponse || fetchPromise;
    })
  );
});
