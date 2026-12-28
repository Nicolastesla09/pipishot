// 3 AM Silent Mode in a real browser: `npm run build && npm start`, then
//   CHROME_BIN=/path/to/chromium node tests/silent-browser.cjs
// With the sign-in build (AUTH_REQUIRED=true npm run build) add `auth` to check the title gate.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { chromium } = require('playwright')
const url = process.env.GAME_URL || 'http://127.0.0.1:3000/'
const out = (process.env.SCREENSHOT_DIR || 'output/playwright/silent') + '/'
fs.mkdirSync(out, { recursive: true })
const errors = []
const SAVE = 'pipi-duck-1'
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }
const SIZES = [[320, 568], [390, 844], [844, 390], [1280, 720]]
const shot = (p, name) => p.screenshot({ path: out + name + '.png' })

async function open(browser, path = '', opts = PHONE, save = { seed: 145, starter: 3, run: { orderVersion: 2 } }) {
  const context = await browser.newContext(opts)
  const p = await context.newPage()
  p.setDefaultTimeout(15000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (e) => e.type() === 'error' && !/api\/|accounts\.google/.test(e.location().url) && errors.push(e.text()))
  await p.route('https://accounts.google.com/**', (r) => r.fulfill({ contentType: 'application/javascript', body: 'window.google={accounts:{id:{initialize(){},' +
    'renderButton(at){const b=document.createElement("button");b.textContent="Google fixture";at.append(b)},disableAutoSelect(){}}}}' }))
  await p.route('**/api/**', (r) =>
    r.fulfill({ json: r.request().url().includes('/auth/challenge') ? { clientId: 'synthetic', nonce: 'synthetic' }
      : r.request().url().includes('/auth/') ? { account: null } : { rank: 0, total: 0, myScore: 0, top: [] } }))
  if (save)
    await p.addInitScript(([key, value]) => {
      if (!sessionStorage.getItem('seeded')) localStorage.setItem(key, value)
      sessionStorage.setItem('seeded', '1')
    }, [SAVE, JSON.stringify(save)])
  await p.goto(url + path)
  await p.evaluate(() => document.fonts.ready)
  p.touch = await context.newCDPSession(p)
  return p
}
const touch = (p, type, ...points) =>
  p.touch.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) })
// The campaign’s pause menu re-reads the world rank, so its cache is not part of the career.
const saved = (p) => p.evaluate((key) => {
  const data = JSON.parse(localStorage.getItem(key))
  if (data) delete data.boardCache
  return data
}, SAVE)
const number = (p, selector) => p.locator(selector).getAttribute('aria-valuenow').then(Number)
const tank = (p) => number(p, '#tank')
const noise = (p) => number(p, '#noise')
const result = (p) => p.locator('dialog[data-mode=result][open] .silent-card')
// The box of the guidance line painted in the room, or null.
const guide = (p) => p.evaluate(() => JSON.parse(document.querySelector('#scene').dataset.guide || 'null'))
// The card ignores its buttons for a moment after it appears.
async function press(p, action) {
  await p.waitForFunction(() => !document.querySelector('dialog.settling'))
  await p.locator('dialog[open] [data-action=' + action + ']').last().click()
}
const flowing = async (p) => {
  const before = await tank(p)
  await p.waitForTimeout(350)
  return (await tank(p)) < before
}
// A point of the play field clear of every control.
const field = (p) => p.evaluate(() => {
  const clear = (x, y) => document.elementFromPoint(x, y)?.id === 'scene'
  for (let y = Math.round(innerHeight * 0.4); y > 0; y -= 8)
    if (clear(innerWidth * 0.3, y) && clear(innerWidth * 0.3 + 80, y)) return [Math.round(innerWidth * 0.3), y]
})
const dial = async (p) => [Number(await p.locator('#angle').inputValue()), Number(await p.locator('#power').inputValue())]

async function compactTitle(p) {
  const fits = await p.locator('#dialog-title').evaluate(el => {
    const style = getComputedStyle(el)
    return parseFloat(style.fontSize) <= 19 && el.offsetHeight <= parseFloat(style.lineHeight) + 1
  })
  assert.ok(fits, 'English 3 AM alarm fits on one line')
}

