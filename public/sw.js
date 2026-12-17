// Deja la app abierta aunque no haya internet. Los datos los guarda la propia app.
const CACHE = 'mismosentir-1'
const ESPERA = 4000 // con mala señal, se abre lo guardado
const espera = ms => new Promise(r => setTimeout(r, ms))
self.addEventListener('install', e => {
  self.skipWaiting()
  e.waitUntil(caches.open(CACHE).then(c => c.add('./')).catch(() => {}))
})
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))
// En la primera visita la página carga antes que este archivo: avisa qué descargó para guardarlo también.
self.addEventListener('message', e => {
  const urls = e.data?.guardar
  if (!Array.isArray(urls)) return
  e.waitUntil((async () => {
    const c = await caches.open(CACHE)
    await Promise.all(urls.map(async u => { if (!await c.match(u)) await c.add(u).catch(() => {}) }))
  })())
})
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin) return
  if (u.searchParams.has('code')) return // regreso desde Google
  const fijo = u.pathname.includes('/assets/') // nombres con hash: no cambian
  e.respondWith((async () => {
    const c = await caches.open(CACHE)
    const g = await c.match(e.request, { ignoreSearch: !fijo })
    if (fijo && g) return g
    const red = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r })
    if (!g) return red
    return Promise.race([red, espera(ESPERA).then(() => g)]).catch(() => g)
  })())
})
