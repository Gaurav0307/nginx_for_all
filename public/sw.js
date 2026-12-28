'use strict';

const CACHE_VERSION = 'nginx-for-all-v1.1.1';
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const API_CACHE = `${CACHE_VERSION}-api`;

const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/offline.html',
  '/manifest.json',
  '/styles.css?v=1.1.1',
  '/icons/icon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/maskable-512.png',
  '/icons/apple-touch-icon.png',
  '/js/utils.js?v=1.1.1',
  '/js/sandbox.js?v=1.1.1',
  '/js/studio.js?v=1.1.1',
  '/js/quiz.js?v=1.1.1',
  '/js/profile.js?v=1.1.1',
  '/js/app.js?v=1.1.1',
];

const API_ASSETS = [
  '/api/health',
  '/api/curriculum',
  '/api/lessons',
  '/api/glossary',
  '/api/cheatsheet',
  '/api/quizzes',
  '/api/projects',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const staticCache = await caches.open(STATIC_CACHE);
      await staticCache.addAll(STATIC_ASSETS);

      const apiCache = await caches.open(API_CACHE);
      await Promise.allSettled(
        API_ASSETS.map(async (url) => {
          const resp = await fetch(url, { cache: 'no-store' });
          if (resp.ok) {
            await apiCache.put(url, resp.clone());
          }
        })
      );

      // Also warm every individual lesson endpoint for 100% offline deep-linking
      try {
        const lessonsResp = await fetch('/api/lessons', { cache: 'no-store' });
        if (lessonsResp.ok) {
          const payload = await lessonsResp.json();
          const lessons = payload.lessons || [];
          await Promise.allSettled(
            lessons.map(async (lesson) => {
              const url = `/api/lessons/${lesson.slug}`;
              const r = await fetch(url, { cache: 'no-store' });
              if (r.ok) {
                await apiCache.put(url, r.clone());
              }
            })
          );
        }
      } catch {
        // Ignore individual warmup errors during install
      }
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key !== STATIC_CACHE && key !== API_CACHE)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

async function handleApiRequest(request) {
  const url = new URL(request.url);
  // Skip live search caching
  if (url.pathname === '/api/search') {
    try {
      return await fetch(request);
    } catch {
      return new Response(JSON.stringify({ query: '', total: 0, results: [], offline: true }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  const cache = await caches.open(API_CACHE);
  const cached = await cache.match(request, { ignoreSearch: false });

  const networkPromise = fetch(request)
    .then((resp) => {
      if (resp && resp.ok) {
        cache.put(request, resp.clone());
      }
      return resp;
    })
    .catch(() => null);

  if (cached) {
    // Stale-while-revalidate for snappy offline-first API responses
    networkPromise.catch(() => {});
    return cached;
  }

  const networkResp = await networkPromise;
  if (networkResp) return networkResp;

  return new Response(JSON.stringify({ error: 'Offline and not yet cached.' }), {
    status: 503,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function handleNavigationRequest(request) {
  try {
    const resp = await fetch(request);
    if (resp && resp.ok) {
      const cache = await caches.open(STATIC_CACHE);
      cache.put('/index.html', resp.clone());
    }
    return resp;
  } catch {
    const cache = await caches.open(STATIC_CACHE);
    return (await cache.match('/index.html')) || (await cache.match('/offline.html'));
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith('/api/')) {
    event.respondWith(handleApiRequest(request));
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigationRequest(request));
    return;
  }

  // Static assets: cache-first with background refresh
  event.respondWith(
    (async () => {
      const cache = await caches.open(STATIC_CACHE);
      const cached = await cache.match(request, { ignoreSearch: false });
      if (cached) return cached;
      try {
        const resp = await fetch(request);
        if (resp && resp.ok) {
          cache.put(request, resp.clone());
        }
        return resp;
      } catch {
        const fallback = await cache.match(request, { ignoreSearch: true });
        if (fallback) return fallback;
        return new Response('', { status: 504, statusText: 'Offline' });
      }
    })()
  );
});
