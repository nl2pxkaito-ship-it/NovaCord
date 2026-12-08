const CACHE_PREFIX = 'novacord-shell-'
const CACHE_NAME = `${CACHE_PREFIX}v3`
const APP_SHELL = ['/', '/index.html', '/manifest.webmanifest', '/novacord-logo.webp']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      ))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return
  const url = new URL(event.request.url)
  if (url.origin !== self.location.origin
    || url.pathname.startsWith('/api/')
    || url.pathname.startsWith('/download/')) return

  if (url.pathname === '/version.json') {
    event.respondWith(fetch(event.request, { cache: 'no-store' }))
    return
  }

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request, { cache: 'no-store' })
        .then((response) => {
          if (response.ok) {
            const copy = response.clone()
            event.waitUntil(
              caches.open(CACHE_NAME)
                .then((cache) => cache.put('/', copy))
                .catch((error) => console.warn('Impossible de mettre NovaCord hors ligne.', error)),
            )
          }
          return response
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME)
          const cached = await cache.match('/')
          return cached ?? new Response(null, {
            status: 503,
            statusText: 'Service Unavailable',
          })
        })
    )
    return
  }

  event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response.ok && response.status === 200) {
          const copy = response.clone()
            event.waitUntil(
              caches.open(CACHE_NAME)
                .then((cache) => cache.put(event.request, copy))
                .catch((error) => console.warn('Impossible de mettre en cache une ressource NovaCord.', error)),
            )
        }
        return response
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME)
          const cached = await cache.match(event.request)
          return cached ?? new Response(null, {
            status: 503,
            statusText: 'Service Unavailable',
          })
        }),
  )
})
