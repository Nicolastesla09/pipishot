import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { build } from 'esbuild'
const read = (path) => readFileSync(path, 'utf8')
const url = (path, mime) => 'data:' + mime + ';base64,' + readFileSync(path).toString('base64')
const base = 'node_modules/@fontsource/be-vietnam-pro'
const licenses = 'Be Vietnam Pro\n' + read(base + '/LICENSE')
const ranges =
  'unicode-range:U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB;'
let fonts = ''
for (const weight of [500, 700, 900]) {
  for (const set of ['latin', 'vietnamese']) {
    const src = url(base + '/files/be-vietnam-pro-' + set + '-' + weight + '-normal.woff2', 'font/woff2')
    fonts +=
      '@font-face{font-family:"Be Vietnam Pro";font-weight:' +
      weight +
      ';src:url(' +
      src +
      ') format("woff2");' +
      (set === 'vietnamese' ? ranges : '') +
      '}'
  }
}
const result = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: true,
  write: false,
  format: 'iife',
  target: ['es2020'],
})
const html = read('src/index.html')
  .replace('ROOMS_DATA', url('art/rooms.webp', 'image/webp'))
  .replace('SKY_DATA', url('art/bath.webp', 'image/webp'))
  .replace('PORTRAIT_DATA', url('art/portrait.webp', 'image/webp'))
  .replace('BOWL_DATA', url('art/porcelain.png', 'image/png'))
  .replace('/* STYLES */', () => fonts + read('src/ui.css'))
  .replace('/* CODE */', () => result.outputFiles[0].text)
  .replace('</html>', '<!--\n' + licenses.replaceAll('--', '- -') + '-->\n</html>')
mkdirSync('dist', { recursive: true })
writeFileSync('dist/index.html', html)
console.log('Pipi Shot   dist/index.html   ' + Math.ceil(Buffer.byteLength(html) / 1024) + ' KiB')