async function lose(p) {
  const size = p.viewportSize().width + 'x' + p.viewportSize().height
  // Times the alarm and the card in the page, and holds the frame as the light comes on so the
  // screenshot cannot race the door.
  await p.evaluate(() => {
    const frame = window.requestAnimationFrame.bind(window)
    let frozen = false, pending
    window.requestAnimationFrame = (cb) => (frozen ? ((pending = cb), 0) : frame(cb))
    window.thaw = () => {
      frozen = false // whoever kept hold of the wrapper gets frames again
      window.requestAnimationFrame = frame
      if (pending) frame(pending)
    }
    const meter = document.querySelector('#noise')
    window.seen = {}
    // Inspect the actual destination boxes on the game canvas, not the hidden source images.
    const scene = document.querySelector('#scene').getContext('2d')
    const paint = scene.drawImage
    scene.drawImage = function (image, ...args) {
      if (image.id === 'bowl' || image.id === 'silentFamily') {
        const [width, height] = args.slice(-2)
        window.seen[image.id] = width / height
      }
      return paint.call(this, image, ...args)
    }
    const watch = new MutationObserver(() => {
      if (!window.seen.lit && meter.classList.contains('lit')) window.seen.lit = frozen = true
      if (meter.getAttribute('aria-valuenow') === '100') window.seen.alarm ??= performance.now()
      if (document.querySelector('dialog[data-mode=result][open]')) {
        window.seen.card ??= performance.now()
        watch.disconnect()
      }
    })
    watch.observe(document.body, { subtree: true, attributes: true })
  })
  await p.keyboard.down('Space')
  await p.waitForFunction(() => window.seen.lit, null, { polling: 50 })
  await p.waitForTimeout(100)
  await shot(p, 'light-' + size)
  await p.evaluate(() => window.thaw())
  // The door opens and the family has the stage to itself before any card.
  await p.waitForFunction(() => window.seen.alarm, null, { polling: 50 })
  await p.waitForTimeout(900)
  await shot(p, 'family-' + size)
  const seen = await p.evaluate(() => window.seen)
  assert.ok(Math.abs(seen.bowl - 1) < 1e-6, 'undistorted porcelain')
  assert.ok(Math.abs(seen.silentFamily - 0.5) < 1e-6, 'family fills the doorway at its native aspect')
  await result(p).waitFor()
  await p.keyboard.up('Space')
  const gap = await p.evaluate(() => window.seen.card - window.seen.alarm)
  assert.ok(gap >= 1200, 'the family is seen before the card: ' + gap + ' ms')
  assert.match(await p.locator('#dialog-title').innerText(), /WHOLE HOUSE IS UP/i)
  await compactTitle(p)
  assert.match(await result(p).innerText(), /100/)
}

