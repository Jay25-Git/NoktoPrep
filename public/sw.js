/* NoktoPrep service worker: install support, an offline page, and push notifications. */
const CACHE = 'noktoprep-v3'
const OFFLINE = '/offline.html'
const BUSY = '/busy.html'
const PRECACHE = [OFFLINE, BUSY, '/icons/icon-192.png', '/icons/icon-512.png']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  )
})

// Pages always come from the network (your data is live); if you're offline, show the offline page.
// Built JS/CSS files are versioned, so they're safe to cache.
self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  // Local development: stay out of the way (the dev server restarts often, and code changes on every save).
  const dev = self.location.hostname === 'localhost' || self.location.hostname === '127.0.0.1'
  if (dev) return
  if (req.mode === 'navigate') {
    event.respondWith(navigate(req))
    return
  }
  if ((url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/'))) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone()
              caches.open(CACHE).then((c) => c.put(req, copy))
            }
            return res
          }),
      ),
    )
  }
})

// Pages: network first. If the host answers with a server error (cold start, timeout, deploy switching over),
// wait a moment and retry once; if it still fails, show our own "waking up" page that retries by itself,
// instead of the hosting provider's error page. No connection at all → offline page.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function navigate(req) {
  try {
    let res = await fetch(req)
    if (res.status >= 500) {
      await sleep(1200)
      res = await fetch(req)
    }
    if (res.status >= 500) return (await caches.match(BUSY)) || res
    return res
  } catch {
    return (await caches.match(OFFLINE)) || Response.error()
  }
}

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { title: 'NoktoPrep', body: event.data ? event.data.text() : '' }
  }
  const title = String(data.title || 'NoktoPrep').slice(0, 80)
  event.waitUntil(
    self.registration.showNotification(title, {
      body: String(data.body || '').slice(0, 200),
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: data.tag ? String(data.tag) : undefined,
      data: { url: typeof data.url === 'string' && data.url.startsWith('/') ? data.url : '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = (event.notification.data && event.notification.data.url) || '/'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      for (const w of wins) {
        if (new URL(w.url).origin === self.location.origin) {
          w.navigate(target).catch(() => {})
          return w.focus()
        }
      }
      return self.clients.openWindow(target)
    }),
  )
})
