// Vortex AI — Service Worker
// Permite instalar como app e funcionar offline parcialmente

const CACHE_NAME = 'vortex-static-v20261223-1';
const CACHE_STATIC = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon.svg',
  '/icon-192.png',
  '/icon-512.png',
];

// Instalar — salvar arquivos estáticos no cache
self.addEventListener('install', (e) => {
  console.log('[SW] Instalando Vortex PWA...');
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(CACHE_STATIC).catch(() => {
        console.log('[SW] Alguns arquivos não foram cacheados');
      });
    })
  );
  self.skipWaiting();
});

// Ativar — limpar caches antigos
self.addEventListener('activate', (e) => {
  console.log('[SW] Vortex PWA ativo!');
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

// Fetch — nunca cachear APIs, autenticação ou respostas privadas.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin ||
      /(^\/api(?:\/|$))|(^\/auth(?:\/|$))|(\.(json)$)/i.test(url.pathname) && url.pathname !== '/manifest.json') {
    return;
  }

  if (req.destination === 'document') {
    e.respondWith(
      fetch(req).then((res) => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', clone));
        }
        return res;
      }).catch(async () => (await caches.match('/index.html')) || (await caches.match('/')))
    );
    return;
  }

  e.respondWith(
    fetch(req).then((res) => {
      if (res && res.ok) caches.open(CACHE_NAME).then((cache) => cache.put(req, res.clone()));
      return res;
    }).catch(() => caches.match(req))
  );
});

// Push notifications (para o futuro)
self.addEventListener('push', (e) => {
  if (!e.data) return;
  const data = e.data.json();
  self.registration.showNotification(data.title || 'Vortex AI', {
    body: data.body || 'Nova notificação do Vortex',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    data: { url: data.url || '/' },
  });
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(clients.openWindow(e.notification.data.url || '/'));
});
