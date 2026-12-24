/* Keeps the app itself on the phone. Farm data is never cached here: it lives in IndexedDB, per signed-in person. */
const SHELL = 'ps-shell-v1', ASSETS = 'ps-assets-v1';
self.addEventListener('install', (e) => { e.waitUntil(caches.open(SHELL).then((c) => c.addAll(['/app', '/icons/icon.svg', '/icons/icon-192.png', '/manifest.webmanifest'])).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== SHELL && x !== ASSETS).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  if (u.pathname.startsWith('/_next/static/') || u.pathname.startsWith('/icons/')) {
    e.respondWith(caches.open(ASSETS).then(async (c) => (await c.match(e.request)) ?? fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; }))); return;
  }
  // Every /app address is the same page, so one saved copy opens any screen without internet.
  if (e.request.mode === 'navigate' && (u.pathname === '/app' || u.pathname.startsWith('/app/'))) {
    e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(SHELL).then((c) => c.put('/app', copy))); } return r; }).catch(() => caches.match('/app')));
  }
});
self.addEventListener('push', (e) => { let d = {}; try { d = e.data.json(); } catch { /* plain ping */ } e.waitUntil(self.registration.showNotification(d.title || 'PoultrySaathi', { body: d.body || '', icon: '/icons/icon-192.png', data: { link: d.link || '/app/notifications' } })); });
self.addEventListener('notificationclick', (e) => { e.notification.close(); const link = String(e.notification.data?.link || '/app'); e.waitUntil(self.clients.openWindow(link.startsWith('/app') ? link : '/app')); });
