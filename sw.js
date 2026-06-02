const CACHE_NAME = 'tulipes-cache-v1';
const FALLBACK_RESPONSE = new Response('Service unavailable', {
  status: 503,
  statusText: 'Service Unavailable',
  headers: {
    'Content-Type': 'text/plain'
  }
});

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(['/']))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
    ))
    .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;

  if (request.method !== 'GET') {
    return;
  }

  if (request.url.startsWith('chrome-extension://') || request.url.startsWith('about:') || request.url.startsWith('blob:') || request.url.startsWith('filesystem:')) {
    return;
  }

  let url;
  try {
    url = new URL(request.url);
  } catch (err) {
    return;
  }

  if (!['http:', 'https:'].includes(url.protocol)) {
    return;
  }

  if (url.origin !== self.location.origin) {
    return;
  }

  event.respondWith((async () => {
    try {
      const cached = await caches.match(request);
      if (cached) {
        return cached;
      }

      const response = await fetch(request);
      if (!response || response.status !== 200 || response.type !== 'basic') {
        return response;
      }

      const responseClone = response.clone();
      caches.open(CACHE_NAME)
        .then(cache => cache.put(request, responseClone))
        .catch(() => {});

      return response;
    } catch (err) {
      const fallback = await caches.match('/');
      return fallback || FALLBACK_RESPONSE;
    }
  })());
});
