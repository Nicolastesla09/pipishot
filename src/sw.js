// The service worker: the game opens and plays without a network. build.js writes the list of files,
// each with a short hash of its bytes, over the empty one below.
const FILES = { scenes: {}, static: {}, sound: {}, voices: {} }
const PAGE = 'pipi-page' // the one page, under '/'
const HELD = 'pipi-files' // pictures, icons and the manifest, each under its path and hash
const VOICES = 'pipi-voices' // on-demand voice audio cache (never bulk-downloaded by fill)
const WAIT = 4000 // a network slower than this and the held page opens instead

// Path to cache key. A changed file has another hash, so another key; an unchanged one is kept over releases.
const keys = new Map()
for (const [name, hash] of Object.entries(FILES.scenes)) keys.set('/scenes/' + name, '/scenes/' + name + '?h=' + hash)
for (const [path, hash] of Object.entries(FILES.static)) keys.set(path, path + '?h=' + hash)
for (const [name, hash] of Object.entries(FILES.sound || {})) keys.set('/sound/' + name, '/sound/' + name + '?h=' + hash)

// Only a whole answer from our own server is worth keeping. The type is checked too: some hosts answer
// a missing file with the page and a 200.
const good = (res, type) => !!res && res.ok && res.type === 'basic' && !res.redirected &&
  (res.headers.get('content-type') || '').startsWith(type)
const typeOf = (path) => path.endsWith('.webp') || path.endsWith('.png') ? 'image/' : path.endsWith('.mp3') ? 'audio/' : 'application/'

// A full disk (or no storage at all) is not an error here: the game goes on from the network.
async function keep(cache, key, res) {
  try {
    await (await caches.open(cache)).put(key, res)
    return true
  } catch {
    return false
  }
}
async function held(cache, key) {
  try {
    return await (await caches.open(cache)).match(key, { ignoreVary: true })
  } catch {}
}
// 'no-cache' asks the server even if the browser holds a copy, so an old picture is never filed under a new hash.
async function fetchFile(path) {
  const res = await fetch(path, { cache: 'no-cache' })
  const stored = good(res, typeOf(path)) && (await keep(HELD, keys.get(path), res.clone()))
  return { res, stored }
}

async function page(event) {
  const network = fetch(event.request).then(async (res) => {
    if (good(res, 'text/html')) await keep(PAGE, '/', res.clone())
    return res
  })
  event.waitUntil(network.catch(() => {})) // a late answer still refreshes the held page
  let timer
  const slow = new Promise((done) => (timer = setTimeout(done, WAIT)))
  try {
    const res = await Promise.race([network, slow])
    if (res && res.status < 500) return res
    return (await held(PAGE, '/')) || (await network)
  } catch (error) {
    const old = await held(PAGE, '/')
    if (old) return old
    throw error
  } finally {
    clearTimeout(timer)
  }
}

async function file(path) {
  return (await held(HELD, keys.get(path))) || (await fetchFile(path)).res
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  // The API, score links and score pictures are always the server's.
  if (url.pathname.startsWith('/api/') || url.pathname === '/s' || url.pathname === '/score-card') return
  // Voice packs are cached strictly on demand (never auto-fetched across all 6 languages by fill()).
  if (url.pathname.startsWith('/voices/')) {
    event.respondWith((async () => {
      const hit = await held(VOICES, url.pathname)
      if (hit) return hit
      const res = await fetch(event.request)
      const okType = url.pathname.endsWith('.json') ? 'application/json' : 'audio/'
      if (good(res, okType)) await keep(VOICES, url.pathname, res.clone())
      return res
    })())
    return
  }
  if (request.mode === 'navigate') {
    if (url.pathname === '/' || url.pathname === '/index.html') event.respondWith(page(event))
  } else if (keys.has(url.pathname)) event.respondWith(file(url.pathname))
})

// Taking over at once is safe: pages come from the network first, so a new worker never pins an old page,
// and pictures are filed by hash, so it cannot hand a page one from another release.
self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil((async () => {
    const res = await fetch('/', { cache: 'no-cache' })
    if (good(res, 'text/html')) await keep(PAGE, '/', res)
    // An icon that fails is fetched again when asked for; it must not stop the install.
    await Promise.allSettled(Object.keys(FILES.static).map(async (path) =>
      (await held(HELD, keys.get(path))) || fetchFile(path)))
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    await self.clients.claim()
    try {
      const cache = await caches.open(HELD)
      const wanted = new Set([...keys.values()].map((key) => new URL(key, self.location.origin).href))
      for (const request of await cache.keys()) if (!wanted.has(request.url)) await cache.delete(request)
    } catch {}
  })())
})

// The installed game asks for every picture not yet held, two at a time. The first one that cannot be
// had or kept (offline, disk full) ends it; the next launch carries on.
let filling
function fill() {
  const queue = [...Object.keys(FILES.scenes).map((name) => '/scenes/' + name), ...Object.keys(FILES.sound || {}).map((name) => '/sound/' + name)]
  let stop = false
  const one = async () => {
    while (!stop && queue.length) {
      const path = queue.shift()
      if (await held(HELD, keys.get(path))) continue
      try {
        stop = !(await fetchFile(path)).stored
      } catch {
        stop = true
      }
    }
  }
  return Promise.all([one(), one()])
}
self.addEventListener('message', (event) => {
  if (event.data?.type !== 'fill') return
  filling ||= fill().finally(() => (filling = null))
  event.waitUntil(filling)
})
