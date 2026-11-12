// Only a public offline document is cached. APIs, photos, messages, video and
// authenticated pages always use the network and are never stored here.
const OFFLINE_CACHE = 'nittany-leasing-offline-v1'
const OFFLINE_URL = '/offline.html'

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(OFFLINE_CACHE).then(async (cache) => {
    await cache.add(new Request(OFFLINE_URL, { cache: 'reload' }))
    await self.skipWaiting()
  }))
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(names.filter((name) => name.startsWith('nittany-leasing-offline-') && name !== OFFLINE_CACHE).map((name) => caches.delete(name)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || event.request.mode !== 'navigate' ||
      url.origin !== self.location.origin || /^\/api(?:\/|$)/.test(url.pathname)) return
  event.respondWith(fetch(event.request).catch(async () => {
    const cache = await caches.open(OFFLINE_CACHE)
    return (await cache.match(OFFLINE_URL)) || Response.error()
  }))
})
