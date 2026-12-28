// Bake rooms 83–91 offline. Saguaro Sunset (82) uses a separate illustrated background.
// Camera units are 90 source pixels. The playable floor begins at row 900.
const { chromium } = require('playwright')
const { build } = require('esbuild')
const fs = require('node:fs')
async function render() {
  const { outputFiles } = await build({ entryPoints: ['tools/wild-art.js'], bundle: true, write: false })
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || (fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    const p = await browser.newPage()
    p.on('console', msg => {
      if (msg.type() === 'error') console.error(msg.text())
    })
    await p.addScriptTag({ content: outputFiles[0].text })
    const ids = process.argv.slice(2).map(Number)
    for (const id of ids.length ? ids : Array.from({ length: 9 }, (_, n) => 83 + n)) {
      if (id === 82) continue
      if (!Number.isInteger(id) || id < 82 || id > 91) throw Error('Expected room 82–91')
      const data = await p.evaluate(id => window.landscape(id), id)
      const file = 'art/scenes/room-' + id + '.webp'
      fs.writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'))
      console.log(file, fs.statSync(file).size)
    }
  } finally {
    await browser.close()
  }
}
render().catch(error => {
  console.error(error)
  process.exitCode = 1
})
