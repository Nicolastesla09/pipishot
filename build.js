import { logo } from './src/icons.js'
import { readFileSync, mkdirSync, writeFileSync, readdirSync, copyFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { build } from 'esbuild'
import { sceneKeys } from './src/challenge-scenes.js'
import { shareCardPng } from './src/share-card.js'
import { CARD_PATH, PREVIEW_CARD_PATH } from './src/scorelink.js'
const out = process.env.OUT_DIR || 'dist'
const read = (path) => readFileSync(path, 'utf8')
const url = (path, mime) => 'data:' + mime + ';base64,' + readFileSync(path).toString('base64')
const base = 'node_modules/@fontsource/plus-jakarta-sans'
const licenses = 'Plus Jakarta Sans\n' + read(base + '/LICENSE')
let fonts = ''
// The heaviest face is 800 and answers for 900 too, so that nothing is emboldened by the browser.
for (const [weight, range] of [[500, '500'], [700, '700'], [800, '800 900']]) {
  const src = url(base + '/files/plus-jakarta-sans-latin-' + weight + '-normal.woff2', 'font/woff2')
  const face = (rest) => '@font-face{font-family:"Plus Jakarta Sans";font-weight:' + range + ';' + rest + ';src:url(' + src + ') format("woff2")}'
  // The word space is narrow and closes up in outlined labels, so it is widened to 0.27 em; the two
  // overrides are divided by the same 1.5 and keep the line height.
  fonts += face('ascent-override:100%;descent-override:27%') +
    face('unicode-range:U+20,U+A0;size-adjust:150%;ascent-override:66.67%;descent-override:18%')
}
if (process.env.AUTH_REQUIRED === 'true' && process.env.PIPI_API) {
  throw new Error('Account sign-in requires the same-origin Pages API')
}
// The men's room, the boss, the dog and the roaches, rendered by tools/restroom.py and tools/critters.py.
const sheets = ['room0', 'room1', 'room2', 'fixtures', 'boss0', 'boss1', 'boss2', 'heads', 'dog', 'roach']
  .map((name) => '<img id="wc-' + name + '" hidden src="' + url('art/wc-' + name + '.webp', 'image/webp') + '" alt="">')
  .join('\n      ')
const result = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: true,
  charset: 'utf8', // or every letter beyond ASCII is spelled out as an escape, twice the size
  write: false,
  format: 'iife',
  target: ['es2020'],
  // Optional absolute API base (e.g. https://pipishot.you.workers.dev); empty = same origin.
  define: {
    __PIPI_API__: JSON.stringify(process.env.PIPI_API || ''),
    __PIPI_DIRECT__: JSON.stringify(process.env.DIRECT_PLAY === 'true'),
    __PIPI_AUTH__: JSON.stringify(process.env.AUTH_REQUIRED === 'true'),
  },
})
const html = read('src/index.html')
  .replaceAll('SHARE_CARD_PATH', PREVIEW_CARD_PATH)
  // The tab icon, Pipi the flying drop, inside the page like every other picture, so it shows offline too.
  .replace('FAVICON_DATA', url('art/favicon.svg', 'image/svg+xml'))
  .replace('LAUNCH_LOGO', logo)
  .replace('ROOMS_DATA', url('art/rooms.webp', 'image/webp'))
  .replace('SKY_DATA', url('art/bath.webp', 'image/webp'))
  .replace('PORTRAIT_DATA', url('art/portrait.webp', 'image/webp'))
  .replace('BOWL_DATA', url('art/porcelain.webp', 'image/webp'))
  .replace('FAMILY_DATA', url('art/silent-family.webp', 'image/webp'))
  .replace('<!-- WC_SHEETS -->', sheets)
  // Baked title art, available without additional requests.
  .replace('<!-- TITLE_ART -->', ['versus', 'party', 'modes'].map(name => '<img id="' + name + 'Shot" hidden src="' +
      url('art/' + name + '-title.webp', 'image/webp') + '" alt="">').join('\n'))
  .replace('/* STYLES */', () => fonts + read('src/ui.css') + read('src/modes.css') + read('src/duel.css') + read('src/stream.css'))
  .replace('/* CODE */', () => result.outputFiles[0].text)
  .replace('</html>', '<!--\n' + licenses.replaceAll('--', '- -') + '-->\n</html>')