// Menu entry in the middle of a campaign stage, then lose, retry, win by one hand, and leave.
async function fromMenu(browser) {
  const p = await open(browser)
  // In the campaign a drag on the field only aims.
  const [x, y] = await field(p)
  await touch(p, 'touchStart', [x, y])
  await touch(p, 'touchMove', [x + 30, y])
  await p.waitForTimeout(300)
  await touch(p, 'touchEnd')
  assert.equal(await tank(p), 100)
  await p.keyboard.down('Space')
  await p.waitForFunction(() => Number(document.querySelector('#tank').getAttribute('aria-valuenow')) < 100)
  await p.keyboard.up('Space')
  await p.waitForTimeout(1300)
  await p.locator('#pause').click()
  const stage = { tank: await tank(p), dial: await dial(p), goal: await p.locator('#tip span').innerText() }
  assert.ok(stage.tank < 100)
  await shot(p, 'menu-entry')
  await press(p, 'silent')
  assert.match(p.url(), /mode=3am/)
  const before = await saved(p)
  assert.equal(before.run.active, true)
  assert.equal(await tank(p), 100)
  assert.ok(await guide(p), 'the guidance is up')
  assert.equal(await p.locator('#drink').isVisible(), false)
  assert.equal(await p.locator('#support').isVisible(), false)
  assert.deepEqual(await dial(p), [45, 23])
  await shot(p, 'opening-390x844')
  await lose(p)
  await shot(p, 'loss-390x844')
  await press(p, 'retry')
  assert.equal(await tank(p), 100)
  assert.equal(await noise(p), 0)
  assert.deepEqual(await dial(p), [45, 23])
  // One finger: hold, drag right for power, watch it go onto the porcelain, lift.
  const [fx, fy] = await field(p)
  await touch(p, 'touchStart', [fx, fy])
  await touch(p, 'touchMove', [fx + 32, fy])
  assert.ok((await dial(p))[1] >= 28)
  await p.waitForTimeout(700)
  await p.waitForFunction(() => !document.querySelector('#scene').dataset.guide, null, { timeout: 3000 }) // gone once the first shot lands
  await shot(p, 'porcelain-390x844')
  // Goal reached: he gets a moment of relief before the card.
  await p.waitForFunction(() => parseInt(document.querySelector('#tip span').textContent) >= 58, null, { polling: 50 })
  await p.waitForTimeout(700)
  assert.equal(await p.locator('dialog[open]').count(), 0, 'no card over the relief yet')
  await shot(p, 'relief-390x844')
  await result(p).waitFor()
  await touch(p, 'touchEnd')
  assert.match(await p.locator('#dialog-title').innerText(), /NOBODY WILL EVER KNOW/i)
  await shot(p, 'win-390x844')
  await press(p, 'leave-silent')
  assert.doesNotMatch(p.url(), /mode=3am/)
  assert.deepEqual(await saved(p), before, 'career untouched')
  assert.deepEqual({ tank: await tank(p), dial: await dial(p), goal: await p.locator('#tip span').innerText() }, stage)
  assert.equal(await p.locator('dialog[open]').getAttribute('data-mode'), 'pause')
  assert.equal(await p.locator('#noise').isVisible(), false)
  await press(p, 'resume')
  // Back in again and out by the menu, mid-shot.
  await p.locator('#pause').click()
  await press(p, 'silent')
  await p.keyboard.down('Space')
  await p.waitForTimeout(300)
  await p.keyboard.up('Space')
  await p.keyboard.press('Escape')
  const left = await p.locator('#clock').innerText()
  await p.waitForTimeout(1200)
  assert.equal(await p.locator('#clock').innerText(), left, 'the menu stops the clock')
  await press(p, 'leave-silent')
  assert.deepEqual(await saved(p), before)
  console.log('menu entry: lose, retry, one-finger win, leave: career unchanged')
  await p.context().close()
}

// At 45 degrees, 23% lands in water and 29% on porcelain. Neither should give the answer away.
async function direction(browser) {
  const p = await open(browser, '?mode=3am')
  assert.deepEqual(await dial(p), [45, 23])
  const cue = (power) => p.locator('#power').evaluate(async (slider, value) => {
    slider.value = value
    slider.dispatchEvent(new Event('input', { bubbles: true }))
    const c = document.querySelector('#scene').getContext('2d')
    const paint = c.drawImage, dots = []
    await new Promise(requestAnimationFrame)
    c.drawImage = function (image, ...args) {
      if (image.width === 40 && image.height === 40) {
        const [x, y, w, h] = args
        const { x: cx, y: cy } = c.getTransform().transformPoint({ x: x + w / 2, y: y + h / 2 })
        dots.push([cx, cy, ...image.getContext('2d').getImageData(20, 20, 1, 1).data])
      }
      return paint.call(this, image, ...args)
    }
    await new Promise(requestAnimationFrame)
    c.drawImage = paint
    return dots
  }, power)
  const dots = await cue(23)
  assert.equal(dots.length, 3)
  assert.ok(dots.every(([x, , red, , blue]) => x < PHONE.viewport.width * 0.4 && red > blue))
  assert.deepEqual(await cue(29), dots)
  await p.context().close()
}

async function fromLink(browser) {
  // A newcomer: straight into the room, no Starter, one press to play.
  const fresh = await open(browser, '?mode=3am', PHONE, null)
  assert.equal(await fresh.locator('dialog[open]').count(), 0)
  assert.equal(await fresh.locator('#skipStarter').isVisible(), false)
  assert.equal(await saved(fresh), null)
  await lose(fresh)
  assert.equal(await saved(fresh), null, 'nothing written')
  await press(fresh, 'leave-silent')
  assert.equal(await fresh.locator('#skipStarter').isVisible(), true, 'Starter is still to come')
  await fresh.context().close()
  // A half-played campaign stage is neither settled nor penalised by the link, reload included.
  const mid = { seed: 145, starter: 3, sr: 1200, bestScore: 500, attempt: { acc: 12 },
    run: { orderVersion: 2, round: 3, score: 700, streak: 2, active: true } }
  const p = await open(browser, '?mode=3am', PHONE, mid)
  await p.keyboard.down('Space')
  await p.waitForTimeout(500)
  await p.keyboard.up('Space')
  await p.reload()
  await p.waitForTimeout(400)
  assert.deepEqual(await saved(p), mid)
  await shot(p, 'link')
  console.log('link entry OK: no Starter, nothing settled')
  await p.context().close()
}

