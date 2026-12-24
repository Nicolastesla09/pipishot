// What the browser checks of the modes share: the built page served from here, the real Worker on an
// in-memory SQL database behind it, and a clean profile each time. Run one with, for example,
//   npm run build && node --test tests/daily-browser.cjs
// CHROME_BIN picks a browser; without it Playwright's own is used.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { DatabaseSync } = require('node:sqlite')
const { chromium } = require('playwright')
const PORT = 20000 + (process.pid % 20000)
const url = 'http://127.0.0.1:' + PORT + '/'

exports.url = url
exports.SIZES = [[320, 568], [390, 844], [844, 390], [1280, 720]]
exports.UPRIGHT = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }
exports.WIDE = { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }
exports.sized = ([width, height]) => ({ viewport: { width, height }, ...(width < 900 && { hasTouch: true, isMobile: true }) })

const db = new DatabaseSync(':memory:')
db.exec(fs.readFileSync('worker/schema.sql', 'utf8'))
for (const file of fs.readdirSync('worker/migrations').sort()) if (!/0001/.test(file)) db.exec(fs.readFileSync('worker/migrations/' + file, 'utf8'))
const DB = { prepare(sql) {
  const stmt = db.prepare(sql)
  let args = []
  const query = {
    bind(...values) { args = values; return query },
    first: () => stmt.get(...args), all: () => ({ results: stmt.all(...args) }), run: () => ({ meta: stmt.run(...args) }),
  }
  return query
} }
exports.db = db

const errors = []
let browser
exports.start = async () => {
  process.env.PORT = String(PORT)
  await import('../server.js')
  browser = await chromium.launch({ ...(process.env.CHROME_BIN && { executablePath: process.env.CHROME_BIN }) })
  return browser
}
exports.finish = async () => {
  await browser?.close()
  // The page server has no off switch of its own.
  setTimeout(() => process.exit(), 1500).unref()
  assert.deepEqual(errors, [])
}

// `at`: the wall clock (ms) the page believes in. `down`: the server does not answer.
exports.open = async (path = '', { opts = exports.UPRIGHT, save, at, down = false, more } = {}) => {
  const { default: worker } = await import('../worker/index.js')
  const context = await browser.newContext({ ...opts, ...more })
  const p = await context.newPage()
  p.setDefaultTimeout(30000)
  p.down = down
  p.on('pageerror', (e) => errors.push(e.stack || e.message))
  p.on('console', (e) => e.type() === 'error' && !/api\/|net::ERR|navigator\.vibrate/.test(e.location().url + e.text()) && errors.push(e.text()))
  await p.route('**/api/**', async (r) => {
    if (p.down) return r.abort()
    const req = r.request()
    const res = await worker.fetch(new Request(req.url(), { method: req.method(), headers: { 'content-type': 'application/json', ...(req.headers()['x-seat'] && { 'x-seat': req.headers()['x-seat'] }) },
      body: req.postData() || undefined }), { DB })
    return r.fulfill({ status: res.status, contentType: 'application/json', body: await res.text() })
  })
  await p.addInitScript(([value, at]) => {
    if (value && !localStorage.getItem('pipi-duck-1')) localStorage.setItem('pipi-duck-1', value)
    navigator.clipboard.writeText = async (text) => void (window.copied = text)
    delete Navigator.prototype.share
    if (!at) return
    const real = Date
    const shift = at - real.now()
    window.shiftClock = 0
    window.Date = class extends real {
      constructor(...args) { args.length ? super(...args) : super(real.now() + shift + window.shiftClock) }
      static now() { return real.now() + shift + window.shiftClock }
    }
  }, [save && JSON.stringify(save), at])
  await p.goto(url + path)
  await p.evaluate(() => document.fonts.ready)
  return p
}
exports.press = async (p, action) => {
  await p.waitForFunction(() => !document.querySelector('dialog.settling'))
  await p.locator('dialog[open] [data-action="' + action + '"]').last().click()
}
exports.screen = (p) => p.evaluate(() => document.querySelector('dialog[open]')?.dataset.screen || '')
exports.result = (p) => p.locator('dialog[data-mode=result][open]').waitFor({ timeout: 120000 })
exports.aim = async (p, angle, power) => {
  await p.locator('#angle').fill(String(angle))
  await p.locator('#power').fill(String(power))
}
exports.dir = (name) => {
  const dir = (process.env.SCREENSHOT_DIR || 'output/playwright/' + name) + '/'
  fs.mkdirSync(dir, { recursive: true })
  return (p, shot) => p.screenshot({ path: dir + shot + '.png' })
}
// Anything in the open dialog wider than its box or cut off.
exports.spill = (p) => p.evaluate(() => {
  const box = document.querySelector('dialog[open]').getBoundingClientRect()
  return [...document.querySelectorAll('dialog[open] button, dialog[open] td, dialog[open] th, dialog[open] p, dialog[open] h2, dialog[open] h3, dialog[open] dd, dialog[open] dt')].filter((el) => {
    const r = el.getBoundingClientRect()
    return r.width && (r.left < box.left - 1 || r.right > box.right + 1 || el.scrollWidth > el.clientWidth + 1)
  }).map((el) => el.className + ': ' + el.textContent.slice(0, 60))
})
// Controls of the play screen that leave it or lie over one another.
exports.clash = (p) => p.evaluate(() => {
  const seen = ['#logo', '#runBadge', '#tip', '#sound', '#pause', '#lang', '#zoom', '#wcSign', '#rival', '#tank', '#fire', '#drink', '#support', '#mode-hud']
    .map((id) => [id, document.querySelector(id)?.getBoundingClientRect()]).filter(([, r]) => r?.width && r.height)
  return seen.filter(([id, r]) => r.left < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5 || seen.some(([other, b]) => other !== id &&
    r.top < b.bottom - 0.5 && r.bottom > b.top + 0.5 && r.right > b.left + 0.5 && r.left < b.right - 0.5)).map(([id]) => id)
})
