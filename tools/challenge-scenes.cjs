/* Regenerate the share previews with esbuild, Playwright and Chromium:
 *   node tools/challenge-scenes.cjs         # all rooms
 *   node tools/challenge-scenes.cjs 31 w4 silent  # selected rooms
 * Set CHROMIUM_PATH to use a system browser and SCENE_OUT to preview work in a separate directory.
 */
const { existsSync } = require('node:fs')
const { mkdir, writeFile } = require('node:fs/promises')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { build } = require('esbuild')
const { chromium } = require('playwright')

const root = path.join(__dirname, '..')
const art = path.join(root, 'art')
const output = process.env.SCENE_OUT || path.join(art, 'challenge-scenes')
const viewport = { width: 1200, height: 630 }
const embedded = { rooms: 'rooms', sky: 'bath', portrait: 'portrait', bowl: 'porcelain', silentFamily: 'silent-family' }
for (const name of ['room0', 'room1', 'room2', 'fixtures', 'boss0', 'boss1', 'boss2', 'heads', 'dog', 'roach'])
  embedded['wc-' + name] = 'wc-' + name

const html = `<!doctype html><meta charset="utf-8"><style>
  body { margin: 0; background: #0e1116 }
  #field, canvas, #moodshade { position: absolute; inset: 0; width: 100%; height: 100% }
  #moodshade { background: black }
  header { display: none }
  .deck { position: absolute; top: 85%; visibility: hidden }
  #logo { position: absolute; left: 26px; top: 24px; width: 272px }
</style>
<main id="field">
  ${Object.entries(embedded).map(([id, file]) => `<img hidden id="${id}" src="/art/${file}.webp">`).join('')}
  <header></header>
  <canvas id="backdrop"></canvas>
  <canvas id="gloom" hidden></canvas>
  <div id="moodshade" hidden></div>
  <canvas id="scene"></canvas>
  <img id="logo" alt="PipiShot">
</main>
<div class="deck"></div>`

const entry = `
  import { WILD_FIRST, MOTION_SLOTS } from './wild.js'
  import { MOTION_ORDER } from './stage-codes.js'
  import { pestPreviewTime } from './pests.js'
  import { Game } from './game.js'
  import { draw, setZoom } from './stage.js'
  import { logo } from './icons.js'
  import { predict, STEP } from './physics.js'
  import { loaded, preload, sceneNames } from './scenes.js'
  import { isOfficePlace } from './office.js'
  import { roomWeather, SPACE_ROOMS } from './places.js'
  import { toiletPool } from './toilets.js'

  const weather = {
    1: 'rain', 4: 'sandstorm', 5: 'fog', 7: 'heat', 8: 'wind', 11: 'wind', 15: 'humid',
    16: 'storm', 23: 'humid', 28: 'wind', 29: 'rain', 30: 'wind', 31: 'storm', 42: 'fog',
  }
  const brightToilet = { 2: 'victorian', 7: 'roman', 10: 'gold', 13: 'portal', 16: 'victorian',
    17: 'portal', 21: 'gold', 23: 'smart', 34: 'portal', 37: 'gold', 46: 'gold', 49: 'classic' }

  function aim(game) {
    const { level, stamina, time } = game
    const preferredAngle = isOfficePlace(level.room) ? 46 : 37
    let best = Infinity
    for (const angle of [37, 34, 40, 31, 43, 28, 46, 25, 49]) {
      for (let power = 20; power <= 100; power++) {
        const shot = predict(level, time, angle, power, stamina)
        const end = shot.path.at(-1)
        const target = shot.type === 'water' || shot.hit
        const cost = (target ? 0 : 20) + Math.abs(level.x - end.x) + Math.abs(angle - preferredAngle) * 0.03
        if (cost >= best) continue
        best = cost
        game.angle = angle
        game.power = power
      }
    }
  }

  window.drawChallengeRoom = async ({room, code}) => {
    const brand = document.querySelector('#logo')
    brand.src = logo
    await Promise.all([...document.images].map((image) => image.decode()))
    let game
    if (code) game = new Game(0, true, null, { trial: code, lang: 'en' })
    else if (room === 'silent') game = new Game(0, true, null, { silent: true, lang: 'en' })
    else if (room.startsWith('w')) {
      game = new Game(0, true, null, { trial: 't-boss', lang: 'en' })
      game.level.boss.look = Number(room.slice(1))
      game.level.boss.who = 3
    } else if (MOTION_SLOTS[room - WILD_FIRST] !== undefined) {
      game = new Game(MOTION_SLOTS[room - WILD_FIRST], true, null, { orderVersion: MOTION_ORDER, seed: 42, lang: 'en' })
    } else {
      room = Number(room)
      game = new Game(0, true, brightToilet[room] || toiletPool(room)[0], { starter: 0, place: room, seed: room + 1, luck: 1, lang: 'en' })
      const { level } = game
      level.weather = roomWeather(room, SPACE_ROOMS.has(room) ? 'lowgrav' : weather[room] || 'calm')
      level.space = SPACE_ROOMS.has(room)
      level.mood = room === 42 ? 'horror' : 'calm'
    }
    const { level } = game
    game.demo = true
    game.say = () => false
    setZoom({ factor: code ? 1.03 : game.silent ? 0.94 : level.urinal || level.wild ? 1 : 1.23 })

    const assets = sceneNames(level)
    assets.forEach(preload)
    const deadline = performance.now() + 5000
    while (assets.some((asset) => !loaded(asset))) {
      if (performance.now() > deadline) throw new Error('Missing room art: ' + assets.filter((asset) => !loaded(asset)).join(', '))
      await new Promise(requestAnimationFrame)
    }

    draw(game) // Measure the target at the same scale used by physics.
    if (code) {
      if (!level.pest || 'p' + level.room !== room) throw new Error('Wrong pest stage ' + code)
      game.time = pestPreviewTime(level.pest)
      draw(game)
      return
    }
    if (level.wild) {
      const shots = [[42,50], [30,65], [46,72], [34,70], [50,67], [46,51], [58,88], [38,60], [46,57], [38,36], [40,58], [32,64], [50,66]]
      ;[game.angle, game.power] = shots[level.room - WILD_FIRST]
    } else aim(game)
    game.tilt = game.angle
    game.tap(true)
    for (let i = 0; i < Math.round(1.42 / STEP); i++) game.step()
    if (!game.drops.length) throw new Error('No stream in room ' + room)
    draw(game)
  }
`