// The stream must stop whatever takes the finger away.
async function interruptions(browser) {
  const p = await open(browser, '?mode=3am')
  const fresh = async () => {
    if (await p.locator('dialog[open]').count()) await press(p, 'retry')
    else await p.keyboard.press('KeyR')
    await p.waitForFunction(() => document.querySelector('#tank').getAttribute('aria-valuenow') === '100')
  }
  const [x, y] = await field(p)
  await p.touchscreen.tap(x, y)
  await p.waitForFunction(() => Number(document.querySelector('#tank').getAttribute('aria-valuenow')) < 100)
  await p.waitForTimeout(400)
  assert.ok((await tank(p)) >= 94, 'a tap costs at most 5%: ' + (await tank(p)))
  await fresh()

  await touch(p, 'touchStart', [x, y])
  assert.ok(await flowing(p))
  const aimed = await dial(p)
  await touch(p, 'touchStart', [x, y], [x + 80, y])
  assert.equal(await flowing(p), false, 'second finger')
  await touch(p, 'touchMove', [x, y], [x + 150, y])
  assert.deepEqual(await dial(p), aimed, 'a pinch does not aim')
  assert.notEqual(await p.locator('#zoom [data-zoom=fit]').innerText(), 'Fit')
  await touch(p, 'touchEnd')
  await p.locator('#zoom [data-zoom=fit]').click()
  await fresh()

  await touch(p, 'touchStart', [x, y])
  assert.ok(await flowing(p))
  await touch(p, 'touchCancel')
  assert.equal(await flowing(p), false, 'pointercancel')
  await fresh()

  await p.evaluate(() => document.querySelector('#scene').addEventListener('gotpointercapture', (e) => (window.held = e.pointerId)))
  await touch(p, 'touchStart', [x, y])
  await touch(p, 'touchMove', [x + 2, y])
  assert.ok(await flowing(p))
  await p.evaluate(() => document.querySelector('#scene').releasePointerCapture(window.held))
  await touch(p, 'touchMove', [x + 4, y])
  assert.equal(await flowing(p), false, 'lostpointercapture')
  await touch(p, 'touchEnd')
  await fresh()

  await touch(p, 'touchStart', [x, y])
  assert.ok(await flowing(p))
  await p.setViewportSize({ width: 844, height: 390 })
  await p.waitForTimeout(250)
  assert.equal(await flowing(p), false, 'turned phone')
  await touch(p, 'touchEnd')
  await p.setViewportSize(PHONE.viewport)
  await fresh()

  await touch(p, 'touchStart', [x, y])
  assert.ok(await flowing(p))
  await p.evaluate(() => window.dispatchEvent(new Event('blur')))
  assert.equal(await p.locator('dialog[open]').getAttribute('data-mode'), 'pause', 'blur pauses')
  await touch(p, 'touchCancel') // as a phone does when another app takes over
  await press(p, 'resume')
  assert.equal(await flowing(p), false, 'blur')

  // The Fire button and the sliders still work.
  await fresh()
  await p.locator('#fire').hover()
  await p.mouse.down()
  assert.ok(await flowing(p))
  await p.mouse.up()
  await p.waitForTimeout(100)
  assert.equal(await flowing(p), false)
  console.log('tap, second finger, cancel, lost capture, resize, blur: the stream never sticks')
  await p.context().close()
}

