// The installable app in a real browser: the Starter hint stays clear of Fire in every language, the
// absence of in-game install prompts, and a reload with no network. Needs a build, not `npm start`:
//   node tests/install-browser.cjs        (DIST=path for another build, SCREENSHOT_DIR for pictures)
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawn } = require('node:child_process')
const { chromium } = require('playwright')
const root = path.join(__dirname, '..')
const dist = path.resolve(process.env.DIST || root + '/dist')
const out = process.env.SCREENSHOT_DIR || 'output/playwright/'
fs.mkdirSync(out, { recursive: true })
const port = Number(process.env.PORT) || 3461
const url = 'http://127.0.0.1:' + port + '/'
const DAY = '2026-01-01'
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
let server
const serve = () => new Promise((done, fail) => {
  server = spawn('node', [root + '/server.js'], { env: { ...process.env, PORT: port, DIST: dist }, stdio: ['ignore', 'pipe', 'inherit'] })
  server.stdout.once('data', done)
  server.once('exit', (code) => fail(new Error('server stopped: ' + code)))
})

const errors = []
async function open(browser, save, options = {}, hash = '') {
  const context = await browser.newContext(options)
  await context.route('**/api/**', (route) => route.fulfill({ json: { rank: 0, total: 0, myScore: 0, top: [] } }))
  await context.addInitScript((save) => {
    if (!localStorage.getItem('pipi-duck-1')) localStorage.setItem('pipi-duck-1', JSON.stringify(save))
  }, save)
  const page = await context.newPage()
  page.setDefaultTimeout(20000)
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(url + hash)
  await page.evaluate(() => document.fonts.ready)
  return { context, page }
}
const boxes = (page) => page.evaluate(() => Object.fromEntries(['notice', 'fire', 'angle'].map((id) => {
  const r = document.getElementById(id).getBoundingClientRect()
  return [id, { top: r.top, bottom: r.bottom, left: r.left, right: r.right, height: r.height }]
})))
const apart = (a, b) => a.bottom <= b.top || a.top >= b.bottom || a.right <= b.left || a.left >= b.right

async function hint(browser) {
  const sizes = [[320, 568], [360, 640], [390, 844], [430, 932], [568, 320], [844, 390]]
  let checked = 0
  for (const lang of ['en', 'es', 'zh', 'ja', 'pt', 'id']) {
    for (const step of [0, 1, 2]) {
      for (const [width, height] of sizes) {
        const { context, page } = await open(browser, { lang, starter: step, seed: 145, sound: false },
          { viewport: { width, height }, hasTouch: true, isMobile: true })
        await page.waitForFunction(() => document.querySelector('#notice.coach')?.textContent)
        const where = lang + ' step ' + (step + 1) + ' ' + width + 'x' + height
        const box = await boxes(page)
        assert.ok(apart(box.notice, box.fire), where + ' ' + JSON.stringify(box))
        assert.ok(box.notice.top >= box.fire.bottom + 3, where + ': the hint is under Fire, with room for a press')
        assert.ok(box.notice.left >= 0 && box.notice.right <= width && box.notice.bottom <= height, where + ' on screen')
        assert.ok(box.angle.top >= 0, where)
        if (lang === 'en' && !step && width === 320) await page.screenshot({ path: out + 'install-hint-320x568.png' })
        if (width === 568 && !step) await page.screenshot({ path: out + 'install-hint-568x320-' + lang + '.png' })
        // The line gone, Fire has not moved.
        await page.evaluate(() => (document.querySelector('#notice').textContent = ''))
        assert.equal((await boxes(page)).fire.top, box.fire.top, where + ': Fire stays put')
        checked++
        await context.close()
      }
    }
  }
  console.log('Starter hint clear of Fire: ' + checked + ' cases (6 languages, 3 steps, ' + sizes.length + ' sizes)')
}

async function nativeInstall(browser) {
  for (const options of [{}, { userAgent: IPHONE, hasTouch: true, isMobile: true }]) {
    const { context, page } = await open(browser, { starter: 3, seed: 145, sound: false },
      { viewport: { width: 390, height: 844 }, ...options })
    await page.locator('#pause').click()
    const install = page.locator('[data-action=install]')
    assert.equal(await page.evaluate(() => dispatchEvent(new Event('beforeinstallprompt', { cancelable: true }))), true)
    assert.equal(await install.count(), 0)
    await page.locator('#panel [data-action=modes]').click()
    await page.locator('#hub-day').waitFor()
    assert.equal(await install.count(), 0)
    await context.close()
  }
  console.log('Installation stays in the browser menu')
}

async function offline(browser) {
  const { levelAt, GROUPS_ORDER } = await import(root + '/src/levels.js')
  let found
  for (let seed = 1; !found && seed < 4000; seed++)
    for (let round = 0; round < 43; round++) {
      const level = levelAt(round, seed, 'en', GROUPS_ORDER)
      if (level.room >= 43 && !level.boss && !level.dog && !level.drunk) {
        found = { seed, round, room: level.room }
        break
      }
    }
  assert.ok(found, 'a stage with a pictured room')
  const save = { starter: 3, seed: found.seed, sound: false, run: { orderVersion: GROUPS_ORDER, round: found.round, day: DAY } }
  const { context, page } = await open(browser, save, { viewport: { width: 390, height: 844 } }, '#sw')
  await page.waitForFunction(() => navigator.serviceWorker.controller)
  const scene = '/scenes/room-' + found.room + '.webp'
  // Once more under the worker: this is the visit that files the picture.
  await page.reload()
  await page.waitForFunction(async (scene) => (await (await caches.open('pipi-files')).keys()).some((r) => new URL(r.url).pathname === scene), scene)
  const unvisited = await page.evaluate(async (scene) => {
    const held = (await (await caches.open('pipi-files')).keys()).map((r) => new URL(r.url).pathname)
    return [43, 44, 45, 46].map((n) => '/scenes/room-' + n + '.webp').find((p) => p !== scene && !held.includes(p))
  }, scene)
  server.removeAllListeners('exit')
  const stopped = new Promise((done) => server.once('exit', done))
  server.kill()
  await stopped
  await context.setOffline(true)
  await page.reload()
  await page.locator('#fire').waitFor()
  await page.waitForFunction(() => document.querySelector('#degrees').textContent)
  const draws = (src) => page.evaluate((src) => new Promise((done) => {
    const img = new Image()
    img.onload = () => done(img.naturalWidth > 0)
    img.onerror = () => done(false)
    img.src = src
  }), src)
  assert.equal(await draws(scene), true, 'the visited room draws offline')
  assert.equal(await draws(unvisited), false, 'and there is no network')
  assert.ok(await page.evaluate((scene) => performance.getEntriesByType('resource').some((e) => e.name.endsWith(scene)), scene), 'the game asked for it')
  await page.screenshot({ path: out + 'install-offline.png' })
  await context.close()
  console.log('Reload offline: the game boots and room ' + found.room + ' draws')
}

;(async () => {
  await serve()
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || undefined })
  try {
    await hint(browser)
    await nativeInstall(browser)
    await offline(browser)
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
    server.removeAllListeners('exit')
    server.kill()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
