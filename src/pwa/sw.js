// {{produto}} — Service Worker
// Permite instalar como app e funcionar offline parcialmente

const CACHE_NAME = '{{arquivo}}-static-v20261227-2';
const CACHE_STATIC = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon.svg',
  '/icon-192.png',
  '/icon-512.png',
  '{{simbolo}}',
  '/capa.jpg',
];

// Instalar — salvar arquivos estáticos no cache
self.addEventListener('install', (e) => {
  console.log('[SW] Instalando a {{produto}}...');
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
  console.log('[SW] {{produto}} ativa.');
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
      if (res && res.status === 200 && !req.headers.has('range')) { const copia = res.clone(); caches.open(CACHE_NAME).then((cache) => cache.put(req, copia)); }
      return res;
    }).catch(() => caches.match(req))
  );
});

// Push notifications (para o futuro)
self.addEventListener('push', (e) => {
  if (!e.data) return;
  const data = e.data.json();
  self.registration.showNotification(data.title || '{{produto}}', {
    body: data.body || 'Nova notificação da {{produto}}',
    icon: '/icon-192.png',
    badge: '/badge-96.png',
    data: { url: data.url || '/' },
  });
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(clients.openWindow(e.notification.data.url || '/'));
});
