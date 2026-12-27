// The installable app without a browser: the manifest and its pictures, the file list build.js writes
// into the service worker, and the worker itself run against a pretend network and cache.
import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CARD_PATH, PREVIEW_CARD_PATH } from '../src/scorelink.js'

const root = fileURLToPath(new URL('..', import.meta.url))
const manifest = JSON.parse(readFileSync(root + 'src/manifest.json'))
const file = (src) => readFileSync(root + 'art' + src)
const pngSize = (bytes) => bytes.readUInt32BE(16) + 'x' + bytes.readUInt32BE(20)
// The three ways a WebP states its size.
const webpSize = (b) => {
  const kind = b.toString('ascii', 12, 16)
  if (kind === 'VP8 ') return (b.readUInt16LE(26) & 0x3fff) + 'x' + (b.readUInt16LE(28) & 0x3fff)
  if (kind === 'VP8X') return b.readUIntLE(24, 3) + 1 + 'x' + (b.readUIntLE(27, 3) + 1)
  const bits = b.readUInt32LE(21)
  return (bits & 0x3fff) + 1 + 'x' + (((bits >> 14) & 0x3fff) + 1)
}

test('the manifest is complete and its pictures are what it says', () => {
  for (const key of ['name', 'short_name', 'description', 'id', 'start_url', 'scope']) assert.ok(manifest[key], key)
  assert.equal(manifest.display, 'standalone')
  assert.deepEqual([manifest.background_color, manifest.theme_color], ['#0e1116', '#0e1116'])
  for (const icon of manifest.icons) assert.equal(pngSize(file(icon.src)), icon.sizes, icon.src)
  assert.ok(manifest.icons.some((i) => i.purpose === 'maskable' && i.sizes === '512x512'))
  for (const size of ['192x192', '512x512']) assert.ok(manifest.icons.some((i) => i.purpose === 'any' && i.sizes === size), size)
  assert.equal(pngSize(file('/icons/apple-touch-icon.png')), '180x180')
  assert.equal(file('/icons/apple-touch-icon.png')[25], 2, 'no transparency: iOS paints it black')
  for (const shot of manifest.screenshots) {
    assert.equal(webpSize(file(shot.src)), shot.sizes, shot.src)
    assert.ok(statSync(root + 'art' + shot.src).size < 250_000, shot.src)
    assert.ok(shot.label)
  }
  assert.deepEqual([...new Set(manifest.screenshots.map((s) => s.form_factor))].sort(), ['narrow', 'wide'])
})

let files
test('the build lists worker assets by content and publishes the versioned share card', () => {
  const out = mkdtempSync(join(tmpdir(), 'pipi-install-'))
  try {
    execFileSync('node', ['build.js'], { cwd: root, env: { ...process.env, OUT_DIR: out } })
    const worker = readFileSync(join(out, 'sw.js'), 'utf8')
    files = JSON.parse(worker.match(/^const FILES = (.*)$/m)[1])
    assert.deepEqual(Object.keys(files.scenes).sort(), readdirSync(join(out, 'scenes')).sort())
    assert.ok(Object.keys(files.scenes).length > 20)
    assert.deepEqual(Object.keys(files.static).sort(),
      ['/icons/apple-touch-icon.png', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/maskable-512.png', '/manifest.webmanifest'])
    for (const hash of [...Object.values(files.scenes), ...Object.values(files.static)]) assert.match(hash, /^[0-9a-f]{12}$/)
    for (const name of ['_headers', 'manifest.webmanifest', 'icons/icon-192.png', 'screenshots/portrait-1.webp']) assert.ok(statSync(join(out, name)).size, name)
    for (const path of [CARD_PATH, PREVIEW_CARD_PATH])
      assert.deepEqual(readFileSync(join(out, path)), file(CARD_PATH))
    const html = readFileSync(join(out, 'index.html'), 'utf8')
    assert.notEqual(PREVIEW_CARD_PATH, CARD_PATH)
    for (const attr of ['property="og:image"', 'property="og:image:secure_url"', 'name="twitter:image"'])
      assert.ok(html.includes(`${attr} content="https://pipishot.pages.dev${PREVIEW_CARD_PATH}"`), attr)
  } finally {
    rmSync(out, { recursive: true, force: true })
  }
})

const ORIGIN = 'https://pipi.test'
const answer = (body, type, extra = {}) => ({
  body, status: 200, ok: true, type: 'basic', redirected: false,
  headers: new Headers({ 'content-type': type }),
  clone() { return this },
  ...extra,
})
const typeFor = (path) => path === '/' ? 'text/html' : path.endsWith('.webp') ? 'image/webp' : path.endsWith('.png') ? 'image/png' : 'application/manifest+json'

// One browser: the caches outlive the workers, as they do over releases.
function browser() {
  const stores = new Map()
  const fetched = []
  const site = { online: true, slow: false, full: false, answers: {}, version: 1 }
  const absolute = (key) => new URL(key.url || key, ORIGIN).href
  const caches = {
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map())
      const store = stores.get(name)
      return {
        async put(key, res) {
          if (site.full) throw new Error('QuotaExceededError')
          store.set(absolute(key), res)
        },
        async match(key) { return store.get(absolute(key)) },
        async keys() { return [...store.keys()].map((url) => ({ url })) },
        async delete(key) { return store.delete(absolute(key)) },
      }
    },
  }
  const fetch = async (input, options) => {
    const url = new URL(input.url || input, ORIGIN)
    fetched.push({ path: url.pathname, cache: options?.cache })
    if (!site.online) throw new TypeError('offline')
    if (site.slow) return new Promise(() => {})
    return site.answers[url.pathname] || answer(url.pathname + ' v' + site.version, typeFor(url.pathname))
  }
  const release = async (list) => {
    const handlers = {}
    const self = {
      location: new URL(ORIGIN),
      clients: { claim: async () => {} },
      skipWaiting() {},
      addEventListener: (type, handler) => (handlers[type] = handler),
    }
    const source = readFileSync(root + 'src/sw.js', 'utf8').replace('const FILES = { scenes: {}, static: {} }', 'const FILES = ' + JSON.stringify(list))
    // The four-second wait for a slow network passes at once here.
    vm.runInNewContext(source, { self, caches, fetch, URL, setTimeout: (f) => setTimeout(f, 5), clearTimeout })
    const run = async (type, event = {}) => {
      const waits = []
      let response
      handlers[type]({ ...event, waitUntil: (p) => waits.push(p), respondWith: (p) => (response = p) })
      const result = response && (await response)
      if (!site.slow) await Promise.all(waits)
      return result
    }
    await run('install')
    await run('activate')
    return {
      run,
      get: (path, mode = 'no-cors', method = 'GET') => run('fetch', { request: { url: new URL(path, ORIGIN).href, mode, method } }),
    }
  }
  const held = (name) => [...(stores.get(name)?.keys() || [])].map((url) => url.slice(ORIGIN.length)).sort()
  return { site, fetched, release, held }
}
const one = { scenes: { 'room-43.webp': 'aaa', 'man-1.webp': 'bbb' }, static: { '/icons/icon-192.png': 'ccc' } }

