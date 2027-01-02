// The service worker: the game opens and plays without a network. build.js writes the list of files,
// each with a short hash of its bytes, over the empty one below.
const FILES = {"scenes":{"dancer-0.webp":"ced541dd4d24","dancer-1.webp":"0527f9287629","dancer-2.webp":"ccadf409e42e","ghost-far.webp":"d1eeebba5aab","ghost-lunge.webp":"a09174dc8b5b","ghost-lunge2.webp":"2acfd7f0a176","ghost-lunge3.webp":"aa72e5d68efb","ghost-near.webp":"2fd6e8b69d7f","man-0.webp":"85395de01f94","man-1.webp":"14efa6e78fc0","man-10.webp":"5ef81959a487","man-11.webp":"4fef7ddc223a","man-12.webp":"baf3f9a0878e","man-13.webp":"e4b700ce2b2e","man-14.webp":"c93bb4061655","man-15.webp":"a7fc6e19b8a6","man-2.webp":"cb5f62d5d27f","man-3.webp":"d6f5fed37dc3","man-4.webp":"f4a9d3abc861","man-5.webp":"b4e43cd621ec","man-6.webp":"3a2ccf2eb3fd","man-7.webp":"7da897f470e4","man-8.webp":"67e71d3c9fdc","man-9.webp":"9a9f677135aa","roach-close.webp":"6dc7f97d9aa0","room-12.webp":"8e574fee8dac","room-14.webp":"4e9a76bb6cee","room-16.webp":"a03298e66313","room-19.webp":"0179d72db74b","room-37.webp":"670fcdaf2e79","room-40.webp":"b2d8bfa7e840","room-43.webp":"b29df7910e9b","room-44.webp":"c483ca3dfa75","room-45.webp":"e7f3a689cee2","room-46.webp":"152d2e67e081","room-47.webp":"6e8b048d1dae","room-48.webp":"3f9f79fcb51d","room-49.webp":"ecbd809b8102","room-5.webp":"e2cfecdd91bd","room-50.webp":"92a541ff35f5","room-51.webp":"6249dfef1e83","room-52.webp":"d1d960d7be61","room-53.webp":"497d7fc2b103","room-54.webp":"ba2ba6a9b1a7","room-55.webp":"b3e15d027d81","room-56.webp":"e0aef86669e6","room-57.webp":"91cb288d8c7b","room-58.webp":"4b61b90c39fb","room-59.webp":"0f144c90759e","room-6.webp":"d414fa46c7f3","room-60.webp":"27f1fc068f42","room-61.webp":"de01e9d18097","room-62.webp":"ded385a0362d","room-63.webp":"12f325776b44","room-64.webp":"8c11c7f4ad95","room-65.webp":"c3ddcb4734d1","room-66.webp":"f3108ff6a46a","room-67.webp":"ffc237ca8de5","room-68.webp":"f3d1b77c108d","room-69.webp":"e8b501436cbe","room-70.webp":"b0c519e8c149","room-71.webp":"056aac68660f","room-72.webp":"369975ee694a","room-73.webp":"a4be5eb7ef42","room-74.webp":"63d7294aa6a7","room-75.webp":"4dfbd4fab00c","room-76.webp":"da5d685803b2","room-77.webp":"9b79bd7e0393","room-78.webp":"7448029f0fa0","room-79.webp":"cc252e5c2a4d","room-8.webp":"1e48f3873274","room-80.webp":"08cbc7abcb70","room-81.webp":"93aadcb451ec","room-82.webp":"59204c8c0984","room-83.webp":"f3c16803b9ef","room-84.webp":"b710b1946499","room-85.webp":"536f95bf97fa","room-86.webp":"dbb8b4ee5428","room-87.webp":"ce9c982cccb6","room-88.webp":"4303d96bbe0e","room-89.webp":"c4c45ce2c4b0","room-90.webp":"86e8ef76abba","room-91.webp":"421a55802f34","room-92.webp":"9e98dec06558","room-93.webp":"9e22cb0278e7","room-94.webp":"590502302a26","scare-arm.webp":"e6ba3004bbf9","scare-crawl.webp":"1c6411686e5b","scare-crawl2.webp":"1f17b112ee3b","scare-doll.webp":"1e6d7148f8c1","scare-doll2.webp":"3a21f62531f5","scare-door.webp":"ce6dd3f3a892","scare-door2.webp":"509d6e1f760b","scare-dummy.webp":"30fbc1a4f2a8","scare-dummy2.webp":"b2a1056b0d16","scare-hand.webp":"aecdea0e2f5a","scare-rocker.webp":"8d599632d8b3","scare-rocker2.webp":"e3bc7a23d932","scare-tall.webp":"1879f2f27328","scare-tall2.webp":"863c07a09c2e","snake-peek.webp":"3ccabf23cdcb","wc-10.webp":"4bc3abf56bc0","wc-11.webp":"77eeef17ff62","wc-12.webp":"a38a2bfa9ac0","wc-13.webp":"802635a605e6","wc-3.webp":"f431ed9aafeb","wc-4.webp":"29e141ca6916","wc-5.webp":"dd96b18b5a29","wc-6.webp":"3c58e92e20ab","wc-7.webp":"14f4414fc795","wc-8.webp":"0264ffc5ee78","wc-9.webp":"f8ec5e96c9c8","cauldron-back.webp":"aa8ff395d12f","cauldron-front.webp":"4179078896cb","cornucopia-back.webp":"22c031d55b6c","cornucopia-front.webp":"5b8734b63858","eggurinal-back.webp":"2ead0fd52ea1","eggurinal-front.webp":"0443a4d2b9ce","gargoyle-back.webp":"208244c3326b","gargoyle-front.webp":"89e0d9b0eab4","gramophone-back.webp":"c808fd2b0c33","gramophone-front.webp":"e040fbef47b8","haybale-back.webp":"c22167fa42ff","haybale-front.webp":"403ee02878de","hoodurinal-back.webp":"8634c89e79e4","hoodurinal-front.webp":"9f44a6ef2519","ice-back.webp":"1fa6817185cc","ice-front.webp":"8ad3b01be89e","nautilus-back.webp":"cec4be8ebe6f","nautilus-front.webp":"551abaf35748","tallurinal-back.webp":"04f60f751f4b","tallurinal-front.webp":"2ebd89f481f4","treetrunk-back.webp":"4719bb070f32","treetrunk-front.webp":"d39e570eb05b","trough-back.webp":"eff30b912d2d","trough-front.webp":"085528336c3c","tyre-back.webp":"a3b6ca6871bc","tyre-front.webp":"8f5c1e4acc7a","waterfall-back.webp":"87acf9fd323d","waterfall-front.webp":"7cb3dd2f19d8","well-back.webp":"0ceacdb86a6b","well-front.webp":"36035423765f","toilet-bamboo.webp":"43a08136b5fe","toilet-bonepit.webp":"e84b46b29348","toilet-brick.webp":"c962e520914a","toilet-closestool.webp":"755924afd23c","toilet-eggshell.webp":"056bc984556f","toilet-glyph.webp":"e99c5666f639","toilet-kawaya.webp":"53346a11e249","toilet-lacquer.webp":"9e3ffa92ec6c","toilet-limestone.webp":"daf52f8d7626","toilet-medieval.webp":"fbeade397966","toilet-outhouse.webp":"7faf50ee166a","toilet-roman.webp":"70f69566ac82","toilet-stone.webp":"d893aa0f2855","toilet-victorian.webp":"936ea9527ca5"},"static":{"/icons/apple-touch-icon.png":"2bcfce953eb0","/icons/icon-192.png":"765612c071d8","/icons/icon-512.png":"39905cf3891a","/icons/maskable-512.png":"d85fe90067dc","/manifest.webmanifest":"33a7266ddf05"},"sound":{"ghost-lunge.mp3":"7f2686f07ae6","ghost-near.mp3":"c36a31e0a7f9","horror-bed.mp3":"d0dae1ee24f8","scare-box.mp3":"57690a1bab44","scare-breath.mp3":"26e23cf8f3e8","scare-crack.mp3":"b094af1949d8","scare-creak.mp3":"7b095c4bd74d","scare-heart.mp3":"e40e9d9cb707","scare-knock.mp3":"e5097e9ae6cb","scare-laugh.mp3":"7cfe7382f0ef","scare-scratch.mp3":"46fa794d1ad7","scare-scream.mp3":"f996aff4ff19","scare-whisper.mp3":"94eca0394a23"},"voices":{}}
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
