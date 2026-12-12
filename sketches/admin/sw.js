// Service worker pentru Irish Pub Admin (scope /admin/): notificări push + pornire rapidă.
const CACHE = 'pub-admin-v3'
const SHELL = ['/admin/', '/admin/app.js', '/admin/admin.css', '/admin/manifest.webmanifest', '/admin/icons/icon-192.png', '/assets/config.js']

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})
// Rețea întâi (date mereu proaspete), cache doar când nu e internet.
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok && SHELL.includes(u.pathname)) { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)) }
    return r
  }).catch(() => caches.match(e.request).then((r) => r || caches.match('/admin/'))))
})

self.addEventListener('push', (event) => {
  let d = {}
  try { d = event.data ? event.data.json() : {} } catch { d = { title: 'Irish Pub', body: event.data?.text() } }
  event.waitUntil((async () => {
    await self.registration.showNotification(d.title || 'Irish Pub Admin', {
      body: d.body || '',
      icon: '/admin/icons/icon-192.png',
      badge: '/admin/icons/icon-192.png',
      tag: d.tag || 'pub',
      renotify: true,
      requireInteraction: !!(d.tag && d.tag.startsWith('res-')),
      data: { url: d.url || '/admin/' },
      vibrate: [200, 100, 200],
    })
    const cl = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    cl.forEach((c) => c.postMessage({ type: 'push', data: d }))
    if (navigator.setAppBadge) navigator.setAppBadge().catch(() => {})
  })())
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(event.notification.data?.url || '/admin/', location.origin).href
  event.waitUntil((async () => {
    const cl = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const c of cl) {
      if (c.url.includes('/admin')) { await c.focus(); c.postMessage({ type: 'open', url }); return }
    }
    return self.clients.openWindow(url)
  })())
})
