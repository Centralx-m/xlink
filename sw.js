// ============================================================
// sw.js
// Service Worker - TCHAT Push Notifications
// ============================================================

const CACHE_NAME = 'tchat-v2';
const STATIC_ASSETS = [
    '/',
    '/index.html',
    '/theme-colors.css',
    '/js/app.js',
    '/icon-192x192.png',
    '/icon-512x512.png'
];

// ─── Install ───
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => {
                console.log('📦 Caching assets');
                return cache.addAll(STATIC_ASSETS);
            })
            .then(() => self.skipWaiting())
    );
});

// ─── Activate ───
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((cacheNames) => {
                return Promise.all(
                    cacheNames.map((cacheName) => {
                        if (cacheName !== CACHE_NAME) {
                            console.log('🗑️ Removing old cache:', cacheName);
                            return caches.delete(cacheName);
                        }
                    })
                );
            })
            .then(() => self.clients.claim())
    );
});

// ─── Fetch ───
self.addEventListener('fetch', (event) => {
    event.respondWith(
        caches.match(event.request)
            .then((response) => {
                // Return cached version or fetch from network
                return response || fetch(event.request)
                    .then((networkResponse) => {
                        // Cache new responses
                        if (networkResponse && networkResponse.status === 200) {
                            const responseClone = networkResponse.clone();
                            caches.open(CACHE_NAME)
                                .then((cache) => {
                                    cache.put(event.request, responseClone);
                                });
                        }
                        return networkResponse;
                    })
                    .catch(() => {
                        // Offline fallback
                        return new Response('Offline', { status: 503 });
                    });
            })
    );
});

// ─── Push Notification ───
self.addEventListener('push', (event) => {
    let data = { title: 'TCHAT', body: 'New message', icon: '/icon-192x192.png' };
    
    try {
        if (event.data) {
            data = event.data.json();
        }
    } catch (error) {
        console.error('❌ Push data parse error:', error);
    }

    const options = {
        body: data.body || 'New message from TCHAT',
        icon: data.icon || '/icon-192x192.png',
        badge: '/icon-192x192.png',
        vibrate: [100, 50, 100],
        data: data.data || {},
        actions: [
            {
                action: 'open',
                title: 'Open',
                icon: '/icon-192x192.png'
            },
            {
                action: 'close',
                title: 'Dismiss',
                icon: '/icon-192x192.png'
            }
        ],
        requireInteraction: true,
        tag: data.data?.chatId || 'tchat',
        renotify: true
    };

    event.waitUntil(
        self.registration.showNotification(data.title || 'TCHAT', options)
    );
});

// ─── Notification Click ───
self.addEventListener('notificationclick', (event) => {
    event.notification.close();

    if (event.action === 'close') {
        return;
    }

    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true })
            .then((clientList) => {
                // If a window is already open, focus it
                for (const client of clientList) {
                    if (client.url === '/' && 'focus' in client) {
                        return client.focus();
                    }
                }
                // Otherwise open a new window
                return clients.openWindow('/');
            })
            .then((client) => {
                // Send data to the client
                if (client) {
                    client.postMessage({
                        type: 'notification-click',
                        data: event.notification.data
                    });
                }
            })
    );
});

// ─── Message from Client ───
self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'skipWaiting') {
        self.skipWaiting();
    }
});

console.log('📨 Service Worker loaded');
