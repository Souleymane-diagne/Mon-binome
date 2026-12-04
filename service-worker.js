const CACHE_NAME = 'etudia-v3.0.0';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css?v=3.0.0',
  './js/app.js?v=3.0.0',
  './js/storage.js?v=3.0.0',
  './js/audio.js?v=3.0.0',
  './js/notifications.js?v=3.0.0',
  './js/prayers.js?v=3.0.0',
  './js/courses.js?v=3.0.0',
  './js/tasks.js?v=3.0.0',
  './js/auth.js?v=3.0.0',
  './js/admin.js?v=3.0.0',
  './js/ai.js?v=3.0.0',
  './images/logo-etudia.svg',
  './images/logo-etudia-dark.svg',
  './images/robot-hero-full.png',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        ASSETS_TO_CACHE.map((url) =>
          cache.add(url).catch((err) => console.warn(`[SW] Could not cache: ${url}`, err))
        )
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.map((key) => (key !== CACHE_NAME ? caches.delete(key) : null))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith('http') || event.request.url.includes('/api/')) {
    return;
  }

  if (event.request.url.includes('api.aladhan.com')) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          return response;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const clone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return networkResponse;
      })
      .catch(() => caches.match(event.request))
  );
});

self.addEventListener('push', (event) => {
  let data = {
    title: 'ETUD\'IA',
    body: 'Rappel important pour vos études, révisions et prières.',
    icon: './icons/icon-192.png',
    badge: './icons/icon-192.png',
    tag: 'etudia-notification',
    data: {}
  };

  if (event.data) {
    try { data = { ...data, ...event.data.json() }; } catch (e) { data.body = event.data.text(); }
  }

  event.waitUntil(self.registration.showNotification(data.title, {
    body: data.body,
    icon: data.icon || './icons/icon-192.png',
    badge: data.badge || './icons/icon-192.png',
    vibrate: [200, 100, 200, 100, 200],
    tag: data.tag || 'general-reminder',
    renotify: true,
    requireInteraction: true,
    data: data.data || {},
    actions: [
      { action: 'open', title: 'Ouvrir ETUD\'IA' },
      { action: 'dismiss', title: 'Ignorer' }
    ]
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'dismiss') return;
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url && 'focus' in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow('./');
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SHOW_NOTIFICATION') {
    const { title, body, tag, data } = event.data;
    self.registration.showNotification(title, {
      body,
      icon: './icons/icon-192.png',
      badge: './icons/icon-192.png',
      tag: tag || 'foreground-alert',
      renotify: true,
      vibrate: [200, 100, 200],
      data: data || {},
      actions: [{ action: 'open', title: 'Voir les détails' }]
    });
  }
});
