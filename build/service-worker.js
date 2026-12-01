const scope = new URL(self.registration.scope)
const prefix = 'grout-offline:' + scope.pathname + ':'
const version = prefix + RELEASE
const shell = new URL('index.html', scope).href
const files = new Map(FILES.map(file => [new URL(file.path, scope).href, file]))
let filling

async function checkedFetch(url, file) {
  // Static hosts such as Pages redirect index.html to the directory URL.
  const requestURL = url === shell ? scope.href : url
  for (const cache of ['default', 'reload']) {
    const response = await fetch(requestURL, { cache, redirect: 'error' })
    if (!response.ok) throw new Error('Missing ' + file.path)
    const reader = response.clone().body?.getReader()
    if (!reader) throw new Error('Empty ' + file.path)
    const buffer = new Uint8Array(file.bytes)
    let used = 0
    let sizeMatches = true
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      if (value.byteLength > buffer.length - used) {
        // Cancelling one tee branch can wait for the other branch.
        void reader.cancel().catch(() => {})
        sizeMatches = false
        break
      }
      buffer.set(value, used)
      used += value.byteLength
    }
    if (!sizeMatches || used !== buffer.length) {
      void response.body?.cancel().catch(() => {})
      continue
    }
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', buffer))
    const hex = Array.from(hash, byte => byte.toString(16).padStart(2, '0')).join('')
    if (hex === file.digest) return response
    void response.body?.cancel().catch(() => {})
  }
  throw new Error('Wrong release for ' + file.path)
}

async function cacheStatus() {
  const cache = await caches.open(version)
  const entries = await Promise.all([...files.keys()].map(url => cache.match(url)))
  return { cached: entries.filter(Boolean).length, total: files.size,
    bytes: FILES.reduce((size, file) => size + file.bytes, 0) }
}

function fillCache() {
  if (filling) return filling
  filling = (async () => {
    const cache = await caches.open(version)
    const missing = await Promise.all([...files].map(async ([url, file]) =>
      await cache.match(url) ? undefined : [url, await checkedFetch(url, file)]))
    const settled = await Promise.allSettled(missing.filter(Boolean).map(([url, response]) => cache.put(url, response)))
    if (settled.some(result => result.status === 'rejected')) throw new Error('Could not store the offline pack')
    return cacheStatus()
  })().finally(() => { filling = undefined })
  return filling
}

self.addEventListener('install', event => {
  event.waitUntil(fillCache().catch(async error => {
    await caches.delete(version)
    throw error
  }))
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter(key => key.startsWith(prefix) && key !== version)
    // The previous release covers lazy imports in tabs already playing on update.
    await Promise.all(old.slice(0, -1).map(key => caches.delete(key)))
    await self.clients.claim()
  })())
})

self.addEventListener('message', event => {
  const port = event.ports[0]
  if (event.data === 'APPLY_UPDATE') event.waitUntil(self.skipWaiting())
  if (!port) return
  if (event.data === 'STATUS' || event.data === 'REPAIR') {
    event.waitUntil((event.data === 'REPAIR' ? fillCache() : cacheStatus())
      .then(status => port.postMessage(status), () => port.postMessage({ error: true })))
  }
})

self.addEventListener('fetch', event => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return
  const key = url.origin + url.pathname
  const file = files.get(key)
  if (request.mode === 'navigate' && (key === scope.href || key === shell)) {
    event.respondWith((async () => {
      const cache = await caches.open(version)
      return await cache.match(shell) ?? await fetch(request).catch(() =>
        new Response('Grout Nagar needs an online visit to restore the offline files.', {
          status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        }))
    })())
  } else if (file) {
    event.respondWith((async () => {
      const cache = await caches.open(version)
      const cached = await cache.match(key)
      if (cached) return cached
      const response = await checkedFetch(key, file)
      try { await cache.put(key, response.clone()) } catch { /* online play still works */ }
      return response
    })())
  } else if (url.pathname.startsWith(scope.pathname + 'assets/') && /-[\w-]+\.(?:js|css|woff2)$/.test(url.pathname)) {
    event.respondWith((async () => {
      const variants = (await caches.keys()).filter(name => name.startsWith(prefix) && name !== version)
      for (const cacheName of variants.reverse()) {
        const cached = await caches.match(key, { cacheName })
        if (cached) return cached
      }
      return fetch(request)
    })())
  }
})
