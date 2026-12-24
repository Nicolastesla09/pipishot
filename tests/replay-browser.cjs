// Replay and clip in a real browser: `npm run build && npm start`, then
//   CHROME_BIN=/path/to/chromium node tests/replay-browser.cjs [scenes] [clip] [fallback] [sizes]
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { chromium } = require('playwright')
const url = process.env.GAME_URL || 'http://127.0.0.1:3000/'
const out = (process.env.SCREENSHOT_DIR || 'output/playwright/replay') + '/'
fs.mkdirSync(out, { recursive: true })
const errors = []
const SAVE = 'pipi-duck-1'
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }
const shot = (p, name) => p.screenshot({ path: out + name + '.png' })

async function open(browser, { path = '', opts = PHONE, save, init } = {}) {
  const context = await browser.newContext({ acceptDownloads: true, ...opts })
  const p = await context.newPage()
  p.setDefaultTimeout(40000)
  p.on('pageerror', (e) => errors.push(e.stack || e.message))
  p.on('console', (e) => e.type() === 'error' && !/api\//.test(e.location().url) && errors.push(e.text()))
  p.calls = []
  await p.route('**/api/**', (r) => {
    p.calls.push(r.request().method() + ' ' + new URL(r.request().url()).pathname)
    return r.fulfill({ json: { rank: 0, total: 0, myScore: 0, top: [] } })
  })
  await p.addInitScript(([key, value]) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, value)
  }, [SAVE, JSON.stringify(save || { seed: 145, starter: 3, run: { orderVersion: 2 } })])
  if (init) await p.addInitScript(init)
  await p.goto(url + path)
  await p.evaluate(() => document.fonts.ready)
  return p
}
const saved = (p) => p.evaluate((key) => {
  const data = JSON.parse(localStorage.getItem(key))
  delete data?.boardCache
  return data
}, SAVE)
const press = async (p, action) => {
  await p.waitForFunction(() => !document.querySelector('dialog.settling'))
  await p.locator('dialog[open] [data-action=' + action + ']').last().click()
}
const state = (p, wanted) => p.waitForFunction((s) => s.includes(document.querySelector('.replay')?.dataset.state), wanted, { polling: 50 })
const result = (p) => p.locator('dialog[data-mode=result][open]')
const caption = (p) => p.locator('#clip').getAttribute('aria-label')
// How much of the clip canvas is painted in more than a flat colour.
const lively = (p) => p.evaluate(() => {
  const c = document.querySelector('#clip')
  const { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height)
  const seen = new Set()
  for (let i = 0; i < data.length; i += 4 * 997) seen.add((data[i] >> 4) + ',' + (data[i + 1] >> 4) + ',' + (data[i + 2] >> 4))
  return seen.size
})

// The two reference scenes, played for real, then watched.
async function scenes(browser) {
  for (const [name, seed, round, angle, power, text] of [
    ['boss', 2, 2, 64, 59, /PERFORMANCE REVIEW/],
    ['bank', 7, 5, 50, 82, /FRIENDLY FIRE/],
  ]) {
    const p = await open(browser, { save: { seed, starter: 3, run: { orderVersion: 2, day: '2026-12-23', round, active: false } } })
    await p.locator('#angle').fill(String(angle))
    await p.locator('#power').fill(String(power))
    await p.waitForTimeout(700)
    await p.keyboard.down('Space')
    await result(p).waitFor({ timeout: 90000 })
    await p.keyboard.up('Space')
    await shot(p, name + '-result')
    const before = await saved(p),
      calls = p.calls.length,
      card = await p.locator('#panel .result-tiles').innerText()
    await press(p, 'replay')
    await state(p, ['playing'])
    assert.match(await caption(p), text)
    await p.waitForFunction(() => document.querySelector('.replay').dataset.state === 'playing')
    await p.waitForTimeout(2600)
    await shot(p, name + '-replay')
    await state(p, ['ended'])
    await shot(p, name + '-end')
    // Again, then skipped half way.
    await press(p, 'replay-again')
    await state(p, ['playing'])
    await p.waitForTimeout(500)
    await press(p, 'replay-close')
    await result(p).waitFor()
    assert.equal(await p.locator('#panel .result-tiles').innerText(), card, 'the same card')
    assert.deepEqual(await saved(p), before, 'nothing earned, spent or written')
    assert.equal(p.calls.length, calls, 'no request')
    assert.equal(await p.evaluate(() => document.body.classList.contains('studio')), false)
    await p.context().close()
  }
  console.log('reference scenes: replayed, skipped, nothing changed')
}

const lose = async (p) => {
  await p.keyboard.down('Space')
  await result(p).waitFor({ timeout: 60000 })
  await p.keyboard.up('Space')
}