mkdirSync(out, { recursive: true })
writeFileSync(out + '/index.html', html)
// Pictures the game fetches only when a stage needs them (src/scenes.js): rooms, fixtures and people.
mkdirSync(out + '/scenes', { recursive: true })
const short = (bytes) => createHash('sha256').update(bytes).digest('hex').slice(0, 12)
const files = { scenes: {}, static: {}, sound: {} }
for (const dir of ['art/scenes', 'art/fixtures'])
  for (const name of existsSync(dir) ? readdirSync(dir) : [])
    if (name.endsWith('.webp')) {
      copyFileSync(dir + '/' + name, out + '/scenes/' + name)
      files.scenes[name] = short(readFileSync(dir + '/' + name))
    }
// The old places' toilets (tools/eratoilets.py).
for (const name of existsSync('art/toilets') ? readdirSync('art/toilets') : [])
  if (name.endsWith('.webp')) {
    copyFileSync('art/toilets/' + name, out + '/scenes/toilet-' + name)
    files.scenes['toilet-' + name] = short(readFileSync('art/toilets/' + name))
  }
// The horror stages' sound (tools/horror_sound.py), fetched when one first begins (src/audio.js).
mkdirSync(out + '/sound', { recursive: true })
for (const name of readdirSync('art/sound')) {
  copyFileSync('art/sound/' + name, out + '/sound/' + name)
  files.sound[name] = short(readFileSync('art/sound/' + name))
}
// The installable app: manifest, icons, the pictures an install dialog shows, and the service worker
// with every file it may keep, by content.
for (const dir of ['icons', 'screenshots']) {
  mkdirSync(out + '/' + dir, { recursive: true })
  for (const name of readdirSync('art/' + dir)) copyFileSync('art/' + dir + '/' + name, out + '/' + dir + '/' + name)
}
for (const name of readdirSync('art/icons')) files.static['/icons/' + name] = short(readFileSync('art/icons/' + name))
// Keep previews out of the offline preload. A new room needs a matching share image.
mkdirSync(out + '/challenge-scenes', { recursive: true })
for (const room of sceneKeys)
  copyFileSync('art/challenge-scenes/' + room + '.jpg', out + '/challenge-scenes/' + room + '.jpg')
copyFileSync('src/manifest.json', out + '/manifest.webmanifest')
files.static['/manifest.webmanifest'] = short(readFileSync('src/manifest.json'))
// Runtime voice packs (MP3 + manifest.json only; NEVER source WAVs or AI models).
if (existsSync('art/voices/manifest.json')) {
  mkdirSync(out + '/voices', { recursive: true })
  const copyVoices = (src, dst) => {
    mkdirSync(dst, { recursive: true })
    for (const entry of readdirSync(src, { withFileTypes: true })) {
      const from = src + '/' + entry.name
      const to = dst + '/' + entry.name
      if (entry.isDirectory()) copyVoices(from, to)
      else if (entry.name.endsWith('.mp3') || entry.name === 'manifest.json') copyFileSync(from, to)
    }
  }
  copyVoices('art/voices', out + '/voices')
}
const worker = read('src/sw.js').replace('const FILES = { scenes: {}, static: {}, sound: {}, voices: {} }', () => 'const FILES = ' + JSON.stringify({ ...files, voices: {} }))
writeFileSync(out + '/sw.js', worker)
copyFileSync('src/_headers', out + '/_headers')
// Serve the same preview image under the new cache key and the original filename.
const card = existsSync('art/share-card.png') ? readFileSync('art/share-card.png') : await shareCardPng()
writeFileSync(out + PREVIEW_CARD_PATH, card)
writeFileSync(out + CARD_PATH, card)
console.log('PipiShot    ' + out + '/index.html   ' + Math.ceil(Buffer.byteLength(html) / 1024) + ' KiB')
