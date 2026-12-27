// Replay and clip in a real browser: `npm run build && npm start`, then
//   CHROME_BIN=/path/to/chromium node tests/replay-browser.cjs [scenes] [clip] [whole] [fallback] [sizes]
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
    assert.equal(await p.locator('dialog[open] [data-action=replay]').count(), 0, 'no duplicate replay button')
    assert.equal(await p.locator('dialog[open] [data-action=clip]').count(), 1, 'Save clip button present')
    await p.keyboard.press('v')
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

// The length a phone's gallery reads: the movie header of an MP4, in seconds.
function headerSeconds(bytes) {
  const at = bytes.indexOf('mvhd') + 4
  const version = bytes[at]
  const scale = bytes.readUInt32BE(at + (version ? 20 : 12))
  const length = version ? Number(bytes.readBigUInt64BE(at + 24)) : bytes.readUInt32BE(at + 16)
  return length / scale
}
// The saved file, opened again by the browser: its size, length and a frame `at` seconds in.
const opened = (p, bytes, type, at) => p.evaluate(async ([data, type, at]) => {
  const raw = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
  const video = document.createElement('video')
  video.muted = true
  video.src = URL.createObjectURL(new Blob([raw], { type }))
  await new Promise((ok, no) => ((video.onloadedmetadata = ok), (video.onerror = () => no(new Error('unreadable')))))
  // No reading through: the header has to say it.
  const duration = video.duration
  await new Promise((ok) => ((video.onseeked = ok), (video.currentTime = at < 0 ? duration + at : Math.min(duration - 0.2, at))))
  const c = Object.assign(document.createElement('canvas'), { width: video.videoWidth, height: video.videoHeight })
  c.getContext('2d').drawImage(video, 0, 0)
  const { data: px } = c.getContext('2d').getImageData(0, 0, c.width, c.height)
  const seen = new Set()
  for (let i = 0; i < px.length; i += 4 * 997) seen.add((px[i] >> 4) + ',' + (px[i + 1] >> 4) + ',' + (px[i + 2] >> 4))
  return { width: video.videoWidth, height: video.videoHeight, duration, colours: seen.size, frame: c.toDataURL('image/png').split(',')[1] }
}, [bytes.toString('base64'), type, at])
async function take(p, name) {
  const [download] = await Promise.all([p.waitForEvent('download'), press(p, 'clip-file')])
  const file = out + (name || '') + download.suggestedFilename()
  await download.saveAs(file)
  const bytes = fs.readFileSync(file)
  const kind = file.split('.').pop()
  // The name matches the bytes, and an MP4 is an ordinary one, whose header tells its length.
  if (kind === 'webm') assert.equal(bytes.readUInt32BE(0), 0x1a45dfa3)
  else {
    assert.equal(bytes.toString('latin1', 4, 8), 'ftyp')
    assert.equal(bytes.indexOf('moof'), -1, 'fragments left in the file')
  }
  return { bytes, kind, name: download.suggestedFilename() }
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
  const { bytes, kind, name } = await take(p)
  const info = await opened(p, bytes, 'video/' + kind, 3.4)
  fs.writeFileSync(out + 'clip-frame.png', Buffer.from(info.frame, 'base64'))
  assert.deepEqual([info.width, info.height], [720, 1280])
  // The whole night, not only the moment of it: every step up to the verdict, and the hold.
  assert.ok(info.duration > 4 && info.duration <= 61, 'duration ' + info.duration)
  if (kind === 'mp4') assert.ok(Math.abs(headerSeconds(bytes) - info.duration) < 0.1)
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

// A campaign stage, filmed whole: stopped, interrupted and drawn again while it records.
async function whole(browser) {
  const p = await open(browser, { save: { seed: 1, starter: 3, run: { orderVersion: 4, round: 2 } } })
  await p.locator('#angle').fill('48')
  await lose(p)
  const before = await saved(p)
  const file = () => p.locator('[data-action=clip-file]').count()
  const toast = () => p.locator('.share-toast').innerText()
  // Stopped at once: nothing is kept.
  await press(p, 'clip')
  await state(p, ['recording'])
  await press(p, 'replay-stop')
  await state(p, ['ended'])
  assert.equal(await file(), 0)
  // Drawn again in another language half way: the same canvas goes on being filmed, to the end.
  await press(p, 'clip-save')
  await state(p, ['recording'])
  const since = Date.now()
  await p.waitForTimeout(3000)
  await p.evaluate(() => {
    window.filming = document.querySelector('#clip')
    const b = document.createElement('button')
    b.dataset.action = 'lang:es'
    document.querySelector('#panel').append(b)
    b.click()
  })
  assert.match(await toast(), /Grabando/)
  assert.equal(await p.evaluate(() => document.querySelector('#clip') === window.filming), true)
  await p.waitForTimeout(2000)
  const done = await p.locator('.replay').evaluate((el) => Number(el.style.getPropertyValue('--done')))
  assert.ok(done > 0.1 && done < 1, 'progress ' + done)
  await state(p, ['ready'])
  const wall = (Date.now() - since) / 1000
  const full = await take(p, 'whole-')
  const info = await opened(p, full.bytes, 'video/' + full.kind, -0.5)
  fs.writeFileSync(out + 'whole-last.png', Buffer.from(info.frame, 'base64'))
  assert.ok(info.duration > 10 && info.duration <= 61 && Math.abs(info.duration - wall) < 3, info.duration + ' s of ' + wall)
  assert.ok(info.colours > 20, 'the end of the clip is painted')
  if (full.kind === 'mp4') assert.ok(Math.abs(headerSeconds(full.bytes) - info.duration) < 0.1)
  console.log('whole turn: ' + info.duration.toFixed(2) + ' s, ' + Math.round(full.bytes.length / 1024) + ' KiB')
  // Stopped later, or sent to the background: what was filmed is kept.
  for (const how of ['stop', 'hidden']) {
    await press(p, 'replay-close')
    await press(p, 'clip')
    await state(p, ['recording'])
    await p.waitForTimeout(3000)
    if (how === 'stop') await press(p, 'replay-stop')
    else await p.evaluate(() => {
      Object.defineProperty(document, 'hidden', { get: () => true, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
      delete document.hidden
    })
    await state(p, ['ready'])
    assert.match(await toast(), how === 'stop' ? /listo/ : /segundo plano/)
    const part = await take(p, how + '-')
    const got = await opened(p, part.bytes, 'video/' + part.kind, -0.3)
    assert.ok(got.duration > 1.5 && got.duration < 6, how + ' ' + got.duration)
  }
  // The short moment is still what Watch again and V show.
  await press(p, 'replay-close')
  const started = Date.now()
  await p.keyboard.press('v')
  await state(p, ['ended'])
  assert.ok((Date.now() - started) / 1000 < 9)
  assert.deepEqual({ ...(await saved(p)), lang: before.lang }, before)
  await p.context().close()
  console.log('whole turn: stopped, redrawn, hidden')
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
    await press(p, 'clip')
    await state(p, ['ready'])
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
  const all = { scenes, clip, whole, fallback, sizes }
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