// Nothing overlaps or leaves the screen, in the three languages.
async function sizes(browser) {
  for (const lang of ['en', 'es', 'zh']) {
    for (const [width, height] of SIZES) {
      const opts = width < 900 ? { viewport: { width, height }, hasTouch: true, isMobile: true } : { viewport: { width, height } }
      const p = await open(browser, '?mode=3am', opts, { seed: 145, starter: 3, lang, run: { orderVersion: 2 } })
      await p.waitForTimeout(300)
      const bad = await p.evaluate(() => {
        const ids = ['#logo', '#runBadge', '#tip', '#sound', '#pause', '#lang', '#zoom', '#noise', '#wcSign', '#tank',
          '#drink', '#support', '#angle', '#power', '#fire', '#notice']
        const seen = ids.map((id) => [id, document.querySelector(id)])
          .filter(([, el]) => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden')
          .map(([id, el]) => [id, el.getBoundingClientRect()])
        return seen.filter(([id, r]) => r.left < 0 || r.right > innerWidth + 0.5 || r.top < 0 || r.bottom > innerHeight + 0.5 ||
          seen.some(([other, b]) => other !== id && r.top < b.bottom - 0.5 && r.bottom > b.top + 0.5 &&
            r.right > b.left + 0.5 && r.left < b.right - 0.5)).map(([id]) => id)
      })
      const name = 'opening-' + lang + '-' + width + 'x' + height
      await shot(p, name)
      assert.deepEqual(bad, [], name)
      const g = await guide(p)
      assert.ok(g.x >= 0 && g.x + g.width <= width && g.y >= 0 && g.y + g.height <= height && g.size >= 11, name + JSON.stringify(g))
      // Clear of every control.
      const under = await p.evaluate((g) => ['#logo', '#runBadge', '#tip', '#pause', '#lang', '#zoom', '#noise', '#wcSign', '#tank', '#fire']
        .filter((id) => {
          const r = document.querySelector(id).getBoundingClientRect()
          return r.width && g.x < r.right && g.x + g.width > r.left && g.y < r.bottom && g.y + g.height > r.top
        }), g)
      assert.deepEqual(under, [], name)
      if (lang !== 'en' || width === 320) {
        await p.keyboard.down('Space')
        await result(p).waitFor()
        await p.keyboard.up('Space')
        if (lang === 'en') await compactTitle(p)
        await shot(p, 'loss-' + lang + '-' + width + 'x' + height)
        const clipped = await p.evaluate(() => [...document.querySelectorAll('#panel button, #panel h2, #panel dd, #panel dt')]
          .filter((el) => {
            // The heading is tilted, so only its place in the card can be measured.
            if (el.tagName !== 'H2') return el.scrollWidth > el.clientWidth + 1
            const r = el.firstElementChild.getBoundingClientRect(), card = document.querySelector('#panel').getBoundingClientRect()
            return r.left < card.left || r.right > card.right
          }).map((el) => el.textContent))
        assert.deepEqual(clipped, [], name)
        assert.ok(await p.locator('dialog[open] [data-action=retry]').isVisible())
      }
      await p.context().close()
    }
  }
  console.log('4 sizes x 3 languages: no overlap or clipping')
}

async function auth(browser) {
  const p = await open(browser)
  const button = p.locator('#accountGate .gate-3am')
  await button.waitFor()
  assert.match(await button.innerText(), /without waking the house/i)
  assert.ok(await button.locator('img').evaluate((img) => img.naturalWidth > 0))
  await shot(p, 'title-gate-390x844')
  for (const [width, height] of SIZES) {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(250)
    await p.locator('#accountGate').evaluate((gate) => (gate.scrollTop = 0))
    await shot(p, 'title-gate-' + width + 'x' + height)
    // The question and its picture are on the first screen, no scrolling.
    const [top, bottom] = await button.evaluate((el) => [el.getBoundingClientRect().top, el.getBoundingClientRect().bottom])
    assert.ok(top >= 0 && bottom <= height, width + 'x' + height + ': ' + top + '-' + bottom)
  }
  await p.setViewportSize(PHONE.viewport)
  const before = await saved(p)
  await button.click()
  await p.waitForTimeout(500)
  assert.equal(await p.locator('dialog[open]').count(), 0)
  await lose(p)
  await press(p, 'leave-silent')
  assert.deepEqual(await saved(p), before)
  await p.context().close()
  const link = await open(browser, '?mode=3am', PHONE, null)
  await link.waitForTimeout(600)
  assert.equal(await link.locator('dialog[open]').count(), 0, 'no login wall')
  await link.keyboard.down('Space')
  assert.ok(await flowing(link))
  await link.context().close()
  console.log('sign-in build: title gate entry and link with no login wall')
}

;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || ['/usr/bin/chromium'].find(require('node:fs').existsSync) })
  const all = { direction, fromMenu, fromLink, interruptions, sizes }
  const picked = process.argv.slice(2)
  try {
    for (const name of picked.length ? picked : Object.keys(all)) await (name === 'auth' ? auth : all[name])(browser)
    assert.deepEqual(errors, [])
    console.log('silent browser checks passed')
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