test('the API, score links and other sites are left alone', async () => {
  const b = browser()
  const worker = await b.release(one)
  const before = b.fetched.length
  for (const path of ['/api/rank', '/api/scores', '/s?p=1', '/score-card?p=1', 'https://elsewhere.test/scenes/room-43.webp', '/scenes/unknown.webp', '/share-card.png'])
    assert.equal(await worker.get(path), undefined, path)
  for (const path of ['/api/rank', '/s?p=1', '/about']) assert.equal(await worker.get(path, 'navigate'), undefined, path)
  assert.equal(await worker.get('/', 'navigate', 'POST'), undefined)
  assert.equal(b.fetched.length, before)
})

test('pages come from the network, and from the last good answer without one', async () => {
  const b = browser()
  const worker = await b.release(one)
  b.site.version = 2
  assert.equal((await worker.get('/?play=t-boss', 'navigate')).body, '/ v2')
  // Nothing but a whole page from our server replaces the held one.
  for (const bad of [{ ok: false, status: 404 }, { redirected: true }, { type: 'opaque' }]) {
    b.site.answers['/'] = answer('bad', 'text/html', bad)
    assert.equal((await worker.get('/', 'navigate')).body, 'bad')
  }
  b.site.answers['/'] = answer('down', 'text/html', { ok: false, status: 503 })
  assert.equal((await worker.get('/', 'navigate')).body, '/ v2', 'a server error shows the held page')
  delete b.site.answers['/']
  b.site.slow = true
  assert.equal((await worker.get('/', 'navigate')).body, '/ v2', 'so does a network that takes too long')
  b.site.slow = false
  b.site.online = false
  for (const path of ['/', '/index.html', '/?mode=daily']) assert.equal((await worker.get(path, 'navigate')).body, '/ v2', path)
})

test('pictures are kept by hash: only a changed one is fetched again, and old ones go', async () => {
  const b = browser()
  const first = await b.release(one)
  for (const name of Object.keys(one.scenes)) await first.get('/scenes/' + name)
  assert.ok(b.fetched.filter((f) => f.path.startsWith('/scenes/')).every((f) => f.cache === 'no-cache'))
  b.site.version = 2
  const second = await b.release({ scenes: { 'room-43.webp': 'zzz', 'man-1.webp': 'bbb' }, static: one.static })
  assert.deepEqual(b.held('pipi-files'), ['/icons/icon-192.png?h=ccc', '/scenes/man-1.webp?h=bbb'])
  assert.equal((await second.get('/scenes/man-1.webp')).body, '/scenes/man-1.webp v1')
  assert.equal((await second.get('/scenes/room-43.webp')).body, '/scenes/room-43.webp v2')
  b.site.online = false
  assert.equal((await second.get('/scenes/room-43.webp')).body, '/scenes/room-43.webp v2')
})

test('a page sent instead of a picture, or a full disk, is not kept and breaks nothing', async () => {
  const b = browser()
  b.site.answers['/icons/icon-192.png'] = answer('', 'text/plain', { ok: false, status: 404 })
  const worker = await b.release(one)
  b.site.answers['/scenes/man-1.webp'] = answer('<html>', 'text/html')
  await worker.get('/scenes/man-1.webp')
  assert.deepEqual(b.held('pipi-files'), [])
  b.site.full = true
  assert.equal((await worker.get('/scenes/room-43.webp')).body, '/scenes/room-43.webp v1')
  await worker.run('message', { data: { type: 'fill' } })
  assert.deepEqual(b.held('pipi-files'), [])
})

test('the installed game asks for every picture it does not hold yet', async () => {
  const b = browser()
  const worker = await b.release(one)
  await worker.get('/scenes/man-1.webp')
  const before = b.fetched.length
  await worker.run('message', { data: { type: 'fill' } })
  assert.deepEqual(b.fetched.slice(before).map((f) => f.path), ['/scenes/room-43.webp'])
  assert.equal(b.held('pipi-files').length, 3)
})
