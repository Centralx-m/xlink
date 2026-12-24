// XLink service worker — static asset cache and push notifications.
const CACHE_NAME = 'xlink-static-v4';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/login.html',
  '/register.html',
  '/manifest.json',
  '/theme-colors.css',
  '/css/style.css',
  '/css/components/auth.css',
  '/css/components/chat.css',
  '/css/components/footer.css',
  '/css/components/header.css',
  '/css/components/profile.css',
  '/css/components/settings.css',
  '/css/components/sidebar.css',
  '/css/themes/taagc-theme.css',
  '/xlink-mark.svg',
  '/xlink-eagle.svg',
  '/components/header.html',
  '/components/sidebar.html',
  '/components/main-content.html',
  '/components/footer.html',
  '/components/bottom-nav.html',
  '/components/dashboard.html',
  '/components/profile.html',
  '/components/chat-view.html',
  '/components/group-management.html',
  '/components/call.html',
  '/js/app.js',
  '/js/auth.js',
  '/js/chat.js',
  '/js/calls.js',
  '/js/notifications.js',
  '/js/profile.js',
  '/js/social.js',
  '/js/social-feed.js',
  '/js/encryption.js',
  '/js/modules/auth.js',
  '/js/modules/navigation.js',
  '/js/modules/post.js',
  '/js/modules/sidebar.js',
  '/js/firebase/config.js'
];
const STATIC_PATHS = new Set(STATIC_ASSETS);

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(names => Promise.all(
        names.filter(name => name.startsWith('xlink-') && name !== CACHE_NAME)
          .map(name => caches.delete(name))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Always prefer fresh HTML so deployments and authentication screens update.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      }).catch(async () => {
        return (await caches.match(request)) ||
          (await caches.match(url.pathname)) ||
          (await caches.match('/index.html')) ||
          new Response('You are offline. Reconnect and try again.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' }
          });
      })
    );
    return;
  }

  // Cache only known application assets. Never cache user-specific/API responses.
  if (!STATIC_PATHS.has(url.pathname)) return;
  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached;
      return fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});

self.addEventListener('push', event => {
  let data = { title: 'XLink', body: 'You have a new notification.' };
  try {
    if (event.data) {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') data = { ...data, ...parsed };
    }
  } catch (error) {
    console.warn('XLink push payload could not be parsed.', error);
  }

  const options = {
    body: data.body || 'You have a new notification.',
    icon: data.icon || '/xlink-mark.svg',
    badge: '/xlink-mark.svg',
    data: { url: data.url || '/', ...(data.data || {}) },
    tag: data.data?.chatId || data.tag || 'xlink-notification',
    renotify: Boolean(data.renotify),
    requireInteraction: Boolean(data.requireInteraction)
  };

  event.waitUntil(
    self.registration.showNotification(data.title || 'XLink', options)
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  if (event.action === 'close') return;

  event.waitUntil((async () => {
    let target = new URL(event.notification.data?.url || '/', self.location.origin);
    if (target.origin !== self.location.origin) target = new URL('/', self.location.origin);

    const windows = await self.clients.matchAll({
      type: 'window',
      includeUncontrolled: true
    });
    for (const client of windows) {
      if ('focus' in client) {
        if (client.url !== target.href && 'navigate' in client) {
          await client.navigate(target.href);
        }
        return client.focus();
      }
    }
    return self.clients.openWindow(target.href);
  })());
});

self.addEventListener('message', event => {
  if (event.data?.type === 'skipWaiting') self.skipWaiting();
});
