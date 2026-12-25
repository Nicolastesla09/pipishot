// The manifest's screenshots, taken of real play: `npm run build && node tools/screenshots.cjs`
// (DIST=path for another build). Phone shots are 1080x1920, the wide one 1920x1080.
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { chromium } = require('playwright')
const root = path.join(__dirname, '..')
const dist = path.resolve(process.env.DIST || root + '/dist')
const DAY = '2026-01-01'
// name, viewport, scale, the room wanted, seconds of the stage before firing, seconds of stream
const SHOTS = [
  ['portrait-1', [360, 640], 3, 40, 1.6, 1.3],
  ['portrait-2', [360, 640], 3, 41, 2.2, 1.5],
  ['landscape-1', [1280, 720], 1.5, 49, 1.8, 1.4],
]
;(async () => {
  const { levelAt, GROUPS_ORDER } = await import(root + '/src/levels.js')
  const stage = (room) => {
    for (let seed = 1; seed < 4000; seed++)
      for (let round = 0; round < 43; round++) {
        const level = levelAt(round, seed, 'en', GROUPS_ORDER)
        if (level.room === room && !level.boss && !level.dog && !level.drunk && !level.pest) return { seed, round }
      }
    throw new Error('no stage in room ' + room)
  }
  const browser = await chromium.launch()
  for (const [name, [width, height], scale, room, wait, stream] of SHOTS) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, hasTouch: width < 500, isMobile: width < 500 })
    await page.goto(pathToFileURL(dist + '/index.html').href)
    await page.clock.install()
    const { seed, round } = stage(room)
    await page.evaluate((save) => localStorage.setItem('pipi-duck-1', JSON.stringify(save)),
      { lang: 'en', starter: 3, seed, sound: false, run: { orderVersion: GROUPS_ORDER, round, day: DAY } })
    await page.reload()
    await page.evaluate(() => document.fonts.ready)
    await page.waitForLoadState('networkidle')
    await page.clock.runFor(wait * 1000)
    await page.keyboard.down('Space')
    await page.clock.runFor(stream * 1000)
    const png = await page.screenshot()
    // Playwright cannot save WebP; the browser's own canvas can.
    const webp = await page.evaluate(async (data) => {
      const img = new Image()
      img.src = data
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = img.width
      canvas.height = img.height
      canvas.getContext('2d').drawImage(img, 0, 0)
      for (let quality = 0.9; ; quality -= 0.05) {
        const url = canvas.toDataURL('image/webp', quality)
        if (url.length * 0.75 < 245000 || quality < 0.3) return url.split(',')[1]
      }
    }, 'data:image/png;base64,' + png.toString('base64'))
    fs.writeFileSync(root + '/art/screenshots/' + name + '.webp', Buffer.from(webp, 'base64'))
    console.log(name, room, Math.round(webp.length * 0.75 / 1000) + ' kB')
    await page.close()
  }
  await browser.close()
})()
