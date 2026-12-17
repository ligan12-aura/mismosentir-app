// Deja la app abierta aunque no haya internet. Los datos los guarda la propia app.
const CACHE = 'mismosentir-1'
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin) return
  if (u.searchParams.has('code')) return // regreso desde Google
  const fijo = u.pathname.includes('/assets/') // nombres con hash: no cambian
  e.respondWith((async () => {
    const c = await caches.open(CACHE)
    if (fijo) { const g = await c.match(e.request); if (g) return g }
    try {
      const r = await fetch(e.request)
      if (r.ok) c.put(e.request, r.clone())
      return r
    } catch (err) {
      const g = await c.match(e.request, { ignoreSearch: true })
      if (g) return g
      throw err
    }
  })())
})
