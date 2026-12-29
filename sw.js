/*
 * Offline app-shell cache for G easy canvas.
 *
 * Static files are pulled once at install time.  While offline the cached
 * shell opens normally; the canvas data and pictures live in IndexedDB, so no
 * network is needed for moving, cropping, annotating, exporting or local
 * folder saves.  Image generation and model discovery still go to the
 * network; those are cross-origin requests and this worker does not touch
 * them.
 *
 * Bump VERSION with version.js / version.json when the app files change.
 * The new worker waits for the user's "更新并刷新" button (SKIP_WAITING); the
 * page shows that prompt, not GitHub — GitHub Pages itself cannot notify a
 * page visitor.
 */
const VERSION = '1.12.0-web.6'
const CACHE_PREFIX = 'geasy-canvas-web-'
const CACHE = `${CACHE_PREFIX}${VERSION}`
const RELATIVE = [
  '',
  'index.html',
  'theme.css',
  'version.js',
  'app.js',
  'client.js',
  'db.js',
  'files.js',
  'host.js',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'guide.webp',
  'vendor/react.production.min.js',
  'vendor/react-dom.production.min.js',
]
const SCOPE = self.registration.scope
const PRECACHE = RELATIVE.map((path) => new URL(path, SCOPE).href)

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' }))),
    ),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE).map((key) => caches.delete(key)))
    await self.clients.claim()
  })())
})

self.addEventListener('message', (event) => {
  if (event.data !== null && typeof event.data === 'object' && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  let url
  try {
    url = new URL(request.url)
  } catch {
    return
  }
  if (url.origin !== self.location.origin) return
  // Always ask the network for the update manifest; a cached copy cannot
  // announce a newer version. host.js already sends cache: 'no-store'.
  if (url.pathname.endsWith('/version.json')) return

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cached = await caches.match(new URL('index.html', SCOPE).href)
      if (cached !== undefined) return cached
      return await fetch(request)
    })())
    return
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE)
    const cached = await cache.match(request, { ignoreSearch: true })
    if (cached !== undefined) return cached
    try {
      return await fetch(request)
    } catch {
      return new Response('离线中，无法读取这个资源。', {
        status: 503,
        statusText: 'Offline',
        headers: { 'content-type': 'text/plain; charset=utf-8' },
      })
    }
  })())
})