async function main() {
  const { sceneKeys } = await import(pathToFileURL(path.join(root, 'src/challenge-scenes.js')).href)
  const args = process.argv.slice(2)
  const rooms = args.length ? args : sceneKeys
  if (rooms.some((room) => !sceneKeys.includes(room))) throw new Error('Unknown challenge scene')

  // Use one actual campaign deal per pest room for clients that only fetch static OG images.
  const pestCodes = new Map([['p38', 's-11-3-ixlc1b'], ['p28', 's-12-3-rc0fsc-p33zccc-q2fuaf2b']])
  const missing = new Set(rooms.filter(key => key.startsWith('p') && !pestCodes.has(key)))
  if (missing.size) {
    const { levelAt, campaignLength, STAFF_ORDER } = await import('../src/levels.js')
    const { stageCode } = await import('../src/stage-codes.js')
    for (let seed = 1; seed <= 300 && missing.size; seed++) {
      for (let index = 0; index < campaignLength(STAFF_ORDER); index++) {
        const level = levelAt(index, seed, 'en', STAFF_ORDER)
        const key = 'p' + level.room
        if (level.pest && missing.delete(key)) pestCodes.set(key, stageCode({ index, seed, orderVersion: STAFF_ORDER }))
      }
    }
    if (missing.size) throw new Error('No pest stage for ' + [...missing])
  }

  const result = await build({
    stdin: { contents: entry, resolveDir: path.join(root, 'src') },
    bundle: true,
    write: false,
  })
  const executablePath = process.env.CHROMIUM_PATH ||
    (existsSync(chromium.executablePath()) ? undefined : '/usr/bin/chromium')
  const browser = await chromium.launch({ executablePath })
  try {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 2 })
    await page.route('http://challenge-scene.local/**', async (route) => {
      const pathname = new URL(route.request().url()).pathname
      if (pathname === '/') return route.fulfill({ contentType: 'text/html', body: html })
      const asset = pathname.match(/^\/(art|scenes)\/([a-z0-9-]+\.webp)$/)
      if (!asset) return route.fulfill({ status: 404 })
      const [, dir, name] = asset
      const candidates = dir === 'scenes'
        ? [path.join(art, 'scenes', name), path.join(art, 'fixtures', name), path.join(art, 'toilets', name.replace(/^toilet-/, ''))]
        : [path.join(art, name)]
      const image = candidates.find(existsSync)
      return image ? route.fulfill({ path: image }) : route.fulfill({ status: 404 })
    })
    await page.goto('http://challenge-scene.local/')
    await page.addScriptTag({ content: result.outputFiles[0].text })
    await mkdir(output, { recursive: true })
    for (const room of rooms) {
      await page.evaluate(options => window.drawChallengeRoom(options), { room, code: pestCodes.get(room) })
      let quality = 86
      let image = await page.screenshot({ type: 'jpeg', quality, scale: 'css' })
      while (image.length > 105_000 && quality > 72) {
        quality -= 4
        image = await page.screenshot({ type: 'jpeg', quality, scale: 'css' })
      }
      await writeFile(path.join(output, room + '.jpg'), image)
      console.log('Room ' + room + '  ' + Math.round(image.length / 1000) + ' kB')
    }
  } finally {
    await browser.close()
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
