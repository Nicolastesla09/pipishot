import { readFileSync, mkdirSync, writeFileSync, readdirSync, copyFileSync, existsSync } from 'node:fs'
import { build } from 'esbuild'
const read = (path) => readFileSync(path, 'utf8')
const url = (path, mime) => 'data:' + mime + ';base64,' + readFileSync(path).toString('base64')
const base = 'node_modules/@fontsource/be-vietnam-pro'
const licenses = 'Be Vietnam Pro\n' + read(base + '/LICENSE')
let fonts = ''
for (const weight of [500, 700, 900]) {
  // The Vietnamese letters are a file of their own. Chinese and Japanese use the fonts of the device.
  const src = url(base + '/files/be-vietnam-pro-latin-' + weight + '-normal.woff2', 'font/woff2')
  fonts += '@font-face{font-family:"Be Vietnam Pro";font-weight:' + weight + ';src:url(' + src + ') format("woff2")}' +
    '@font-face{font-family:"Be Vietnam Pro";font-weight:' + weight + ';unicode-range:U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB;src:url(' +
    url(base + '/files/be-vietnam-pro-vietnamese-' + weight + '-normal.woff2', 'font/woff2') + ') format("woff2")}'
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
    __PIPI_AUTH__: JSON.stringify(process.env.AUTH_REQUIRED === 'true'),
  },
})
const html = read('src/index.html')
  // The tab icon, Pipi the flying drop, inside the page like every other picture, so it shows offline too.
  .replace('FAVICON_DATA', url('art/favicon.svg', 'image/svg+xml'))
  .replace('ROOMS_DATA', url('art/rooms.webp', 'image/webp'))
  .replace('SKY_DATA', url('art/bath.webp', 'image/webp'))
  .replace('PORTRAIT_DATA', url('art/portrait.webp', 'image/webp'))
  .replace('BOWL_DATA', url('art/porcelain.webp', 'image/webp'))
  .replace('<!-- WC_SHEETS -->', sheets)
  // A captured moment of 3 AM, shown on the title gate, which only the sign-in build has.
  .replace('<!-- TITLE_ART -->', process.env.AUTH_REQUIRED === 'true'
    ? '<img id="silentShot" hidden src="' + url('art/silent-title.webp', 'image/webp') + '" alt="">'
    : '')
  .replace('/* STYLES */', () => fonts + read('src/ui.css') + read('src/modes.css') + read('src/duel.css') + read('src/stream.css'))
  .replace('/* CODE */', () => result.outputFiles[0].text)
  .replace('</html>', '<!--\n' + licenses.replaceAll('--', '- -') + '-->\n</html>')
mkdirSync('dist', { recursive: true })
writeFileSync('dist/index.html', html)
// Pictures the game fetches only when a stage needs them (src/scenes.js): rooms, fixtures and people.
mkdirSync('dist/scenes', { recursive: true })
for (const dir of ['art/scenes', 'art/fixtures'])
  for (const name of existsSync(dir) ? readdirSync(dir) : [])
    if (name.endsWith('.webp')) copyFileSync(dir + '/' + name, 'dist/scenes/' + name)
console.log('PipiShot    dist/index.html   ' + Math.ceil(Buffer.byteLength(html) / 1024) + ' KiB')