// A real file, opened again by the browser.
async function clip(browser) {
  const p = await open(browser, { path: '?mode=3am' })
  const before = await saved(p)
  await lose(p)
  await press(p, 'clip')
  await state(p, ['recording'])
  await p.waitForTimeout(1500)
  await shot(p, 'recording')
  await state(p, ['ready'])
  await shot(p, 'ready')
  const [download] = await Promise.all([p.waitForEvent('download'), press(p, 'clip-file')])
  const name = download.suggestedFilename()
  const file = out + name
  await download.saveAs(file)
  const bytes = fs.readFileSync(file)
  const kind = name.split('.').pop()
  // The name matches the bytes.
  if (kind === 'webm') assert.equal(bytes.readUInt32BE(0), 0x1a45dfa3)
  else assert.equal(bytes.toString('latin1', 4, 8), 'ftyp')
  const info = await p.evaluate(async ([data, type]) => {
    const raw = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
    const video = document.createElement('video')
    video.muted = true
    video.src = URL.createObjectURL(new Blob([raw], { type }))
    await new Promise((ok, no) => ((video.onloadedmetadata = ok), (video.onerror = () => no(new Error('unreadable')))))
    // A recorded WebM may not say how long it is until it has been read through.
    if (!Number.isFinite(video.duration)) {
      video.currentTime = 1e6
      await new Promise((ok) => (video.ondurationchange = () => Number.isFinite(video.duration) && ok()))
    }
    const at = Math.min(video.duration - 0.2, 3.4)
    await new Promise((ok) => ((video.onseeked = ok), (video.currentTime = at)))
    const c = Object.assign(document.createElement('canvas'), { width: video.videoWidth, height: video.videoHeight })
    c.getContext('2d').drawImage(video, 0, 0)
    return { width: video.videoWidth, height: video.videoHeight, duration: video.duration, frame: c.toDataURL('image/png').split(',')[1] }
  }, [bytes.toString('base64'), 'video/' + kind])
  fs.writeFileSync(out + 'clip-frame.png', Buffer.from(info.frame, 'base64'))
  assert.deepEqual([info.width, info.height], [720, 1280])
  assert.ok(info.duration > 3.8 && info.duration < 8, 'duration ' + info.duration)
  console.log('clip: ' + name + ', ' + Math.round(bytes.length / 1024) + ' KiB, ' + info.width + 'x' + info.height + ', ' + info.duration.toFixed(2) + ' s')
  // Closing and pressing again makes a new one; stopping half way leaves no file.
  await press(p, 'replay-close')
  await press(p, 'clip')
  await state(p, ['recording'])
  await press(p, 'replay-stop')
  await state(p, ['ended'])
  assert.equal(await p.locator('[data-action=clip-file]').count(), 0)
  // Offline makes no difference.
  await p.context().setOffline(true)
  await press(p, 'clip-save')
  await state(p, ['recording'])
  await state(p, ['ready'])
  await p.context().setOffline(false)
  assert.deepEqual(await saved(p), before)
  await press(p, 'replay-close')
  await press(p, 'retry')
  assert.equal(await p.locator('#tank').getAttribute('aria-valuenow'), '100')
  await p.context().close()
}

// No recorder: a picture. A share sheet: used, and cancelling it is no error.
async function fallback(browser) {
  const p = await open(browser, { path: '?mode=3am', init: () => {
    delete window.MediaRecorder
    window.shares = []
    navigator.canShare = (data) => !!data.files?.length
    navigator.share = async (data) => {
      window.shares.push({ name: data.files[0].name, type: data.files[0].type, size: data.files[0].size, text: data.text })
      throw new DOMException('closed', 'AbortError')
    }
  } })
  await lose(p)
  await press(p, 'clip')
  await state(p, ['ready'])
  assert.match(await p.locator('.share-toast').innerText(), /picture/)
  assert.ok((await lively(p)) > 20)
  await shot(p, 'still')
  await press(p, 'clip-share')
  const [share] = await p.evaluate(() => window.shares)
  assert.equal(share.name, 'pipishot-house.png')
  assert.equal(share.type, 'image/png')
  assert.ok(share.size > 20000)
  assert.match(share.text, /THE HOUSE IS UP.*http/)
  assert.match(await p.locator('.share-toast').innerText(), /picture/, 'closing the sheet is not a failure')
  const [download] = await Promise.all([p.waitForEvent('download'), press(p, 'clip-file')])
  await download.saveAs(out + 'fallback.png')
  assert.equal(fs.readFileSync(out + 'fallback.png').readUInt32BE(0), 0x89504e47)
  await p.context().close()
  console.log('fallback: picture, share sheet, cancel')
}

// The dialog fits every screen, in the three languages, and reduced motion plays plainly.
async function sizes(browser) {
  for (const [width, height, lang] of [[320, 568, 'es'], [390, 844, 'zh'], [844, 390, 'es'], [1280, 720, 'en']]) {
    const p = await open(browser, { path: '?mode=3am', opts: { viewport: { width, height }, reducedMotion: width === 1280 ? 'reduce' : 'no-preference' },
      save: { seed: 145, starter: 3, lang, run: { orderVersion: 2 } } })
    await lose(p)
    const name = lang + '-' + width + 'x' + height
    await shot(p, 'card-' + name)
    await press(p, 'replay')
    await state(p, ['ended'])
    await shot(p, 'dialog-' + name)
    const bad = await p.evaluate(() => {
      const box = document.querySelector('dialog[open]').getBoundingClientRect()
      return [...document.querySelectorAll('#clip, .replay button')].filter((el) => {
        const r = el.getBoundingClientRect()
        return r.left < box.left - 1 || r.right > box.right + 1 || el.scrollWidth > el.clientWidth + 1
      }).map((el) => el.dataset.action || el.id)
    })
    assert.deepEqual(bad, [], name)
    const ratio = await p.locator('#clip').evaluate((el) => el.clientWidth / el.clientHeight)
    assert.ok(Math.abs(ratio - 9 / 16) < 0.01, name + ' ratio ' + ratio)
    await p.context().close()
  }
  console.log('replay dialog fits 4 screens')
}

;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || ['/usr/bin/chromium'].find(require('node:fs').existsSync),
    args: ['--autoplay-policy=no-user-gesture-required'] })
  const all = { scenes, clip, fallback, sizes }
  try {
    for (const name of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(all)) await all[name](browser)
    assert.deepEqual(errors, [])
    console.log('replay browser checks passed')
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e, errors)
  process.exit(1)
})
