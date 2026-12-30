const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const fs = require('node:fs')
const { chromium } = require('playwright')
const url = process.env.GAME_URL || 'http://127.0.0.1:3000/'
const out = process.env.SCREENSHOT_DIR || 'output/playwright/'
fs.mkdirSync(out, { recursive: true })
const errors = []
// Saves used by the checks pin the run's date, which decides the Reality Check stages.
const DAY = '2026-01-01' // picks stages 7, 12, 18, 22, 27, 36 and 39
const capture = (page, name) => page.screenshot({ path: out + name + '.png' })
async function load(browser, opts = {}, offline = false, mockedErrors = []) {
  const p = await browser.newPage(opts)
  p.setDefaultTimeout(12000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (e) => {
    if (e.type() !== 'error') return
    const expected = mockedErrors.some(([endpoint, status]) =>
      e.location().url.includes('/api/' + endpoint) &&
      e.text().startsWith('Failed to load resource: the server responded with a status of ' + status + ' '))
    if (!expected) errors.push(e.text())
  })
  if (offline) {
    // The offline win fixture needs a known first room without persistent storage.
    await p.evaluate(() => { Math.random = () => 145.5 / 0x7fffffff })
    await p.context().setOffline(true)
    await p.setContent(fs.readFileSync('./dist/index.html', 'utf8'))
    // Nothing can be saved here, so a newcomer it is: leave Starter the way a player would.
    await p.locator('#skipStarter').click()
  } else {
    await p.route('**/api/**', route => route.fulfill({ json: { rank: 0, total: 0, myScore: 0, top: [] } }))
    await p.addInitScript(() => {
      if (!localStorage.getItem('pipi-duck-1')) {
        localStorage.setItem('pipi-duck-1', JSON.stringify({ seed: 145, starter: 3, run: { orderVersion: 2 } }))
      }
    })
    await p.goto(url)
  }
  await p.evaluate(() => document.fonts.ready)
  return p
}
const overlaps = (p) => p.evaluate(() => {
      const ids = [
        '#logo',
        '#srBadge',
        '#runBadge',
        '#ranking',
        '#tip',
        '#drink',
        '#sound',
        '#hold',
        '#pause',
        '#tank',
        '#support',
        '#lang',
        '#zoom',
        '#fire',
        '#clock',
        '#wind',
        '#speed',
        '#grav',
        '#quake',
        '#drunkTag',
        '#notice',
        '#wcSign',
        '#angle',
        '#power',
      ]
      const visible = ids.filter((id) => {
        const el = document.querySelector(id)
        return el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden'
      })
      const rects = visible.map((id) => document.querySelector(id).getBoundingClientRect())
      return visible.filter((id, i) => {
        const r = rects[i]
        if (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight) return true
        return rects.some(
          (b, j) =>
            i !== j && !document.querySelector(id).contains(document.querySelector(visible[j])) &&
            !document.querySelector(visible[j]).contains(document.querySelector(id)) && r.top < b.bottom && r.bottom > b.top && r.right > b.left && r.left < b.right,
        )
      })
    })
async function pickLang(p, code, tap = false, menu = '#lang') {
  const press = (selector) => (tap ? p.locator(selector).tap() : p.locator(selector).click())
  await press(menu + ' .lang-btn')
  await press(menu + ' [role=option][data-lang=' + code + ']')
}
async function layout(browser) {
  const p = await load(browser)
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [412, 915],
    [768, 1024],
    [1024, 768],
    [1440, 900],
    [1280, 720],
    [844, 390],
    [667, 375],
    [568, 320],
  ]) {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(180)
    const issues = await overlaps(p)
    await capture(p, width + 'x' + height)
    assert.deepEqual(
      issues,
      [],
      width + ' px · controls overlap or outside viewport ' + issues.join(', '),
    )
  }
  console.log('10 responsive sizes OK')
  await p.close()
}
// Quake, lid, low-gravity and haunted stages: they load cleanly, their read-outs fit every
// screen, and each new feature is captured at the moment it is on show.
async function hazards(browser) {
  const { levelAt } = await import('../src/levels.js')
  const { quakeState, lidState, ghostAlpha } = await import('../src/hazards.js')
  const { realityPick } = await import('../src/reality.js')
  const find = (test) => {
    for (let seed = 1; seed < 4000; seed++)
      for (let round = 0; round < 43; round++) {
        if (realityPick(DAY, round)) continue
        const l = levelAt(round, seed, 'en', 2)
        if (!l.dog && !l.drunk && !l.boss && !l.pest && test(l)) return { seed, round, l }
      }
    throw new Error('no such stage')
  }
  const moment = (l, test) => {
    for (let t = 1.5; t < 60; t += 0.05) if (test(l, t)) return t
    throw new Error('it never happens')
  }
  const p = await load(browser, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
  await p.clock.install()
  const open = async (stage) => {
    await setSave(p, { seed: stage.seed, sound: false, run: { orderVersion: 2, round: stage.round, day: DAY } })
    await p.evaluate(() => document.fonts.ready)
  }
  const shot = async (name, match, at = () => 2) => {
    const stage = find(match)
    await open(stage)
    await p.clock.runFor(Math.round(moment(stage.l, at) * 1000))
    await capture(p, 'new_' + name)
  }
  const later = (l, t) => t >= 2
  await shot('bamboo', (l) => l.room === 40, later)
  await shot('japanese', (l) => l.room === 41, later)
  await shot('haunted', (l) => l.room === 42, (l, t) => t > 2 && !ghostAlpha(l.ghost, t) && !lidState(l, t).shut)
  await shot('haunted_eye', (l) => l.room === 42, (l, t) => ghostAlpha(l.ghost, t) === 1 && ghostAlpha(l.ghost, t - 0.6) > 0)
  await shot('quake', (l) => !!l.quake, (l, t) => quakeState(l, t - 0.4).phase === 'burst' && quakeState(l, t).phase === 'burst')
  await shot('lid_closed', (l) => !!l.lid && !l.ghost && !l.space, (l, t) => lidState(l, t).closed && lidState(l, t - 0.3).closed)

  // Arcade stages show no velocity, only the low-gravity chip.
  await open(find((l) => l.weather === 'lowgrav'))
  await p.clock.runFor(1500)
  await p.keyboard.down('Space')
  await p.clock.runFor(900)
  assert.equal(await p.locator('#speed').isVisible(), false)
  assert.match(await p.locator('#grav').innerText(), /^g 5\.4\u2009m\/s²$/)
  assert.match(await p.locator('#wind').innerText(), /Wind|Low/i)
  await capture(p, 'new_lowgrav_firing')
  await p.keyboard.up('Space')

  const calm = find((l) => !l.weather || l.weather === 'calm')
  await setSave(p, { seed: calm.seed, sound: false, run: { orderVersion: 2, round: calm.round, day: DAY,
    bottles: 3, bottleTypes: ['classic', 'zen', 'xl'] } })
  await p.keyboard.down('Space')
  await p.clock.runFor(1200)
  await p.keyboard.up('Space')
  await p.clock.runFor(1500)
  await p.keyboard.press('b')
  await p.clock.runFor(150)
  assert.match(await p.locator('#drink').innerText(), /Lavender tea/)
  await capture(p, 'new_drinks')

  await open(find((l) => !l.weather || l.weather === 'calm'))
  await p.clock.runFor(300)
  await p.locator('#angle').fill('-160')
  await p.keyboard.down('Space')
  await p.clock.runFor(700)
  await capture(p, 'new_taunt')
  await p.keyboard.up('Space')

  for (const stage of [find((l) => !!l.quake && !!l.weather && l.weather !== 'calm'),
    find((l) => l.weather === 'lowgrav')]) {
    await open(stage)
    for (const [width, height] of [[320, 568], [390, 844], [844, 390], [568, 320], [1280, 720]]) {
      await p.setViewportSize({ width, height })
      await p.clock.runFor(400)
      await capture(p, 'hud_' + (stage.l.quake ? 'quake_' : 'lowgrav_') + width)
      assert.deepEqual(await overlaps(p), [], stage.l.name + ' at ' + width)
    }
  }
  console.log('Quake, lid, low-gravity and haunted stages OK')
  await p.close()
}
async function win(p) {
  const angle = p.locator('#angle')
  await angle.press('Home')
  assert.equal(await angle.inputValue(), '-180')
  await angle.press('End')
  assert.equal(await angle.inputValue(), '180')
  await p.keyboard.press('r')
  // Stage-1 goal is now >= 50%: power 70 (not 72, which overshoots the lid) is the clean shot.
  for (let i = 0; i < 2; i++) await p.keyboard.press('ArrowRight')
  assert.equal(await p.inputValue('#power'), '70')
  await p.keyboard.press('r')
  assert.match(await p.locator('#notice').innerText(), /Retry already used/)
  assert.equal(await p.inputValue('#power'), '70')
  await p.keyboard.down('Space')
  for (const [i, percent] of [76, 51, 26].entries()) {
    // With a >= 50% first-star goal the stage can clear before the tank gets this low.
    await p.waitForFunction(
      (percent) =>
        +document.querySelector('#tank').getAttribute('aria-valuenow') <= percent ||
        document.querySelector('dialog')?.open,
      percent,
    )
    if (await p.evaluate(() => document.querySelector('dialog')?.open)) break
    await p.keyboard.press('b')
    assert.equal(await p.locator('#drink i.empty').count(), i + 1)
  }
  await capture(p, 'shoot')
  await p.locator('dialog').waitFor()
  await p.keyboard.up('Space')
  assert.match(await p.locator('dialog').innerText(), /NEXT CHALLENGE/i)
}
async function pinch(browser) {
  const p = await load(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  const cdp = await p.context().newCDPSession(p)
  // Chromium aligns touch moves to frames: let each one land before reading the HUD.
  async function touch(type, points = []) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touch' + type,
      touchPoints: points.map(([x, y, id]) => ({ x, y, id })),
    })
    await p.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
  }
  const label = p.locator('#zoom [data-zoom=fit]')
  const aim = () => p.evaluate(() => [
    document.querySelector('#degrees').textContent, document.querySelector('#percent').textContent])
  const fitText = await label.innerText()
  const y = 360
  const pair = (gap) => [[195 - gap / 2, y, 1], [195 + gap / 2, y, 2]]
  // The first finger drifts before the second lands; the aim must snap back.
  async function gesture(from, to) {
    const before = await aim()
    const [first, second] = pair(from)
    await touch('Start', [first])
    await touch('Move', [[first[0] + 24, first[1] + 24, 1]])
    assert.notDeepEqual(await aim(), before)
    await touch('Move', [first])
    await touch('Move', [[first[0] + 12, first[1] + 12, 1]])
    await touch('Start', [[first[0] + 12, first[1] + 12, 1], second])
    assert.deepEqual(await aim(), before, 'second finger restores the aim')
    for (let i = 1; i <= 5; i++) await touch('Move', pair(from + ((to - from) * i) / 5))
    assert.deepEqual(await aim(), before, 'pinching keeps the aim')
    return before
  }
  let before = await gesture(100, 130)
  const zoomedIn = parseInt(await label.innerText())
  assert.ok(zoomedIn > 100 && zoomedIn < 150, 'pinch out zooms in: ' + zoomedIn)
  // Lift one finger (CDP: touchEnd lists the points that lift) and drag the other.
  await touch('End', [pair(130)[1]])
  await touch('Move', [[60, 440, 1]])
  await touch('Move', [[260, 250, 1]])
  assert.deepEqual(await aim(), before, 'a leftover finger does not aim')
  await touch('End')
  assert.equal(await label.innerText(), zoomedIn + '%')
  await gesture(60, 300)
  assert.equal(await label.innerText(), '150%')
  await touch('End')
  await gesture(300, 40)
  assert.equal(await label.innerText(), '60%')
  await touch('End')
  // One finger still aims and never zooms.
  before = await aim()
  await touch('Start', [[150, y, 1]])
  await touch('Move', [[190, y + 30, 1]])
  await touch('End')
  assert.notDeepEqual(await aim(), before)
  assert.equal(await label.innerText(), '60%')
  // A finger held on Fire is not a scene touch: the scene finger aims.
  const f = await p.locator('#fire').boundingBox()
  const fire = [f.x + f.width / 2, f.y + f.height / 2, 3]
  before = await aim()
  await touch('Start', [fire])
  await touch('Start', [fire, [150, y, 4]])
  await touch('Move', [fire, [110, y - 30, 4]])
  await touch('End')
  assert.notDeepEqual(await aim(), before)
  assert.equal(await label.innerText(), '60%')
  await label.tap()
  assert.equal(await label.innerText(), fitText)
  await p.close()
  console.log('Pinch zoom, aim restore, 60-150% clamp and one-finger aim OK')
}
async function wheel(browser) {
  const p = await load(browser, { viewport: { width: 1280, height: 760 } })
  const label = p.locator('#zoom [data-zoom=fit]')
  const aim = () => p.evaluate(() => [
    document.querySelector('#degrees').textContent, document.querySelector('#percent').textContent])
  const frames = () => p.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
  const zoom = async () => parseInt(await label.innerText())
  const fitText = await label.innerText()
  const before = await aim()
  const x = 640
  const y = 300
  assert.equal(await p.evaluate(([x, y]) => document.elementFromPoint(x, y).id, [x, y]), 'scene')
  await p.mouse.move(x, y)
  async function roll(delta, times = 1) {
    for (let i = 0; i < times; i++) {
      await p.mouse.wheel(0, delta)
      await frames()
    }
  }
  await roll(-100)
  await p.waitForFunction(() => parseInt(document.querySelector('#zoom [data-zoom=fit]').textContent) > 100)
  await roll(100, 2)
  assert.ok(await zoom() < 100, 'wheel down zooms out')
  await label.click()
  assert.equal(await label.innerText(), fitText)
  await p.mouse.move(x, y)
  await roll(-5, 10)
  assert.ok(await zoom() > 100, 'small trackpad deltas add up')
  await roll(-2000)
  assert.equal(await label.innerText(), '150%')
  await roll(2000)
  assert.equal(await label.innerText(), '60%')
  assert.deepEqual(await aim(), before, 'the wheel never changes the aim')
  await p.locator('#pause').click()
  await p.mouse.move(x, y)
  await roll(-100, 3)
  assert.equal(await label.innerText(), '60%', 'no zoom while paused')
  assert.deepEqual(await aim(), before)
  await p.keyboard.press('Escape')
  await label.click()
  assert.equal(await label.innerText(), fitText)
  await p.close()
  console.log('Wheel zoom, trackpad deltas, 60-150% clamp, unchanged aim and pause guard OK')
}
async function desktop(browser) {
  const p = await load(browser, { viewport: { width: 1280, height: 760 } })
  const meter = p.locator('#tank')
  const remaining = async () => Number(await meter.getAttribute('aria-valuenow'))
  const dialog = p.locator('dialog')
  const click = (name) => p.getByRole('button', { name, exact: true }).click()
  // The dialog only lists the global top, so give it one row (later routes win).
  await p.route('**/api/**', route => route.fulfill({
    json: { rank: 0, total: 1, myScore: 0, top: [{ name: 'Ana', score: 900, rank: 1 }] },
  }))
  await click('Sound')
  assert.equal(await p.locator('#sound').getAttribute('aria-pressed'), 'false')
  await p.keyboard.press('ArrowUp')
  assert.equal(await p.inputValue('#angle'), '49')
  await p.mouse.move(540, 320)
  await p.mouse.down()
  await p.mouse.move(620, 370, { steps: 4 })
  await p.mouse.up()
  assert.ok(Number(await p.inputValue('#angle')) < 48)
  assert.ok(Number(await p.inputValue('#power')) > 70)
  await p.keyboard.down('Space')
  await p.waitForTimeout(550)
  await p.keyboard.press('Escape')
  await p.keyboard.up('Space')
  await dialog.waitFor()
  const pausedAt = await remaining()
  assert.ok(pausedAt < 100 && pausedAt > 0)
  await p.waitForTimeout(350)
  assert.equal(await remaining(), pausedAt)
  await capture(p, 'pause')
  await click('Resume')
  // New Run starts over at the first tap.
  await p.keyboard.press('Escape')
  await dialog.waitFor()
  await click('New Run')
  await dialog.waitFor({ state: 'hidden' })
  assert.equal(await remaining(), 100)
  const reset = await p.evaluate(() => JSON.parse(localStorage.getItem('pipi-duck-1')))
  assert.equal(reset.run.orderVersion, 12)
  assert.notEqual(reset.seed, 145)
  // Use a reproducible opening for the fixed-angle win assertions below.
  await setSave(p, {
    ...reset,
    seed: 145,
    attempt: null,
    run: { ...reset.run, orderVersion: 2, active: false, retried: false },
  })
  await win(p)
  await capture(p, 'win')
  await dialog.getByRole('button', { name: 'Ranking' }).click()
  await p.locator('tbody tr').first().waitFor()
  await capture(p, 'ranking')
  assert.equal(await p.locator('tbody tr').count(), 1)
  await p.keyboard.press('Escape')
  assert.ok(await dialog.getByRole('button', { name: 'Ranking' }).isVisible())
  await click('Next Challenge')
  await p.reload()
  assert.equal(await p.locator('#sound').getAttribute('aria-pressed'), 'false')
  await p.locator('#ranking').click()
  await p.locator('tbody tr').first().waitFor()
  assert.equal(await p.locator('tbody tr').count(), 1)
  await p.keyboard.press('Escape')
  await p.locator('#power').press('Home')
  assert.equal(await p.inputValue('#power'), '10')
  const btn = await p.locator('#fire').boundingBox()
  await p.mouse.move(btn.x + 20, btn.y + 30)
  await p.mouse.down()
  await dialog.waitFor()
  await p.mouse.up()
  await capture(p, 'loss')
  assert.match(await dialog.innerText(), /RUN OVER/i)
  await dialog.getByText('New Run', { exact: true }).click()
  assert.equal(await remaining(), 100)
  assert.equal(await p.inputValue('#power'), '68')
  console.log('Desktop aim, key hold, pause, win, unlock, saved audio, mouse hold, loss and replay OK')
  await p.close()
}
async function touch(browser) {
  const p = await load(browser, {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  })
  const cdp = await p.context().newCDPSession(p)
  function touch(type, points = []) {
    return cdp.send('Input.dispatchTouchEvent', {
      type: 'touch' + type,
      touchPoints: points.map(([x, y, id], order) => ({ x, y, id: id ?? order })),
    })
  }
  await touch('Start', [[144, 338]])
  await touch('Move', [[166, 361]])
  await touch('End')
  assert.ok(Number(await p.inputValue('#power')) > 70)
  assert.ok(Number(await p.inputValue('#angle')) < 48)
  await p.locator('#pause').tap()
  await p.getByRole('button', { name: /Retry stage/ }).tap()
  await p.locator('dialog').waitFor({ state: 'hidden' })
  await capture(p, 'touch-start')
  // Aim away from the bowl so a lucky win cannot open the results dialog
  // during this input test.
  await p.locator('#angle').press('Home')
  const boost = await p.locator('#drink').boundingBox()
  const bottle = [Math.round(boost.x + boost.width * 0.5), Math.round(boost.y + boost.height * 0.5)]
  await p.locator('#drink').tap()
  assert.equal(await p.locator('#drink .empty').count(), 0)
  const b = await p.locator('#fire').boundingBox()
  const finger = [Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2)]
  const tank = p.locator('#tank')
  const waterRemaining = async () => Number(await tank.getAttribute('aria-valuenow'))
  // Sample both sides of the same pointer event. The held stream drains the
  // tank between separate driver calls, including while the drink finger is down.
  const drinkMeasure = await p.evaluateHandle(() => {
    const button = document.querySelector('#drink')
    const tank = document.querySelector('#tank')
    const measure = {}
    const read = () => ({
      water: Number(tank.getAttribute('aria-valuenow')),
      used: button.querySelectorAll('.empty').length,
    })
    button.addEventListener('pointerdown', () => { measure.before = read() }, { capture: true, once: true })
    button.addEventListener('pointerdown', () => { measure.after = read() }, { once: true })
    return measure
  })
  await touch('Start', [finger])
  await p.waitForFunction(() => Number(document.querySelector('#tank').getAttribute('aria-valuenow')) <= 65)
  // Only the new contact is needed. Its ID is separate from the held fire contact.
  await touch('Start', [[...bottle, 1]])
  const { before, after } = await drinkMeasure.jsonValue()
  await drinkMeasure.dispose()
  assert.ok(before && after, 'the second finger reached the drink button')
  assert.ok(before.water > 0 && before.water <= 65, 'the tank has room for the full refill')
  assert.deepEqual({ before: before.used, after: after.used }, { before: 0, after: 1 })
  assert.equal(after.water - before.water, 35, 'one bottle restores 35 percentage points')
  await p.waitForFunction(refilled => Number(document.querySelector('#tank').getAttribute('aria-valuenow')) < refilled, after.water)
  // Chromium ends the explicitly listed contact. Leave the drink finger down
  // while releasing fire, then verify that the stream stops.
  await touch('End', [finger])
  await p.locator('#fire.held').waitFor({ state: 'detached' })
  const stoppedAt = await waterRemaining()
  await p.waitForTimeout(250)
  assert.equal(await waterRemaining(), stoppedAt)
  await touch('End', [[...bottle, 1]])
  assert.equal(await p.locator('#drink .empty').count(), 1, 'finger release does not consume another bottle')
  await touch('Start', [finger])
  await touch('Start', [[162, 345, 1]])
  await touch('Move', [finger, [189, 345]])
  assert.ok(Number(await p.inputValue('#power')) > 70)
  await p.waitForFunction(previous => Number(document.querySelector('#tank').getAttribute('aria-valuenow')) < previous, stoppedAt)
  await touch('End')
  // Let the minimum burst finish before sampling the stopped tank.
  await p.waitForTimeout(250)
  const water = await waterRemaining()
  assert.ok(water > 0 && water < stoppedAt)
  await capture(p, 'touch-shoot')
  await p.waitForTimeout(250)
  assert.equal(await waterRemaining(), water)
  await p.locator('#pause').tap()
  await capture(p, 'touch-pause')
  await p.getByRole('button', { name: 'Ranking', exact: true }).last().tap()
  await capture(p, 'touch-select')
  console.log('Touch drag, multitouch hold + aim, release and dialogs OK')
  await p.close()
}
async function offline(browser) {
  const p = await load(browser, { viewport: { width: 1024, height: 768 } }, true)
  assert.ok(
    await p.evaluate(() =>
      ['#sky', '#rooms', '#portrait', '#bowl', '#logo'].every(
        (id) => document.querySelector(id).naturalWidth > 0,
      ),
    ),
  )
  await win(p)
  await capture(p, 'offline')
  console.log('Self-contained HTML, offline and no persistent storage, won level 1 OK')
  await p.close()
}
// Every room and men's room paints, from its stand-in and then from its picture, and a career on a
// picture stage fetches it from the server.
async function scenes(browser) {
  const { build } = await import('esbuild')
  const bundle = await build({
    stdin: {
      contents: `import { paintRoom } from './src/room.js'
        import { paintRestroom } from './src/bossroom.js'
        import { picture } from './src/scenes.js'
        import { levelAt } from './src/levels.js'
        import { FIXTURES } from './src/fixtures.js'
        import { fixtureSprite } from './src/fixtureart.js'
        window.kit = { paintRoom, paintRestroom, picture, levelAt, FIXTURES, fixtureSprite }`,
      resolveDir: '.',
    },
    bundle: true, write: false, format: 'iife',
  })
  const p = await load(browser, { viewport: { width: 1280, height: 720 } })
  await p.addScriptTag({ content: bundle.outputFiles[0].text })
  const painted = await p.evaluate(async () => {
    const { paintRoom, paintRestroom, picture, levelAt } = window.kit
    const loaded = async (name) => {
      for (let i = 0; i < 200 && !picture(name); i++) await new Promise((r) => setTimeout(r, 20))
      return !!picture(name)
    }
    const mens = []
    for (let i = 0; mens.length < 14 && i < 43; i++) {
      const level = levelAt(i, 5, 'en', 3)
      if (level.boss) mens.push(level)
    }
    let count = 0
    for (const [w, h] of [[390, 844], [1280, 720]]) {
      const c = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d')
      const ground = h - 130
      const shot = () => c.canvas.toDataURL()
      for (let room = 0; room < 55; room++) {
        paintRoom(c, document.querySelector(room ? '#rooms' : '#sky'), w, h, ground, h / 6, room)
        count++
        if (room < 43 || w > 390) continue
        const standIn = shot()
        if (!(await loaded('room-' + room))) throw new Error('no picture for room ' + room)
        paintRoom(c, null, w, h, ground, h / 6, room)
        if (shot() === standIn) throw new Error('the picture of room ' + room + ' is not used')
      }
      for (const level of mens) {
        const m = { w, h, ground, sx: 90, sy: 90, u: 90, X: (x) => w / 2 + (x - 4) * 90, Y: (y) => ground - y * 90 }
        if (!paintRestroom(c, m, level)) throw new Error('men\'s room ' + level.boss.look)
        count++
        if (level.boss.look >= 3 && !(await loaded('wc-' + level.boss.look))) throw new Error('no picture ' + level.boss.look)
        paintRestroom(c, m, level)
      }
    }
    return count
  })
  assert.equal(painted, 2 * (55 + 14))
  // Every fixture picture is served, loads, and is what the game is handed, both layers or neither.
  const fixtures = await p.evaluate(async () => {
    const { picture, FIXTURES, fixtureSprite } = window.kit
    const done = []
    for (const f of FIXTURES) {
      const names = [f.id + '-back', f.id + '-front']
      for (let i = 0; i < 200 && !names.map((n) => picture(n)).every(Boolean); i++) await new Promise((r) => setTimeout(r, 20))
      const sprite = fixtureSprite(f.id)
      const used = [sprite.back, sprite.front].map((el) => (el.src || '').split('/scenes/')[1])
      if (used.join() !== names.map((n) => n + '.webp').join()) throw new Error(f.id + ' draws ' + used)
      done.push(...names)
    }
    return done
  })
  assert.equal(fixtures.length, 24)
  for (const name of fixtures) assert.equal((await p.request.get(url + 'scenes/' + name + '.webp')).status(), 200, name)
  for (const [name, status] of [['room-43', 200], ['wc-13', 200], ['wc-1', 404], ['room-55', 200], ['room-69', 200], ['room-79', 404], ['man-15', 200], ['toilet-eggshell', 200], ['toilet-classic', 404]])
    assert.equal((await p.request.get(url + 'scenes/' + name + '.webp')).status(), status, name)
  // In the game: a picture room and a fetched men's room, on a phone and a desktop.
  const { levelAt } = await import('../src/levels.js')
  const find = (test) => {
    for (let seed = 1; seed < 500; seed++)
      for (let round = 0; round < 43; round++) {
        const level = levelAt(round, seed, 'en', 3, DAY)
        if (test(level, round)) return { seed, round, level }
      }
  }
  for (const [name, stage] of [
    ['room', find((l, i) => i > 2 && !l.boss && !l.reality && l.room >= 43)],
    ['wc', find((l) => l.boss && l.boss.look >= 3)],
  ]) {
    for (const [width, height] of [[390, 844], [1280, 720]]) {
      await p.setViewportSize({ width, height })
      const fetched = []
      const seen = (r) => r.url().includes('/scenes/') && fetched.push(r.url().split('/scenes/')[1])
      p.on('request', seen)
      await setSave(p, { seed: stage.seed, sound: false, run: { orderVersion: 3, round: stage.round, day: DAY } })
      await p.waitForTimeout(900)
      p.off('request', seen)
      const file = name === 'room' ? `room-${stage.level.room}.webp` : `wc-${stage.level.boss.look}.webp`
      assert.ok(fetched.includes(file), `${file} in ${fetched}`)
      const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('pipi-duck-1')))
      assert.ok(saved.seen.length, 'the stage is remembered')
      await capture(p, `scene_${name}_${width}x${height}`)
    }
  }
  await p.close()
  // On a fixture stage the game draws the two pictures; with one of them missing, neither.
  const stage = find((l) => !l.boss && !l.reality && l.fixture)
  const layers = [stage.level.fixture + '-back.webp', stage.level.fixture + '-front.webp']
  for (const missing of [null, layers[1]]) {
    const q = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    q.on('pageerror', (e) => errors.push(e.message))
    await q.route('**/api/**', (route) => route.fulfill({ json: { rank: 0, total: 0, myScore: 0, top: [] } }))
    if (missing) await q.route('**/scenes/' + missing, (route) => route.fulfill({ status: 404 }))
    await q.addInitScript((save) => {
      localStorage.setItem('pipi-duck-1', JSON.stringify(save))
      window.drawn = new Set()
      const draw = CanvasRenderingContext2D.prototype.drawImage
      CanvasRenderingContext2D.prototype.drawImage = function (source, ...rest) {
        if (this.canvas.id === 'scene') window.drawn.add(source.src ? source.src.split('/scenes/')[1] || 'page' : 'painted')
        return draw.call(this, source, ...rest)
      }
    }, { seed: stage.seed, starter: 3, sound: false, run: { orderVersion: 3, round: stage.round, day: DAY } })
    await q.goto(url)
    await q.waitForTimeout(1500)
    await q.evaluate(() => window.drawn.clear())
    await q.waitForTimeout(500)
    const drawn = await q.evaluate(() => [...window.drawn])
    for (const file of layers) assert.equal(drawn.includes(file), !missing, `${file} drawn with ${missing} missing: ${drawn}`)
    if (missing) assert.ok(drawn.includes('painted'), 'the drawing stands in: ' + drawn)
    await capture(q, 'fixture_' + (missing ? 'drawn' : 'picture'))
    await q.close()
  }
  console.log('Every room and men\'s room paints; pictures are served, fetched and drawn OK')
}
// Reality Check: the banner, the reframed life-size stage and the velocity chip, which arcade stages
// never show.
// Stage 3 is always the first boss: the men's room, forced by the save.
async function bossRestroom(browser) {
  const p = await load(browser, { viewport: { width: 1280, height: 649 } })
  await p.clock.install()
  // Seed after the outgoing page has finished saving its last attempt.
  await p.addInitScript(day => {
    localStorage.setItem('pipi-duck-1', JSON.stringify({
      starter: 3, seed: 145, sound: false, lang: sessionStorage.getItem('bossLang'),
      run: { orderVersion: 2, round: 2, day },
    }))
  }, DAY)
  const words = { en: 'BOSS IN THE RESTROOM', es: 'EL JEFE EN EL BAÑO', zh: '老板也在洗手间' }
  for (const [width, height] of [[320, 568], [360, 740], [568, 320], [1280, 649]]) {
    await p.setViewportSize({ width, height })
    for (const lang of ['es', 'zh', 'en']) {
      await p.evaluate(lang => sessionStorage.setItem('bossLang', lang), lang)
      await p.reload()
      await p.evaluate(() => document.fonts.ready)
      await p.clock.runFor(700)
      assert.match(await p.locator('#clock').innerText(), /15s$/)
      const banner = p.locator('#realityBanner')
      assert.equal(await banner.locator('b').innerText(), words[lang])
      const box = await banner.boundingBox()
      assert.ok(box.x >= 0 && box.x + box.width <= width, lang + ' banner fits ' + JSON.stringify(box))
    }
    const size = width + 'x' + height
    await p.clock.runFor(3300)
    assert.deepEqual(await overlaps(p), [])
    await capture(p, 'boss_turned_' + size)
    await p.reload()
    await p.clock.runFor(2000)
    await p.keyboard.down('Space')
    await p.clock.runFor(600)
    assert.match(await p.locator('#speed').innerText(), /^v \d\.\d\u2009m\/s$/)
    assert.deepEqual(await overlaps(p), [])
    await capture(p, 'boss_firing_' + size)
    await p.keyboard.up('Space')
  }
  await p.close()
  console.log('Boss restroom: banner in three languages, turn, firing and framing OK')
}
// The start notice and the tag over the toilet both say what it takes to pass.
async function goalHints(browser) {
  const p = await load(browser, { viewport: { width: 1280, height: 760 } })
  await p.clock.install()
  const words = {
    en: [/^Land (\d+)% to pass this stage$/, /^Get (\d+)% down the drain hole to pass$/],
    es: [/^Acierta el (\d+)% para superar la fase$/, /^Mete el (\d+)% por el desagüe para superar$/],
    zh: [/^命中 (\d+)% 即可过关$/, /^让 (\d+)% 流进排水口即可过关$/],
  }
  for (const [width, height] of [[320, 568], [568, 320], [390, 844], [1280, 760]]) {
    await p.setViewportSize({ width, height })
    for (const [round, urinal] of [[0, 0], [4, 1]]) {
      for (const lang of ['en', 'es', 'zh']) {
        await setSave(p, { seed: 145, sound: false, lang, run: { orderVersion: 2, round, day: DAY } })
        await p.evaluate(() => document.fonts.ready)
        await p.clock.runFor(3200)
        const size = width + 'x' + height + ' ' + lang + ' stage ' + (round + 1)
        const note = await p.locator('#notice').innerText()
        const goal = note.match(words[lang][urinal])?.[1]
        assert.ok(goal, size + ' notice: ' + note)
        assert.equal(await p.locator('#tip span').innerText(), '0 / ' + goal + '%', size)
        const tag = JSON.parse(await p.locator('#scene').getAttribute('data-goal-tag'))
        assert.equal(tag.text, { en: 'Need ', es: 'Meta ', zh: '需 ' }[lang] + goal + '%', size)
        const hud = await p.evaluate(() => Math.max(...['header', '#env-hud'].map((s) => document.querySelector(s).getBoundingClientRect().bottom)))
        assert.ok(tag.x >= 0 && tag.x + tag.width <= width && tag.y >= hud, size + ' tag ' + JSON.stringify(tag) + ' under ' + hud)
        assert.deepEqual(await overlaps(p), [], size)
        await capture(p, 'goal_' + width + 'x' + height + '_' + (urinal ? 'urinal' : 'toilet') + '_' + lang)
      }
      await p.clock.runFor(1500)
      assert.equal(await p.locator('#notice').innerText(), '', 'the notice leaves')
    }
  }
  // Wasting half the tank brings the second notice.
  await setSave(p, { seed: 145, sound: false, lang: 'en', run: { orderVersion: 2, round: 0, day: DAY } })
  await p.clock.runFor(4600)
  await p.locator('#angle').press('End')
  await p.keyboard.down('Space')
  for (let i = 0; i < 200 && +(await p.locator('#tank').getAttribute('aria-valuenow')) > 49; i++) await p.clock.runFor(100)
  assert.match(await p.locator('#notice').innerText(), /^\d+% landed, \d+% to pass$/)
  await p.keyboard.up('Space')
  await p.close()
  console.log('Goal notice, scene tag and HUD goal in three languages OK')
}
// New Run takes one tap, but never from a card that has only just opened.
async function newRunSafety(browser) {
  const p = await load(browser, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
  await p.clock.install()
  const card = p.locator('dialog[data-mode=result]')
  const button = (action) => p.locator('#panel [data-action=' + action + ']')
  const run = () => p.evaluate(() => JSON.parse(localStorage.getItem('pipi-duck-1')).run)
  const mode = () => p.evaluate(() => {
    const d = document.querySelector('dialog')
    return d.open ? d.dataset.mode : ''
  })
  // A raw click where the button is, without Playwright waiting for it to accept.
  const poke = async (action, count = 1) => {
    const box = await button(action).boundingBox()
    await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { clickCount: count })
  }
  const settling = () => p.evaluate(() => document.querySelector('dialog').classList.contains('settling'))
  const shots = async (name) => {
    for (const [width, height] of [[390, 844], [320, 568], [568, 320]]) {
      await p.setViewportSize({ width, height })
      await p.mouse.move(1, 1) // a hovered key lifts, which would skew the measurement
      await p.clock.runFor(100)
      await p.waitForTimeout(250)
      const size = width + 'x' + height
      const boxes = await p.evaluate(() => {
        const rect = (s) => document.querySelector(s).getBoundingClientRect()
        const big = rect('.result-actions .big'), card = rect('dialog')
        const small = [...document.querySelectorAll('.result-actions .secondary button')].map((el) => el.getBoundingClientRect())
        return { top: big.top, bottom: big.bottom, cardTop: card.top, gap: Math.min(...small.map((r) => r.top)) - big.bottom - 5,
          heights: small.map((r) => r.height), end: Math.max(...small.map((r) => r.bottom)) }
      })
      assert.ok(boxes.gap >= 14, size + ' gap under the big button ' + boxes.gap)
      assert.ok(boxes.top >= boxes.cardTop && boxes.end <= height, size + ' actions cut off ' + JSON.stringify(boxes))
      assert.ok(boxes.heights.every((h) => h >= (height < 400 ? 38 : 42)), size + ' targets ' + boxes.heights)
      await capture(p, 'newrun_' + name + '_' + size)
    }
    await p.setViewportSize({ width: 390, height: 844 })
  }
  const lose = async () => {
    await setSave(p, { seed: 145, sound: false, run: { orderVersion: 2, bottles: 3, day: DAY } })
    await p.evaluate(() => document.fonts.ready)
    await p.locator('#power').press('Home')
    await p.keyboard.down('Space')
    for (let i = 0; i < 300 && (await mode()) !== 'result'; i++) await p.clock.runFor(100)
    assert.equal(await mode(), 'result')
  }

  // Lost with a revive on offer. The key that was firing is still held as the card opens.
  await lose()
  assert.equal(await settling(), true)
  await p.keyboard.down('Space')
  await p.keyboard.up('Space')
  for (const action of ['revive', 'newrun', 'ranking']) await poke(action)
  await p.keyboard.press('Enter')
  assert.equal(await mode(), 'result')
  assert.equal((await run()).bottles, 3, 'taps on a fresh card do nothing')
  assert.equal(await button('newrun').innerText(), 'New Run')
  await p.clock.runFor(700)
  assert.equal(await settling(), false)
  await shots('lost')
  // Ranking and back: the card settles again.
  await button('ranking').click()
  await p.keyboard.press('Escape')
  await card.waitFor()
  await p.clock.runFor(700)
  assert.equal(await settling(), false)
  const seed = () => p.evaluate(() => JSON.parse(localStorage.getItem('pipi-duck-1')).seed)
  const tank = () => p.getAttribute('#tank', 'aria-valuenow')
  // One tap starts over, and the rest of a double tap does nothing in the new game.
  let before = await seed()
  await poke('newrun', 2)
  await p.clock.runFor(600)
  assert.equal(await mode(), '')
  assert.notEqual(await seed(), before)
  assert.equal(await tank(), '100')
  assert.equal((await run()).bottles, 3)
  // The run just started is remembered: its mark, then what its first stage shows.
  const seen = await p.evaluate(() => JSON.parse(localStorage.getItem('pipi-duck-1')).seen)
  const mine = seen.slice(seen.lastIndexOf('#' + (await seed())))
  assert.ok(mine.length > 1 && /^[rw]\d+$/.test(mine[1]), 'seen ' + seen)

  // Pause menu: the same.
  await p.keyboard.press('Escape')
  before = await seed()
  await poke('newrun', 2)
  await p.clock.runFor(600)
  assert.equal(await mode(), '')
  assert.notEqual(await seed(), before)
  assert.equal(await tank(), '100')

  // A won card offers no New Run.
  const { Game } = await import('../src/game.js')
  const { play } = await import('./bot.js')
  const bot = new Game(0, false, null, { seed: 145, orderVersion: 2, day: DAY })
  const plan = []
  const step = bot.step.bind(bot)
  let frame = 0
  bot.step = () => {
    if (frame++ % 12 === 0) plan.push([bot.angle, bot.power, bot.firing])
    step()
  }
  play(bot)
  assert.ok(bot.rating >= 1)
  await setSave(p, { seed: 145, sound: false, run: { orderVersion: 2, day: DAY } })
  await p.clock.runFor(3000)
  let held = false
  for (const [angle, power, firing] of plan) {
    if ((await mode()) === 'result') break
    // Set in the page: the card can open between two of these, and it hides the sliders.
    await p.evaluate((values) => values.forEach(([id, value]) => {
      const el = document.getElementById(id)
      el.value = value
      el.dispatchEvent(new Event('input', { bubbles: true }))
    }), [['angle', angle], ['power', power]])
    if (firing !== held) await p.keyboard[firing ? 'down' : 'up']('Space')
    held = firing
    await p.clock.runFor(100)
  }
  for (let i = 0; i < 80 && (await mode()) !== 'result'; i++) await p.clock.runFor(100)
  if (held) await p.keyboard.up('Space')
  await p.locator('.result.won').waitFor()
  await p.clock.runFor(1500)
  assert.equal(await button('newrun').count(), 0)
  assert.equal(await button('next').count(), 1)
  await shots('won')
  await p.close()
  console.log('Result card settle, no New Run after a win and two-tap New Run OK')
}
// Visitors, their bubbles and name tags, and the slim banner under the HUD.
async function visitor(browser) {
  const { visitSchedule, visitOf, groupVisit, SPEAK, CASTS } = await import('../src/boss.js')
  const { VISIT, CHATTER } = await import('../src/character.js')
  const { t: i18n } = await import('../src/i18n.js')
  const { wrapSpeech } = await import('../src/wrap.js')
  const meets = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]
  // VISITOR_SIZE=320x568 runs one screen alone; VISITOR_PART=groups or office one part.
  const sizes = [[390, 844], [1280, 720], [320, 568], [568, 320]]
  for (const [width, height] of sizes.filter((s) => !process.env.VISITOR_SIZE || s.join('x') === process.env.VISITOR_SIZE)) {
    const size = width + 'x' + height
    const mobile = width < 700
    const p = await load(browser, { viewport: { width, height }, isMobile: mobile, hasTouch: mobile })
    // Paused from the start: the game only moves when the test says so.
    await p.clock.install({ time: new Date('2025-01-01T10:00:00Z') })
    await p.clock.pauseAt(new Date('2025-01-01T10:00:01Z'))
    const open = async (who, round, lang = 'en') => {
      await p.goto(url + '#visit=' + who)
      await setSave(p, { seed: 145, sound: false, lang, run: { orderVersion: 2, round, day: DAY } })
      await p.evaluate(() => document.fonts.ready)
    }
    // Game time is driven by hand, so every moment of a visit can be stopped at.
    let now = 0
    const to = async (time) => {
      await p.clock.runFor(Math.round((time - now) * 1000))
      now = time
    }
    const read = () => p.evaluate(() => {
      const d = document.querySelector('#scene').dataset
      const banner = document.querySelector('#realityBanner')
      const r = banner.getBoundingClientRect()
      return {
        speech: d.speech ? JSON.parse(d.speech) : null,
        goal: d.goalTag ? JSON.parse(d.goalTag) : null,
        banner: banner.hidden ? null : [r.left, r.top, r.right, r.bottom],
        // Every control that shows over the scene, in the canvas's own pixels.
        controls: [...document.querySelectorAll('#srBadge, #runBadge, .stat.goal, #ranking, #sound, #pause, #lang, #zoom, #env-hud > *')]
          .map((el) => {
            const o = document.querySelector('#scene').getBoundingClientRect(), b = el.getBoundingClientRect()
            return b.width && b.height ? [el.id || el.className, [b.left - o.left, b.top - o.top, b.right - o.left, b.bottom - o.top]] : null
          })
          .filter(Boolean),
        width: document.querySelector('#scene').clientWidth,
        hud: Math.max(...['header', '#env-hud'].map((s) => document.querySelector(s).getBoundingClientRect().bottom)),
      }
    })
    // Nothing covers anything: bubble on screen and off his face, tag and banner clear of it.
    const clear = async (label) => {
      const s = await read()
      const { said, tag, head, people = [] } = s.speech || {}
      for (const [name, box] of s.controls) if (said) assert.ok(!meets(said.box, box), label + ' bubble under ' + name + ' ' + said.box + ' ' + box)
      for (const [left, right] of people) assert.ok(left >= 0 && right <= s.width, label + ' someone off the screen ' + [left, right])
      const face = head && [head[0] - 14, head[1] + 8, head[0] + 14, head[1] + 34]
      const goal = s.goal && [s.goal.x, s.goal.y, s.goal.x + s.goal.width, s.goal.y + s.goal.height]
      if (said) {
        const box = said.box
        assert.ok(box && box[0] >= 0 && box[2] <= width && box[1] >= s.hud && box[3] <= height, label + ' bubble on screen ' + box)
        assert.ok(!meets(box, face), label + ' bubble covers his face ' + box + ' ' + face)
        if (tag) assert.ok(!meets(box, tag.box), label + ' tag under the bubble')
        if (goal) assert.ok(!meets(box, goal), label + ' goal tag under the bubble')
      }
      if (s.banner) {
        const [left, top, right, bottom] = s.banner
        assert.ok(left >= 0 && right <= width && (top >= s.hud || (height <= 560 && width > height)), label + ' banner place ' + s.banner + ' hud ' + s.hud)
        assert.ok(bottom - top <= (width <= 400 ? 60 : 44), label + ' banner height ' + (bottom - top))
        for (const [name, other] of [['bubble', said?.box], ['goal tag', goal], ['face', face]])
          if (other) assert.ok(!meets(s.banner, other), label + ' banner covers the ' + name + ' ' + s.banner + ' ' + other)
      }
      // The stickman leaves a quarter of a unit of wall in front of a visitor's nose, and a visitor's
      // words hang right over his own head.
      // The tag sits above his head; on a low or narrow screen with a bubble in the way, behind him.
      if (s.speech?.tag)
        assert.ok(s.speech.tag.box[3] <= s.speech.him[1] + 1 || ((height < 400 || width < 400) && s.speech.tag.box[2] <= s.speech.him[0]),
          label + ' tag ' + s.speech.tag.box + ' ' + s.speech.him)
      if (said?.who === 'visitor') {
        const [x, top, nose] = s.speech.him
        const over = said.box[3] <= top + (height < 400 ? 8 : 2) && said.box[0] < x && said.box[2] > x
        // A low screen may have no room over his head: then the bubble is beside it, clear of his face.
        assert.ok(over || (height < 400 && said.box[2] <= x - (nose - x)), label + ' bubble over him ' + said.box + ' ' + s.speech.him)
      }
      return s
    }
    const apart = async (label) => {
      const { him, back, u } = (await read()).speech
      assert.ok(back - him[2] >= 0.25 * u, label + ' stands clear of the stickman: ' + (back - him[2]) / u)
    }
    // The banner slides in by CSS, on the real clock: hold it at its settled frame.
    const strip = async (label, name) => {
      const banner = p.locator('#realityBanner')
      await banner.evaluate((el) => el.getAnimations().forEach((a) => ((a.currentTime = 1200), a.pause())))
      assert.ok((await read()).banner, label + ' banner up')
      await clear(label)
      await capture(p, name)
    }
    const who = async (person, round, name) => {
      await open(person, round)
      now = 0
      const [v] = visitSchedule(visitOf({ level: round === 2 ? 1 : 5, variant: 0, who: person }))
      await to(1)
      await strip(size + ' ' + name + ' banner', 'visit_' + name + '_banner_' + size)
      await to(v.door + 1)
      let s = await clear(size + ' ' + name + ' greeting')
      assert.equal(s.speech.said.who, 'stickman', name + ' greets')
      assert.ok(s.speech.tag, 'name tag')
      await capture(p, 'visit_' + name + '_greeting_' + size)
      return v
    }
    // The two scenes with company.
    // `lang` picks the language; his greeting is then the longest one there is, the hardest to place.
    const longest = (lang, key) => VISIT[lang][key].reduce((a, b) => ([...b].length > [...a].length ? b : a))
    let lang = 'en'
    await p.route((u) => u.pathname === '/', async (route) => {
      const page = await route.fetch()
      let body = await page.text()
      // The bundle holds each list as one template string, a line a remark.
      for (const key of ['greetDevs', 'greetFlat']) body = body.replace(new RegExp(key + ':[\\w$]+\\(`[^`]*`\\)', 'g'), () => key + ':[' + JSON.stringify(longest(lang, key)) + ']')
      await route.fulfill({ response: page, body })
    })
    const group = async (name, seed, beats) => {
      const shot = (label) => lang === 'en' && capture(p, 'group_' + name + '_' + label + '_' + size)
      // The company is painted from its own pictures.
      const men = new Set()
      const seen = (r) => /man-\d+\.webp$/.test(r.url()) && r.ok() && men.add(r.url().split('/').pop())
      p.on('response', seen)
      await p.goto(url + '#visit=' + name)
      await setSave(p, { seed, sound: false, lang, run: { orderVersion: 2, round: 2, day: DAY } })
      await p.evaluate(() => document.fonts.ready)
      now = 0
      const [v] = visitSchedule(groupVisit({ variant: 0, level: 1 }, name, seed & 1))
      await to(1)
      await p.waitForLoadState('networkidle')
      for (const who of CASTS[name]) assert.ok(men.has('man-' + who + '.webp'), size + ' ' + name + ' picture of ' + who + ': ' + [...men])
      p.off('response', seen)
      if (lang === 'en') await strip(size + ' ' + name + ' banner', 'group_' + name + '_banner_' + size)
      await to(v.door + 1)
      const hello = await clear(size + ' ' + lang + ' ' + name + ' greeting')
      assert.equal(hello.speech.said.text, longest(lang, name === 'devs' ? 'greetDevs' : 'greetFlat'))
      assert.equal(hello.speech.tag.text, i18n(lang, name === 'devs' ? 'roleDevs' : 'roleFlat'))
      await shot('greeting')
      for (const [label, at, key, blocked] of beats(v)) {
        await to(at)
        const s = await clear(size + ' ' + lang + ' ' + name + ' ' + label)
        assert.ok(VISIT[lang][key].includes(s.speech.said.text), label + ': ' + s.speech.said.text)
        assert.equal((await p.locator('#fire').getAttribute('aria-disabled')) === 'true', blocked, size + ' ' + label + ' fire')
        if (s.speech.said.who === 'visitor') await apart(size + ' ' + lang + ' ' + name + ' ' + label)
        await shot(label)
      }
    }
    for (lang of process.env.VISITOR_PART === 'office' ? [] : ['en', 'es', 'zh']) {
      await group('devs', 145, (v) => [
        ['hard', v.stop + 1.5, 'devsAsk', true],
        ['slide', v.free + 1.5, 'devsMeet', false],
        ['stare', v.free + SPEAK + 1.5, 'devsMeet', false],
        ['reply', v.turn + 1, 'devsReply', false],
      ])
      // Seed 145 tells the "stressed" branch, seed 146 the other.
      for (const seed of size === '390x844' || size === '1280x720' ? [145, 146] : [145])
        await group('flatter', seed, (v) => [
          ['chirp', v.arrive + 1.5, 'flatLeader', false],
          ['chirpback', v.arrive + SPEAK + 1.5, 'flatColleague', false],
          ['plot', v.stop + 1.5, 'plotAsk', true],
          [seed & 1 ? 'yes' : 'no', v.stop + SPEAK + 1.5, seed & 1 ? 'plotYes' : 'plotNo', false],
          [seed & 1 ? 'calm' : 'overtime', v.stop + 2 * SPEAK + 1.5, seed & 1 ? 'plotCalm' : 'plotOT', false],
          ['reply', v.turn + 1, 'flatReply', false],
        ])
    }
    await p.unrouteAll()
    if (process.env.VISITOR_PART === 'groups') {
      await p.close()
      continue
    }
    now = 0
    let v, s
    // The office cast. The two who help do not stop him.
    for (const [person, name, key, blocked] of [
      [12, 'kind', 'kindAsk', false], [13, 'elder', 'elderAsk', false], [14, 'ideas', 'ideasAsk', true], [2, 'curly', 'curlyAsk', true],
    ]) {
      v = await who(person, 2, name)
      await to(v.stop + 1.5)
      s = await clear(size + ' ' + name + ' asks')
      assert.ok(VISIT.en[key].includes(s.speech.said.text), name + ': ' + s.speech.said.text)
      assert.equal((await p.locator('#fire').getAttribute('aria-disabled')) === 'true', blocked, size + ' ' + name + ' fire')
      await apart(size + ' ' + name)
      await capture(p, 'visit_' + name + '_asking_' + size)
      await to(v.free + 0.5)
      await clear(size + ' ' + name + ' goodbye')
    }
    if (process.env.VISITOR_PART === 'office') {
      await p.close()
      continue
    }
    // A boss: walking in, asking, answering.
    now = 0
    v = await who(0, 2, 'boss')
    await to(v.stop + 1.5)
    s = await clear(size + ' boss asks')
    assert.equal(s.speech.said.who, 'visitor')
    assert.ok(VISIT.en.visitBossAsk.includes(s.speech.said.text))
    assert.equal(await p.locator('#fire').getAttribute('aria-disabled'), 'true')
    await apart(size + ' boss')
    await capture(p, 'visit_boss_asking_' + size)
    // After his goodbye has been read, the stickman answers.
    await to(v.free + 4)
    s = await clear(size + ' answer')
    assert.equal(s.speech.said.who, 'stickman')
    assert.ok(VISIT.en.visitReply.includes(s.speech.said.text), s.speech.said.text)
    await capture(p, 'visit_boss_answering_' + size)
    // A colleague: the small ear.
    v = await who(4, 2, 'colleague')
    await to(v.stop + 2)
    await clear(size + ' colleague')
    await apart(size + ' colleague')
    await capture(p, 'visit_colleague_ear_' + size)
    // The IT man: silence, then four lines, and the big ear.
    v = await who(7, 2, 'it')
    await to(v.stop + 0.6)
    assert.equal((await read()).speech.said.text, '...')
    await apart(size + ' IT')
    await capture(p, 'visit_it_staring_' + size)
    await to(v.stop + 3.1)
    assert.equal((await read()).speech.said.text, 'Block AI.\nBlock Skynet.\nBlock all.')
    await capture(p, 'visit_it_dim_' + size)
    await to(v.stop + 3.85)
    await clear(size + ' IT')
    await capture(p, 'visit_it_denied_' + size)
    await to(v.free + 1)
    await capture(p, 'visit_it_leaving_' + size)
    // Mr. Idead: the bulb, the gravestone and, on his second visit, the family.
    await open(6, 19)
    now = 0
    const [first, second] = visitSchedule(visitOf({ level: 4, variant: 0, who: 6 }))
    await to(first.stop + 0.8)
    const idead = await clear(size + ' idead')
    assert.ok(VISIT.en.ideadAsk.includes(idead.speech.said.text), idead.speech.said.text)
    await capture(p, 'visit_idead_bulb_' + size)
    await apart(size + ' idead')
    await to(first.stop + 3.5)
    await capture(p, 'visit_idead_grave_' + size)
    await to(second.stop + 1.5)
    const family = await clear(size + ' family')
    assert.ok(VISIT.en.ideadFamily.includes(family.speech.said.text), family.speech.said.text)
    await capture(p, 'visit_idead_family_' + size)
    // Glance stages greet him too.
    await p.goto(url)
    await setSave(p, { seed: 145, sound: false, run: { orderVersion: 2, round: 2, day: DAY } })
    now = 0
    await to(0.6)
    s = await clear(size + ' glance greeting')
    assert.ok(VISIT.en.greetBoss.includes(s.speech.said.text) && s.speech.tag.text === 'Boss', JSON.stringify(s.speech))
    await capture(p, 'visit_glance_greeting_' + size)
    await to(4.2)
    await clear(size + ' glance question')
    for (const lang of ['es', 'zh']) {
      await open(6, 2, lang)
      now = 0
      await to(1)
      await strip(size + ' ' + lang + ' banner', 'visit_banner_' + lang + '_' + size)
      await to(visitSchedule(visitOf({ level: 1, variant: 0 }))[0].stop + 1.5)
      await clear(size + ' ' + lang + ' asks')
      await capture(p, 'visit_idead_asking_' + lang + '_' + size)
    }
    // Every line fits three rows of the bubble, at the size the screen gets.
    if (width === 320) {
      const lines = ['en', 'es', 'zh'].flatMap((lang) => [
        ...Object.entries(VISIT[lang]).filter(([key]) => key !== 'itSet').flatMap(([, list]) => list),
        ...Object.values(CHATTER[lang]).flat(),
      ])
      const long = await p.evaluate(([lines, source]) => {
        const wrap = new Function('return ' + source)()
        const c = document.createElement('canvas').getContext('2d')
        c.font = '700 13px "Plus Jakarta Sans", "PingFang SC", "Noto Sans CJK SC", sans-serif'
        return lines.filter((line) => wrap(line, 244 - 18, (s) => c.measureText(s).width).length > 3)
      }, [lines, wrapSpeech.toString()])
      assert.deepEqual(long, [], 'more than three rows at 320 px')
    }
    await p.close()
  }
  console.log('Visitors, greetings, name tags, the IT man, Mr. Idead and the slim banner OK')
}
async function realityCheck(browser) {
  const p = await load(browser, { viewport: { width: 1280, height: 649 } })
  // Paused, so a slow machine cannot let the banner's 2.8 s run out while it is being measured.
  await p.clock.install()
  await p.clock.pauseAt(Date.now() + 1000)
  const open = async (round, lang = 'en', more = {}) => {
    await setSave(p, { seed: 145, sound: false, lang, run: { orderVersion: 2, round, day: DAY, ...more } })
    await p.evaluate(() => document.fonts.ready)
    await p.clock.runFor(100)
  }
  const chip = () => p.locator('#speed')
  const banner = p.locator('#realityBanner')
  await open(0)
  assert.equal(await banner.isVisible(), false)
  await p.keyboard.down('Space')
  await p.clock.runFor(600)
  assert.equal(await chip().isVisible(), false)
  await p.keyboard.up('Space')

  const words = { en: 'REALITY CHECK', es: 'PRUEBA DE REALIDAD', zh: '现实考验' }
  for (const [width, height] of [[320, 568], [1280, 649]]) {
    await p.setViewportSize({ width, height })
    for (const lang of ['es', 'zh', 'en']) {
      await open(6, lang)
      await p.clock.runFor(700)
      assert.equal(await banner.isVisible(), true)
      assert.equal(await banner.locator('b').innerText(), words[lang])
      const box = await banner.boundingBox()
      assert.ok(box.x >= 0 && box.x + box.width <= width, lang + ' banner fits ' + JSON.stringify(box))
      // CSS animations run on real time: jump it to the settled frame.
      await banner.evaluate((el) => el.getAnimations().forEach((a) => ((a.currentTime = 1200), a.pause())))
      await capture(p, 'real_banner_' + lang + '_' + width + 'x' + height)
    }
    await p.clock.runFor(3000)
    assert.equal(await banner.isVisible(), false)
    assert.equal(await chip().isVisible(), false, 'nothing flows, no number')
    assert.deepEqual(await overlaps(p), [])
    await capture(p, 'real_stage_' + width + 'x' + height)
    await p.keyboard.down('Space')
    await p.clock.runFor(900)
    assert.match(await chip().innerText(), /^v \d\.\d\u2009m\/s$/)
    assert.deepEqual(await overlaps(p), [])
    await capture(p, 'real_firing_' + width + 'x' + height)
    await p.keyboard.up('Space')
  }
  // The chip takes the colour of the speed: strain sets it, and an emptying bladder lowers it.
  const bands = {}
  const seen = []
  await open(6)
  await p.clock.runFor(3000)
  for (const power of ['10', '60', '100']) {
    await p.locator('#power').fill(power)
    await p.keyboard.down('Space')
    await p.clock.runFor(700)
    const band = await chip().getAttribute('data-band')
    seen.push(power + '% ' + (await chip().innerText()) + ' ' + band)
    bands[band] = true
    await capture(p, 'real_hud_' + band)
    await p.keyboard.up('Space')
    await p.clock.runFor(900)
  }
  await p.locator('#power').fill('10')
  await p.locator('#angle').fill('-20')
  await p.keyboard.down('Space')
  for (let i = 0; i < 40 && !bands.weak; i++) {
    await p.clock.runFor(500)
    if (!(await chip().isVisible())) break
    const band = await chip().getAttribute('data-band')
    if (band === 'weak') {
      bands.weak = true
      seen.push('emptying ' + (await chip().innerText()) + ' weak')
      await capture(p, 'real_hud_weak')
    }
  }
  await p.keyboard.up('Space')
  console.log(seen.join(' | '))
  assert.ok(Object.keys(bands).length >= 3, 'colour bands ' + Object.keys(bands))

  // Clear the stage by replaying the test player's aim, then read the result card.
  const { Game } = await import('../src/game.js')
  const { play } = await import('./bot.js')
  const bot = new Game(6, false, null, { seed: 145, orderVersion: 2, day: DAY })
  const plan = []
  const step = bot.step.bind(bot)
  let frame = 0
  bot.step = () => {
    if (frame++ % 12 === 0) plan.push([bot.angle, bot.power, bot.firing])
    step()
  }
  play(bot)
  assert.ok(bot.rating >= 1)
  await p.setViewportSize({ width: 390, height: 844 })
  await open(6)
  await p.clock.runFor(3000)
  let held = false
  for (const [angle, power, firing] of plan) {
    if (await p.locator('dialog[open]').count()) break
    await p.locator('#angle').fill(String(angle))
    await p.locator('#power').fill(String(power))
    if (firing !== held) await p.keyboard[firing ? 'down' : 'up']('Space')
    held = firing
    await p.clock.runFor(100)
  }
  if (held) await p.keyboard.up('Space')
  await p.clock.runFor(4000)
  assert.match(await p.locator('.reality-note').innerText(), /REALITY CHECK ×1\.75/)
  await capture(p, 'real_result_390x844')
  await p.close()
  console.log('Reality Check banner, life-size stage and velocity chip OK')
}
// The header language menu: one-line button, listbox, keyboard, and both ways of dismissing it.
async function langMenu(browser) {
  const { LANGS } = await import('../src/i18n.js')
  for (const [width, height] of [[320, 568], [360, 740], [568, 320], [768, 1024], [1280, 649]]) {
    const mobile = width < 1000
    // Phones keep the language in the pause menu; only wider screens have the pill in the HUD.
    const hud = width > 740 && !(width > height && height <= 560)
    const size = width + 'x' + height
    const p = await load(browser, {
      viewport: { width, height }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1,
    })
    const button = p.locator('#lang .lang-btn')
    const list = p.locator('#lang [role=listbox]')
    const press = (locator) => (mobile ? locator.tap() : locator.click())
    const expanded = () => button.getAttribute('aria-expanded')
    const focused = () => p.evaluate(() => document.activeElement.dataset.lang || document.activeElement.className)
    const oneLine = async (label) => {
      const box = await button.boundingBox()
      assert.ok(box.height >= 39.99 && box.height <= 48, label + ' button height ' + box.height)
      assert.ok(await button.evaluate((el) => {
        const tops = [...el.children].filter((c) => c.getClientRects().length && getComputedStyle(c).position !== 'absolute')
          .map((c) => c.getBoundingClientRect()).map((r) => (r.top + r.bottom) / 2)
        return getComputedStyle(el).whiteSpace === 'nowrap' && el.scrollWidth <= el.clientWidth &&
          Math.max(...tops) - Math.min(...tops) < 2
      }), label + ' button does not wrap')
    }
    // Pause menu: the same list, fully on the card; Esc closes only the list.
    const card = p.locator('dialog[data-mode=pause]')
    const pauseButton = p.locator('.pause-lang .lang-btn')
    const inPause = async () => {
      await press(p.locator('#pause'))
      await press(pauseButton)
      await p.waitForTimeout(250)
      if (width === 360) await capture(p, 'lang_pause_360x740')
      assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.pause-lang [role=option]')].map((el) => {
        el.scrollIntoView({ block: 'nearest' })
        const r = el.getBoundingClientRect()
        const d = el.closest('dialog').getBoundingClientRect()
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
        return r.height >= 44 && r.left >= d.left && r.right <= d.right && r.top >= d.top && r.bottom <= d.bottom && el.contains(hit)
      })), Array(LANGS.length).fill(true), size + ' pause options')
      await p.keyboard.press('Escape')
      assert.equal(await pauseButton.getAttribute('aria-expanded'), 'false')
      assert.equal(await card.isVisible(), true, size + ' Esc keeps the pause menu')
      for (const code of ['es', 'en', 'zh']) {
        await pickLang(p, code, mobile, '.pause-lang')
        assert.equal(await card.isVisible(), true)
        assert.equal(await p.locator('html').getAttribute('lang'), code === 'zh' ? 'zh-CN' : code)
        assert.equal(await p.evaluate(() => document.activeElement.closest('.pause-lang') !== null), true)
        assert.ok(await pauseButton.evaluate((el) => el.scrollWidth <= el.clientWidth), size + ' pause button fits ' + code)
      }
      await p.keyboard.press('Escape')
      await card.waitFor({ state: 'hidden' })
    }
    if (!hud) {
      assert.equal(await p.locator('#lang').isVisible(), false, size + ' no language pill over play')
      await inPause()
      assert.equal(await p.locator('#angleLabel').innerText(), '角度')
      await p.reload()
      assert.equal(await p.locator('html').getAttribute('lang'), 'zh-CN', 'choice persists')
      await p.close()
      continue
    }
    await oneLine(size + ' en')
    const shown = width < 360 ? 'EN' : 'English'
    assert.equal(await p.locator('#lang .lang-btn > span:visible:not(.lang-more)').innerText(), shown)
    assert.equal(await p.getByRole('button', { name: shown + ' – Language: English' }).count(), 1)
    assert.equal(await button.getAttribute('aria-haspopup'), 'listbox')
    assert.equal(await expanded(), 'false')
    assert.equal(await list.isVisible(), false)
    await capture(p, 'lang_closed_' + size)

    await press(button)
    assert.equal(await expanded(), 'true')
    await p.waitForTimeout(250)
    await capture(p, 'lang_open_' + size)
    // Every row is a full touch target, on screen, and above whatever is under it. Read-outs that
    // ignore the pointer are made hittable, or one painted over the list would go unnoticed.
    const hittable = await p.addStyleTag({ content: '* { pointer-events: auto !important }' })
    assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('#lang [role=option]')].map((el) => {
      el.scrollIntoView({ block: 'nearest' }) // rows scroll on a low screen
      const r = el.getBoundingClientRect()
      const clear = [r.left + 6, r.left + r.width / 2, r.right - 6].every((x) =>
        [r.top + 6, r.bottom - 6].every((y) => el.contains(document.elementFromPoint(x, y))))
      return r.height >= 44 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && clear
    })), Array(LANGS.length).fill(true), size + ' options')
    await hittable.evaluate((el) => el.remove())

    for (const [code, html, angle] of [['es', 'es', 'Ángulo'], ['zh', 'zh-CN', '角度']]) {
      if ((await expanded()) === 'false') await press(button)
      await press(p.locator('#lang [role=option][data-lang=' + code + ']'))
      assert.equal(await expanded(), 'false')
      assert.equal(await p.locator('html').getAttribute('lang'), html)
      assert.equal(await p.locator('#angleLabel').innerText(), angle)
      assert.equal(await p.locator('#lang [role=option][aria-selected=true]').getAttribute('data-lang'), code)
      await oneLine(size + ' ' + code)
    }
    await p.waitForTimeout(250)
    if (width === 360) await capture(p, 'lang_zh_360x740')

    // Outside tap closes without choosing anything.
    await press(button)
    const away = { x: width * 0.75, y: height / 2 }
    assert.equal(await p.evaluate(({ x, y }) => document.elementFromPoint(x, y).id, away), 'scene')
    if (mobile) await p.touchscreen.tap(away.x, away.y)
    else await p.mouse.click(away.x, away.y)
    assert.equal(await expanded(), 'false')
    assert.equal(await p.locator('#lang [role=option][aria-selected=true]').getAttribute('data-lang'), 'zh')

    // The tap that closes the list over Fire or the scene neither shoots nor aims.
    const tank = () => p.locator('#tank').getAttribute('aria-valuenow')
    const angle = () => p.locator('#angle').inputValue()
    const cdp = mobile ? await p.context().newCDPSession(p) : null
    const hold = async (x, y, dy = 0) => {
      const touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [at] : [] })
      if (mobile) await touch('touchStart', { x, y })
      else {
        await p.mouse.move(x, y)
        await p.mouse.down()
      }
      if (dy) {
        if (mobile) await touch('touchMove', { x, y: y + dy })
        else await p.mouse.move(x, y + dy)
      }
      await p.waitForTimeout(400)
      if (mobile) await touch('touchEnd')
      else await p.mouse.up()
    }
    const fire = await p.locator('#fire').boundingBox()
    const fireAt = [fire.x + fire.width / 2, fire.y + fire.height / 2]
    await press(button)
    await hold(...fireAt)
    assert.equal(await expanded(), 'false')
    assert.equal(await tank(), '100', size + ' closing over Fire does not shoot')
    const before = await angle()
    await press(button)
    await hold(away.x, away.y, -40)
    assert.equal(await angle(), before, size + ' closing over the scene does not aim')
    await hold(away.x, away.y, -40)
    assert.notEqual(await angle(), before, size + ' the next drag aims')

    // A dialog that opens on its own takes the keyboard from the open list.
    await press(button)
    await p.evaluate(() => document.getElementById('pause').click())
    await p.locator('dialog[data-mode=pause]').waitFor()
    assert.equal(await expanded(), 'false')
    await p.keyboard.press('Enter')
    await p.locator('dialog[data-mode=pause]').waitFor({ state: 'hidden' })

    await inPause()

    // Keyboard: open, move, choose, and Esc closes the list without opening the pause menu.
    for (const key of ['Enter', 'Space']) {
      await button.focus()
      await p.keyboard.press(key)
      assert.equal(await expanded(), 'true', key + ' opens')
      assert.equal(await focused(), 'zh')
      await p.keyboard.press('Escape')
      assert.equal(await expanded(), 'false')
      assert.equal(await focused(), 'lang-btn')
      assert.equal(await p.locator('dialog').isVisible(), false)
    }
    await p.keyboard.press('Enter')
    for (const code of ['ja', 'pt', 'id', 'en']) {
      await p.keyboard.press('ArrowDown')
      assert.equal(await focused(), code)
    }
    await p.keyboard.press('ArrowUp')
    assert.equal(await focused(), 'id')
    await p.keyboard.press('ArrowDown')
    await p.keyboard.press('ArrowDown')
    assert.equal(await focused(), 'es')
    await p.keyboard.press('Enter')
    assert.equal(await expanded(), 'false')
    assert.equal(await focused(), 'lang-btn')
    assert.equal(await p.locator('html').getAttribute('lang'), 'es')
    assert.equal(await p.locator('#tank').getAttribute('aria-valuenow'), '100', 'menu keys do not fire')
    await p.reload()
    assert.equal(await p.locator('html').getAttribute('lang'), 'es', 'choice persists')
    await p.close()
  }
  console.log('Language menu: one line, listbox, touch and keyboard, dismissal and persistence OK')
}
async function setSave(page, data) {
  // Past Starter unless the check says otherwise.
  await page.evaluate((value) => localStorage.setItem('pipi-duck-1', JSON.stringify(value)), { starter: 3, ...data })
  await page.reload()
}
async function savedLevels(browser) {
  const page = await load(browser, { viewport: { width: 1280, height: 720 } })
  const best = [3, 2, 3, 1, 2, 3, 3, 2, 1, 0]
  await setSave(page, { best, seed: 1, sound: false })
  assert.equal(await page.getAttribute('#sound', 'aria-pressed'), 'false')
  await page.locator('#pause').click()
  await pickLang(page, 'es', false, '.pause-lang')
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('pipi-duck-1')))
  assert.deepEqual((await saved()).best, best.slice(0, 9))
  const { levelAt } = await import('../src/levels.js')
  const { realityPick } = await import('../src/reality.js')
  const rounds = Array.from({length: 43}, (_, i) => i).filter(i => !realityPick(DAY, i))
  const raised = rounds.find(i => levelAt(i, 1).lift && !levelAt(i, 1).timeLimit)
  await setSave(page, { best, seed: 1, sound: false, run: { round: raised, day: DAY } })
  await capture(page, 'raised')
  const moving = rounds.find(i => levelAt(i, 1).move && !levelAt(i, 1).timeLimit)
  await page.setViewportSize({ width: 390, height: 844 })
  await setSave(page, { best, seed: 1, sound: false, run: { round: moving, day: DAY } })
  await page.locator('#angle').press('End')
  await page.locator('#power').press('End')
  await capture(page, 'maximum-angle')
  assert.equal(await page.inputValue('#angle'), '180')
  assert.equal(await page.inputValue('#power'), '100')
  await setSave(page, { best: Array(43).fill(2), seed: 1, run: { round: 43 }, sound: false })
  assert.equal(await page.getAttribute('#tank', 'aria-valuenow'), '100')
  await page.close()
  console.log('Legacy stars, mute, raised and moving targets, maximum angle and endless save OK')
}
async function reviveAndTimer(browser) {
  const page = await load(browser, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  await setSave(page, { seed: 145, sound: false, run: { orderVersion: 2 } })
  await page.locator('#power').press('Home')
  await page.keyboard.down('Space')
  await page.locator('[data-action=revive]').waitFor()
  await page.keyboard.up('Space')
  await page.locator('[data-action=revive]').tap()
  const mop = page.locator('#mop')
  const progress = (done) => page.waitForFunction((n) => {
    const run = JSON.parse(localStorage.getItem('pipi-duck-1')).run
    return run.cleaning?.done === n && run.bottles === 0
  }, done)
  await progress(0)
  assert.equal(await page.locator('#support').isDisabled(), true)
  await mop.tap()
  await progress(1)
  await page.reload()
  assert.match(await mop.innerText(), /1\/3/)
  await page.keyboard.down('Space')
  await page.keyboard.down('Space')
  await progress(2)
  await page.waitForTimeout(1300)
  await progress(2)
  await page.keyboard.up('Space')
  await mop.tap()
  await page.locator('#fire').waitFor()
  assert.equal(await page.getAttribute('#tank', 'aria-valuenow'), '100')
  // Stage 3 is always the first boss stage.
  await setSave(page, { seed: 4, sound: false, run: { orderVersion: 2, round: 2 } })
  const clock = page.locator('#clock')
  await clock.waitFor()
  await page.locator('#pause').tap()
  const paused = await clock.innerText()
  await page.waitForTimeout(1150)
  assert.equal(await clock.innerText(), paused)
  await page.locator('[data-action=resume]').first().tap()
  await page.locator('[data-action=revive]').waitFor({ timeout: 32000 })
  // The read-outs are out of sight behind the result sheet.
  assert.match(await clock.textContent(), /0\.0s/)
  assert.equal(await page.getAttribute('#tank', 'aria-valuenow'), '100')
  await page.close()
  console.log('Touch scrub, reload, held key, pause and boss timeout OK')
}
async function scrubFrames(browser) {
  const fixtures = [
    [930, 650, 9], [320, 568, 58], [390, 844, 145], [568, 320, 21],
    [1440, 900, 10], [390, 844, 4, 'reduce'],
  ]
  for (const [width, height, seed, reducedMotion = 'no-preference'] of fixtures) {
    const page = await load(browser, { viewport: { width, height }, hasTouch: width <= 568, reducedMotion })
    const label = 'scrub-' + width + 'x' + height + '-' + seed
    const mop = page.locator('#mop')
    await page.clock.install({ time: new Date('2025-01-01T10:00:00Z') })
    await page.clock.pauseAt(new Date('2025-01-01T10:00:01Z'))
    await setSave(page, { seed, sound: false, run: {
      orderVersion: 2, round: 0, bottles: 0, revived: true, cleaning: { round: 0, done: 0, toilet: 'classic',
        puddles: [{ x: 3.3, volume: 12 }, { x: 5.2, volume: 40 }, { x: 6.8, volume: 6 }] },
    } })
    const take = async (ms, phase) => {
      await page.clock.runFor(ms)
      await capture(page, label + '-' + phase)
    }
    await take(70, '00-start')
    await take(205, '01-descent')
    await take(305, '02-landing')
    await take(428, '03-approach')
    await take(845, '04-ready')
    assert.equal(await mop.isVisible(), true)
    assert.equal(await mop.isEnabled(), true)
    for (let pass = 1; pass <= 3; pass++) {
      assert.equal(await mop.isEnabled(), true)
      await mop.evaluate(button => button.click())
      await take(260, pass + '0-step')
      await take(200, pass + '1-plant')
      await take(180, pass + '2-contact')
      await take(185, pass + '3-wipe')
      await take(340, pass + '4-recover')
      await page.clock.runFor(1100) // a pass with longer walks or more puddles
      assert.equal(await page.evaluate(() =>
        JSON.parse(localStorage.getItem('pipi-duck-1')).run.cleaning?.done ?? 3), pass)
    }
    await take(215, '90-cut')
    await take(350, '91-playing')
    assert.equal(await page.locator('#fire').isVisible(), true)
    assert.equal(await page.locator('#tank').getAttribute('aria-valuenow'), '100')
    await page.close()
    console.log(label + ' three-pass frame sequence OK')
  }
}
async function shuffledSway(browser) {
  for (const mobile of [false, true]) {
    const page = await load(browser, {
      viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 760 },
      isMobile: mobile,
      hasTouch: mobile,
    })
    await page.addInitScript(() => {
      // Observe the rendered aim guide without adding a public game hook: the direction from its
      // first dot to its second, frame by frame.
      const ctx = CanvasRenderingContext2D.prototype
      const clear = ctx.clearRect
      const draw = ctx.drawImage
      let dots = []
      window.swayAngles = []
      ctx.clearRect = function(...args) {
        if (this.canvas.id === 'scene') dots = []
        return clear.apply(this, args)
      }
      ctx.drawImage = function(source, x, y, w, h, ...rest) {
        if (this.canvas.id === 'scene' && source.width === 40 && source.height === 40 && dots.length < 2) {
          dots.push([x + w / 2, y + h / 2])
          if (dots.length === 2)
            window.swayAngles.push(Math.atan2(dots[0][1] - dots[1][1], dots[1][0] - dots[0][0]))
        }
        return draw.apply(this, arguments)
      }
    })
    // A drunk stage: nobody is drunk before the first boss.
    await setSave(page, { seed: 2, sound: false, run: { orderVersion: 2, round: 3, day: DAY } })
    await page.locator('#drunkTag').waitFor()
    await page.waitForFunction(() => Math.max(...window.swayAngles) - Math.min(...window.swayAngles) > 0.08)
    assert.equal(await page.locator('#angle').inputValue(), '48')
    assert.equal(await page.getAttribute('#tank', 'aria-valuenow'), '100')
    await capture(page, mobile ? 'shuffled-sway-touch' : 'shuffled-sway-desktop')
    if (mobile) {
      const box = await page.locator('#fire').boundingBox()
      const touch = await page.context().newCDPSession(page)
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
      })
      await page.waitForFunction(() => +document.querySelector('#tank').getAttribute('aria-valuenow') < 100)
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    } else {
      await page.keyboard.down('Space')
      await page.waitForFunction(() => +document.querySelector('#tank').getAttribute('aria-valuenow') < 100)
      await page.keyboard.up('Space')
    }
    await page.reload()
    await page.locator('#drunkTag').waitFor()
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('pipi-duck-1')))
    assert.equal(saved.seed, 2)
    assert.equal(saved.run.round, 3)
    assert.equal(saved.run.orderVersion, 2)
    await page.close()
  }
  console.log('Opening drunk room sways before launch and survives reload on desktop and touch')
}
// Weather sits opposite zoom on an upright phone, even after rotating the device.
async function weatherRow(browser) {
  const p = await load(browser, { viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true })
  for (const [width, height, lang, round] of [
    [360, 640, 'en', 0], [320, 568, 'es', 46], [360, 634, 'es', 16],
    [375, 667, 'pt', 16], [390, 844, 'id', 46], [320, 568, 'ja', 0], [412, 915, 'zh', 0],
  ]) {
    const label = width + 'x' + height + '-' + lang
    await p.setViewportSize({ width, height })
    await setSave(p, { seed: 1, sound: false, lang, run: { orderVersion: 9, round, day: DAY } })
    await p.locator('#wind').waitFor()
    await p.evaluate(() => document.fonts.ready)
    if (lang === 'en') {
      await p.setViewportSize({ width: height, height: width })
      await p.locator('#env-hud #wind').waitFor()
      assert.deepEqual(await overlaps(p), [], 'landscape after rotation')
      await p.setViewportSize({ width, height })
    }
    await p.locator('.corner-sub #wind').waitFor()
    const wind = await p.locator('#wind').boundingBox()
    const zoom = await p.locator('#zoom').boundingBox()
    assert.equal(wind.y, zoom.y, label + ' top edge')
    assert.equal(wind.height, zoom.height, label + ' matching heights')
    assert.ok(wind.x + wind.width + 4 <= zoom.x, label + ' gap before zoom')
    assert.ok(await p.locator('#wind').evaluate(el => el.scrollWidth <= el.clientWidth), label + ' weather fits')
    assert.deepEqual(await overlaps(p), [], label)
    await capture(p, 'weather-' + label)
  }
  await p.close()
  console.log('Weather and zoom aligned in portrait across six languages and after rotation')
}
async function compactHUD(browser) {
  // Guard-dog stages give a timed shot lock, released by key or by touch.
  const keyDog = { seed: 6, round: 3, release: 'key' }
  const touchDog = { seed: 2, round: 5, release: 'touch' }
  for (const [width, height, stage, lang] of [
    [320, 568, keyDog, 'es'], [390, 844, keyDog, 'en'], [568, 320, touchDog, 'es'],
    [844, 390, keyDog, 'es'], [1440, 900, keyDog, 'en'],
    [320, 568, { seed: 145, round: 0 }, 'en'], [390, 844, { seed: 23, round: 0 }, 'es'],
  ]) {
    const { seed, round, release: releaseBy } = stage
    const mobile = width < 1000
    const page = await load(browser, {
      viewport: { width, height }, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce',
    })
    await setSave(page, { seed, sound: false, lang, run: { orderVersion: 2, round, day: DAY } })
    const label = width + 'x' + height + '-' + seed + '-' + lang
    const clock = page.locator('#clock')
    const sign = page.locator('#wcSign')
    const fire = page.locator('#fire')
    const tank = page.locator('#tank')
    const remaining = async () => Number(await tank.getAttribute('aria-valuenow'))
    const timed = !!releaseBy
    assert.equal(await page.locator('#physics').count(), 0)
    assert.equal(await page.locator('.meter-stack').count(), 0)
    assert.equal(await sign.isVisible(), timed)
    if (mobile) {
      for (const selector of ['#pause', '#drink', '#support', '#fire', '#angle', '#power',
        '#zoom [data-zoom=out]', '#zoom [data-zoom=fit]', '#zoom [data-zoom=in]']) {
        const size = await page.locator(selector).boundingBox()
        assert.ok(size.height >= 44 && size.width >= 44, label + ' ' + selector + ' touch target')
      }
    }
    assert.ok(await fire.evaluate(el => [...el.children].every(child => {
      const inside = child.getBoundingClientRect()
      const button = el.getBoundingClientRect()
      return inside.left >= button.left && inside.right <= button.right
    })), label + ' Fire label fits')
    await page.waitForFunction(() => !document.fonts || document.fonts.status === 'loaded')
    if (mobile) {
      assert.equal(await page.locator('#lang').isVisible(), false, label + ' no language pill over play')
      const other = lang === 'es' ? 'en' : 'es'
      await page.locator('#pause').tap()
      await pickLang(page, other, true, '.pause-lang')
      assert.equal(await page.locator('.pause-lang [data-lang=' + other + ']').getAttribute('aria-selected'), 'true')
      await pickLang(page, lang, true, '.pause-lang')
      await page.locator('[data-action="resume"]').first().tap()
      const fit = page.locator('#zoom [data-zoom=fit]')
      await page.locator('#zoom [data-zoom=in]').tap()
      assert.match(await fit.innerText(), /115%/)
      await fit.tap()
      assert.equal(await fit.getAttribute('aria-pressed'), 'true')
      assert.equal(await page.locator('dialog').isVisible(), false)
    }
    await page.waitForTimeout(1000)
    await capture(page, label + (timed ? '-clear' : ''))
    const footprint = await page.evaluate(() => ({
      hudBottom: Math.round(Math.max(document.querySelector('header').getBoundingClientRect().bottom,
        document.querySelector('#env-hud').getBoundingClientRect().bottom)),
      deckHeight: Math.round(document.querySelector('.deck').getBoundingClientRect().height),
    }))
    console.log(label, footprint)
    if (height > width && mobile) {
      assert.ok(footprint.hudBottom <= 146, label + ' upper HUD stays clear of play')
      assert.ok(footprint.deckHeight <= (width === 320 ? 210 : 230))
    }
    if (timed) {
      const readyFire = await fire.boundingBox()
      await page.locator('#wcSign[data-state=wait]').waitFor()
      assert.deepEqual(await fire.boundingBox(), readyFire, 'Fire stays in place when the room locks')
      assert.equal(await clock.evaluate(el => getComputedStyle(el).animationName), 'none')
      assert.equal(await fire.innerText(), lang === 'es' ? 'ESPERA' : 'WAIT')
      assert.equal(await fire.getAttribute('aria-disabled'), 'true')
      await capture(page, label + '-wait')
      let release
      if (releaseBy === 'touch') {
        const touch = await page.context().newCDPSession(page)
        const b = await fire.boundingBox()
        await touch.send('Input.dispatchTouchEvent', {
          type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }],
        })
        release = () => touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      } else {
        await page.keyboard.down('Space')
        release = () => page.keyboard.up('Space')
      }
      await page.locator('#wcSign[data-state=clear]').waitFor()
      assert.match(await fire.innerText(), /RELEASE|SUELTA/)
      assert.equal(await remaining(), 100)
      await capture(page, label + '-release')
      await release()
      await page.waitForFunction(() => !document.querySelector('#fire').hasAttribute('aria-disabled'))
      await page.keyboard.down('Space')
      await page.waitForFunction(() => +document.querySelector('#tank').getAttribute('aria-valuenow') < 100)
      await page.keyboard.up('Space')
    }
    if (width === 320 && releaseBy === 'key') {
      await page.locator('#pause').tap()
      const paused = await clock.innerText()
      assert.equal(await page.locator('[data-action="physics"]').count(), 0)
      assert.equal(await page.locator('#panel [data-action^="zoom:"]').count(), 0)
      await pickLang(page, 'en', true, '.pause-lang')
      assert.equal(await page.locator('html').getAttribute('lang'), 'en')
      assert.equal(await clock.innerText(), paused)
      await page.locator('[data-action="resume"]').first().tap()
      assert.equal(await page.locator('#physics').count(), 0)
      await capture(page, label + '-resumed')
      await page.locator('#runBadge').tap()
      await page.locator('dialog[data-mode=ranking]').waitFor()
    }
    await page.close()
  }
  console.log('Compact HUD screenshots, touch targets, pause settings, and timed shot locks OK')
}
async function runnerLook(browser) {
  let expected
  for (const mobile of [false, true]) {
    const p = await load(browser, { viewport: mobile ? { width: 390, height: 844 } :
      { width: 1440, height: 900 }, hasTouch: mobile, isMobile: mobile, reducedMotion: 'reduce' })
    await p.addInitScript(() => {
      const draw = CanvasRenderingContext2D.prototype.drawImage
      CanvasRenderingContext2D.prototype.drawImage = function(source, ...args) {
        if (this.canvas.id === 'scene' && source.width === 620 && source.height === 600) window.runnerLayer = source
        return draw.call(this, source, ...args)
      }
    })
    for (const points of [0, 9500, 22000]) {
      await setSave(p, { seed: 145, sound: false, run: { orderVersion: 2 },
        best: points ? [3] : [], records: points ? [{ points, hits: 100, time: 4 }] : [] })
      await p.waitForFunction(() => window.runnerLayer)
      const digest = createHash('sha256').update(await p.evaluate(() => window.runnerLayer.toDataURL())).digest('hex')
      expected ||= digest
      if (points < 20000) assert.equal(digest, expected)
      else assert.notEqual(digest, expected)
      await capture(p, 'runner-' + (mobile ? 'mobile' : 'desktop') + '-' + points)
    }
    await p.close()
  }
  console.log('Canvas runner pixels match for 0/9500 points on mobile and desktop; Ninja differs')
}

async function bottleRewardsAndPauseRank(browser) {
  for (const [width, height, lang] of [[320, 568, 'es'], [568, 320, 'en'], [1440, 900, 'en']]) {
    const mobile = width <= 568
    const page = await load(browser, {
      viewport: { width, height }, isMobile: mobile, hasTouch: mobile,
    }, false, [['rank', 503]])
    let releaseRank
    let rank = 7
    let offline = false
    let reads = 0
    const gate = new Promise(resolve => { releaseRank = resolve })
    await page.route('**/api/**', async route => {
      assert.equal(route.request().method(), 'GET', 'Pause and leaderboard only read')
      if (++reads === 1) await gate
      return route.fulfill(offline ? { status: 503, json: {} } : {
        json: { rank, total: 12, myScore: rank ? 300 : 0, top: [] },
      })
    })
    const types = ['xl', 'zen', 'classic', 'zen', 'classic']
    await setSave(page, { seed: 145, name: 'Pipí', sound: false, lang,
      run: { round: 0, orderVersion: 2, bottles: 5, bottleTypes: types } })
    const button = page.locator('#drink')
    assert.equal(await button.locator('i').count(), 5)
    assert.equal(await button.locator('i.next').count(), 1)
    const colors = await button.locator('i').evaluateAll(icons => icons.map(icon => getComputedStyle(icon).color))
    assert.equal(new Set(colors).size, 3)
    const controls = await page.evaluate(() => ['tank','drink','support','fire'].map(id => {
      const { left, right, top, bottom } = document.getElementById(id).getBoundingClientRect()
      return { left, right, top, bottom }
    }))
    for (const box of controls) {
      assert.ok(box.left >= 0 && box.right <= width && box.top >= 0 && box.bottom <= height)
    }
    assert.ok(controls[1].left >= controls[0].right && controls[2].left >= controls[1].right)
    await capture(page, 'mixed-' + width + 'x' + height)
    await page.locator('#pause').click()
    const summary = page.locator('#pauseWorldRank')
    const resume = page.locator('dialog .big')
    await resume.evaluate(el => { el.dataset.rankFocus = 'kept'; el.focus({ preventScroll: true }) })
    assert.match(await page.locator('.pause-profile').innerText(), /Pipí/)
    await page.waitForFunction(() => document.querySelector('#pauseWorldRank')?.textContent.length > 0)
    releaseRank()
    await summary.getByText(/#7/).waitFor()
    assert.equal(await resume.evaluate(el => document.activeElement === el && el.dataset.rankFocus === 'kept'), true)
    await capture(page, 'pause-world-' + width + 'x' + height)
    await resume.click()
    offline = true
    await page.locator('#pause').click()
    await summary.getByText(/unavailable|no disponible/i).waitFor()
    assert.match(await summary.innerText(), /#7/)
    assert.match(await summary.innerText(), /#7 \/ 12/)
    assert.doesNotMatch(await summary.innerText(), /last synced|Sin conexión|Updated/)
    await resume.click()
    offline = false
    rank = 0
    await page.locator('#pause').click()
    await summary.getByText(/Not ranked yet|Sin puesto aún/i).waitFor()
    assert.doesNotMatch(await summary.innerText(), /#7/)
    await resume.click()
    await page.locator('#angle').press('Home')
    await page.keyboard.down('Space')
    await page.waitForFunction(() => Number(document.querySelector('#tank').getAttribute('aria-valuenow')) <= 55)
    await page.keyboard.up('Space')
    if (mobile) await button.tap()
    else await page.keyboard.press('b')
    const tea = lang === 'es' ? /Té de lavanda/ : /Lavender tea/
    assert.match(await button.innerText(), tea)
    await page.reload()
    assert.match(await button.innerText(), tea)
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('pipi-duck-1')).run.bottleTypes), types.slice(1))
    await page.close()
    console.log(width + 'x' + height + ' mixed bottles, consumption, Pause rank and offline cache OK')
  }
  const page = await load(browser, { viewport: { width: 1280, height: 760 } })
  await setSave(page, { seed: 145, sound: false, run: {
    round: 0, orderVersion: 2, bottles: 2, supports: 5,
  } })
  await page.evaluate(() => { Math.random = () => 0.5 })
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.down('Space')
  await page.locator('dialog[data-mode=result]').waitFor()
  await page.keyboard.up('Space')
  await page.locator('.gift-banner').getByText(/Orange juice/).waitFor()
  await capture(page, 'xl-clear-reward')
  const inventory = () => page.evaluate(() => JSON.parse(localStorage.getItem('pipi-duck-1')).run.bottleTypes)
  assert.deepEqual(await inventory(), ['xl', 'classic', 'classic'])
  await page.reload()
  assert.match(await page.locator('#drink').innerText(), /Orange juice/)
  assert.deepEqual(await inventory(), ['xl', 'classic', 'classic'])
  await page.close()
  console.log('Excellent clear grants one XL and reload keeps the exact reward')
}

async function globalRank(browser) {
  const page = await load(browser, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
    false, [['rank', 503], ['score', 429]])
  const pid = '1'.repeat(32)
  let offline = false, rateLimited = false, savedScore = 0, savedName = '', posts = 0, projected = 6
  await page.route('**/api/**', async route => {
    const req = route.request()
    if (offline) return route.fulfill({ status: 503, json: {} })
    if (req.method() === 'POST') {
      posts++
      if (rateLimited) return route.fulfill({ status: 429, json: {} })
      const { pid: sentId, name, score } = req.postDataJSON()
      assert.equal(sentId, pid)
      savedScore = Math.max(savedScore, score)
      savedName = name
    }
    const estimate = new URL(req.url()).searchParams.get('candidate')
    return route.fulfill({ json: { rank: savedScore ? 6 : 0, total: savedScore ? 6 : 5,
      myScore: savedScore, myName: savedName, projectedRank: estimate ? projected : null,
      top: [900, 900, 800, 700, 600].map((score, i) => ({ score, name: 'Guest ' + i, rank: [1, 1, 3, 4, 5][i] })),
    } })
  })
  const fixture = { pid, seed: 145, sound: false,
    run: { orderVersion: 2, score: 500, bottles: 0 } }
  await setSave(page, fixture)
  await page.locator('#runBadge').tap()
  await page.locator('.world-top tr').first().waitFor()
  assert.equal(await page.locator('.world-top tr').count(), 5)
  assert.match(await page.locator('.world').innerText(), /Not ranked yet/)
  await page.locator('[data-action=open-name]').tap()
  await page.locator('#nameInput').fill('Draft')
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('#nameInput').count(), 0)
  assert.equal(await page.locator('[data-action=open-name]').evaluate(el => el === document.activeElement), true)
  await page.locator('[data-action=open-name]').tap()
  await page.locator('#nameInput').fill('Pipí')
  await page.locator('[data-action=refresh-rank]').tap()
  assert.equal(await page.locator('#nameInput').inputValue(), 'Pipí')
  await capture(page, 'global-rank-edit')
  await page.locator('#nameInput').press('Enter')
  assert.equal(posts, 0)
  async function lose() {
    await page.locator('#angle').press('Home')
    await page.keyboard.down('Space')
    await page.locator('dialog').waitFor({ timeout: 22000 })
    await page.keyboard.up('Space')
  }
  await page.keyboard.press('Escape')
  await lose()
  await page.locator('dialog[data-mode=publish]').waitFor()
  assert.equal(posts, 0)
  await page.keyboard.press('Escape')
  await page.locator('dialog[data-mode=result]').waitFor()
  assert.equal(posts, 0)
  await page.getByRole('button', { name: 'Ranking', exact: true }).tap()
  await page.locator('[data-action=offer-score]').tap()
  await page.locator('[data-action=confirm-score]').tap()
  await page.locator('[data-action=view-ranking]').tap()
  await page.locator('.world-rank').waitFor()
  assert.match(await page.locator('.world-rank').innerText(), /#6/)
  assert.equal(posts, 1)
  assert.equal(savedScore, 500)
  assert.equal(await page.locator('.device-fold').count(), 0)
  await capture(page, 'global-rank-confirmed')
  offline = true
  await page.reload()
  await page.locator('#runBadge').tap()
  await page.getByText(/ranking unavailable/).waitFor()
  assert.match(await page.locator('.world').innerText(), /last synced/)
  assert.equal(posts, 1)
  offline = false
  await setSave(page, { ...fixture, name: 'Pipí', run: { ...fixture.run, score: 550 } })
  const estimate = page.waitForResponse(r => r.url().includes('candidate=550'))
  await lose()
  await page.locator('dialog[data-mode=result]').waitFor()
  await estimate
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('pipi-duck-1')).boardCache?.board.myScore === 500)
  assert.equal(await page.locator('dialog').getAttribute('data-mode'), 'result')
  assert.equal(posts, 1)
  projected = 5
  rateLimited = true
  await setSave(page, { ...fixture, name: 'Pipí', run: { ...fixture.run, score: 600 } })
  await lose()
  await page.locator('dialog[data-mode=publish]').waitFor()
  assert.match(await page.locator('dialog').innerText(), /WORLD RANK\s+#5/i)
  assert.equal(posts, 1)
  await page.locator('[data-action=confirm-score]').tap()
  await page.getByText(/Too many requests/).waitFor()
  await page.locator('[data-action=cancel-score]').tap()
  await page.getByRole('button', { name: 'Ranking', exact: true }).tap()
  await page.locator('.world-rank').waitFor()
  assert.equal(posts, 2, '429 is not retried on cancel or reopen')
  assert.equal(savedScore, 500)
  await page.close()
  console.log('Global guest, nickname, consent, one confirmed POST, offline reopen, ties and 429 OK')
}

// Save/share dialog: a server that never answers ends in an error with Retry, then saving works,
// and sharing never depends on saving.
async function publishShare(browser) {
  const page = await load(browser, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  let posts = 0, hang = true, saved = 0
  await page.route('**/api/**', route => {
    const req = route.request()
    if (req.method() === 'POST') {
      posts++
      if (hang) return // never answered
      saved = req.postDataJSON().score
    }
    const top = [9000, 4200, 4100].map((score, i) => ({ score, name: ['Ana', 'Bo', 'Mei'][i], rank: i + 1 }))
    return route.fulfill({ json: { rank: saved ? 2 : 0, total: saved ? 41 : 40, myScore: saved, myName: saved ? 'Nico' : '',
      projectedRank: new URL(req.url()).searchParams.get('candidate') ? 2 : null, top } })
  })
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await setSave(page, { seed: 145, sound: false, name: 'Nico', bestScore: 4761, run: { orderVersion: 2, score: 0 } })
  const open = async () => {
    await page.locator('#runBadge').tap()
    await page.locator('[data-action=offer-score]').tap()
    await page.locator('dialog[data-mode=publish]').waitFor()
  }
  await open()
  const dialog = page.locator('dialog')
  // The rank is filled in asynchronously after the dialog opens.
  await dialog.getByText('Heir to the Golden Throne').waitFor()
  assert.match(await dialog.innerText(), /#2[\s\S]*4,761[\s\S]*Heir to the Golden Throne[\s\S]*Top 4\.9%/i)
  const started = Date.now()
  await page.locator('[data-action=confirm-score]').tap()
  await page.locator('[data-action=confirm-score][aria-busy=true]').waitFor()
  assert.equal(posts, 1, 'the request leaves before the busy state renders')
  // While saving, the player can still share.
  await page.locator('[data-action=share-copy]').tap()
  await page.getByText('Link copied').waitFor()
  const shared = new URL(await page.evaluate(() => navigator.clipboard.readText()))
  assert.equal(shared.origin, new URL(url).origin)
  assert.equal(shared.pathname, '/s')
  assert.equal(shared.searchParams.get('p'), '4761')
  assert.equal(shared.searchParams.get('r'), '2')
  const facebook = new URL(await page.locator('.share-facebook').getAttribute('href'))
  assert.equal(facebook.searchParams.get('u'), shared.href)
  await page.locator('[data-action=confirm-score]', { hasText: 'Retry' }).waitFor({ timeout: 11000 })
  const waited = Date.now() - started
  assert.ok(waited >= 7500 && waited < 10500, 'timed out after ' + waited + ' ms')
  assert.match(await dialog.innerText(), /No answer from the server after 8 seconds/)
  assert.equal(await page.locator('[data-action=confirm-score]').isEnabled(), true)
  await capture(page, 'share-error')
  // Skip, reopen: nothing is left stuck.
  await page.locator('[data-action=cancel-score]').tap()
  await page.locator('dialog[data-mode=ranking] [data-action=offer-score]').tap()
  hang = false
  await page.locator('[data-action=confirm-score]').tap()
  await page.getByText('Saved to the ranking').waitFor()
  assert.equal(posts, 2)
  assert.equal(saved, 4761)
  assert.match(await page.locator('.share-x').getAttribute('href'), /^https:\/\/x\.com\/intent\/post\?text=/)
  const download = page.waitForEvent('download')
  await page.locator('[data-action=share-instagram]').tap()
  assert.equal((await download).suggestedFilename(), 'pipishot-score.png')
  await page.getByText(/Open Instagram/).waitFor()
  await page.locator('[data-action=view-ranking]').tap()
  await page.locator('.world-top .rank-title').first().waitFor()
  assert.equal(await page.locator('.world-top .rank-title').first().innerText(), 'The One Who Never Misses')
  await page.close()
  console.log('Save timeout, Retry, share while saving, clipboard, card download and titled Top 20 OK')
}

// Starter: a fresh browser practises three steps that leave the career untouched.
async function starter(browser) {
  const sizes = [[390, 844], [320, 568], [568, 320], [1280, 720]]
  const fresh = async (opts = { viewport: { width: 390, height: 844 } }, blocked = false) => {
    const p = await browser.newPage(opts)
    p.setDefaultTimeout(30000)
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (e) => e.type() === 'error' && errors.push(e.text()))
    await p.route('**/api/**', route => route.fulfill({ json: { rank: 0, total: 0, myScore: 0, top: [] } }))
    if (blocked) await p.addInitScript(() => {
      Storage.prototype.getItem = Storage.prototype.setItem = () => { throw new Error('blocked') }
    })
    await p.clock.install()
    await p.goto(url)
    await p.evaluate(() => document.fonts.ready)
    await p.clock.runFor(1500) // 1200 ms launch, then 300 ms of play
    return p
  }
  const p = await fresh()
  const save = () => p.evaluate(() => JSON.parse(localStorage.getItem('pipi-duck-1')))
  const keys = ['run', 'seed', 'best', 'records', 'sr', 'srGames', 'srHist', 'seen', 'bestScore', 'bestStreak', 'attempt']
  const career = async () => { const data = await save(); return keys.map((k) => data[k] ?? null) }
  const start = await career()
  const pill = () => p.locator('#runScore').textContent()
  const note = () => p.locator('#notice').innerText()
  const skip = p.locator('#skipStarter')
  const card = p.locator('dialog[data-mode=result]')
  const open = () => p.evaluate(() => document.querySelector('dialog').open)
  const reload = async () => {
    await p.reload()
    await p.evaluate(() => document.fonts.ready)
    await p.clock.runFor(1500) // 1200 ms launch, then 300 ms of play
  }
  // Hold Fire until the card opens, resting while the boss looks.
  const fire = async (angle, power) => {
    await p.locator('#angle').fill(String(angle))
    await p.locator('#power').fill(String(power))
    await p.evaluate(() => document.activeElement.blur())
    let held = false
    for (let i = 0; i < 700 && !(await open()); i++) {
      const wait = await p.evaluate(() => {
        const sign = document.querySelector('#wcSign')
        return !sign.hidden && sign.dataset.state === 'wait'
      })
      if (held === wait) {
        await p.keyboard[wait ? 'up' : 'down']('Space')
        held = !wait
      }
      await p.clock.runFor(100)
    }
    await p.keyboard.up('Space')
    assert.ok(await open(), 'the step ended: ' + JSON.stringify(await p.evaluate(() => [document.activeElement.outerHTML.slice(0, 60), document.querySelector('#fire').textContent.trim(), document.body.className, document.querySelector('#power').value, document.querySelector('#runScore').textContent, document.querySelector('#tip').textContent, document.querySelector('#tank').textContent, document.querySelector('#notice').textContent, document.querySelector('#wcSign').dataset.state, document.querySelector('#angle').value])))
    await p.clock.runFor(700)
    await p.waitForTimeout(650)
  }
  // The skip button covers nothing, on any screen, in any language.
  const fits = async (step) => {
    for (const lang of ['en', 'es', 'zh']) {
      await p.evaluate((value) => {
        const data = JSON.parse(localStorage.getItem('pipi-duck-1'))
        localStorage.setItem('pipi-duck-1', JSON.stringify({ ...data, lang: value }))
      }, lang)
      for (const [width, height] of sizes) {
        await p.setViewportSize({ width, height })
        await reload()
        const found = await p.evaluate(() => {
          const rect = (el) => el.getBoundingClientRect()
          const button = rect(document.querySelector('#skipStarter'))
          const hit = ['#logo', '#runBadge', '#tip', '#ranking', '#sound', '#pause', '#tank', '#support', '#drink', '#lang', '#zoom', '#fire', '#angle', '#power', '#wind', '#wcSign']
            .filter((id) => {
              const el = document.querySelector(id)
              if (!el || !el.getClientRects().length) return false
              const r = rect(el)
              return r.left < button.right - 1 && r.right > button.left + 1 && r.top < button.bottom - 1 && r.bottom > button.top + 1
            })
          const coach = document.querySelector('#notice')
          return { hit, width: button.width, height: button.height, left: button.left, right: button.right,
            screen: innerWidth, font: parseFloat(getComputedStyle(coach).fontSize), coach: rect(coach).width }
        })
        const where = `step ${step} ${lang} ${width}x${height} ${JSON.stringify(found)}`
        assert.deepEqual(found.hit, [], where)
        assert.ok(found.height >= 44, where)
        assert.ok(found.left >= 0 && found.right <= found.screen, where)
        assert.ok(found.coach <= found.screen && found.font >= 12, where)
        if (lang === 'en') await capture(p, `starter${step}_${width}x${height}`)
      }
    }
    await p.evaluate(() => {
      const data = JSON.parse(localStorage.getItem('pipi-duck-1'))
      localStorage.setItem('pipi-duck-1', JSON.stringify({ ...data, lang: 'en' }))
    })
    await p.setViewportSize({ width: 390, height: 844 })
    await reload()
  }

  assert.equal((await save()).starter, 0)
  assert.equal(await pill(), 'Starter 1/3')
  assert.match(await note(), /Drag to aim.*30% in the bowl/)
  await p.clock.runFor(5000)
  assert.match(await note(), /Drag to aim/, 'the coach line stays six seconds')
  await fits(1)

  // A reload in the middle of a step brings the same step back, with no penalty.
  await p.keyboard.down('Space')
  await p.clock.runFor(1500)
  await reload()
  await p.keyboard.up('Space')
  assert.equal(await pill(), 'Starter 1/3')
  assert.deepEqual(await career(), start)
  assert.doesNotMatch(await note(), /SR|reload/i)

  // Lost twice: the aim line comes on by itself, and no support is spent.
  for (let loss = 0; loss < 2; loss++) {
    assert.equal(await p.locator('#support').evaluate((el) => el.classList.contains('active')), false)
    await fire(5, 100)
    const text = await card.innerText()
    assert.match(text, /Try again/i)
    assert.match(text, /Nothing lost, this is practice/i)
    assert.doesNotMatch(text, /\bSR\b|New Run|Ranking|Share|Revive/i)
    assert.deepEqual(await career(), start)
    await p.locator('#panel [data-action=retry]').click()
    await p.clock.runFor(200)
    assert.equal(await pill(), 'Starter 1/3')
  }
  assert.equal(await p.locator('#support').evaluate((el) => el.classList.contains('active')), true)
  assert.equal((await save()).run.supports, 3)

  // The pause card offers the way out in place of New Run.
  await p.locator('#pause').click()
  assert.equal(await p.locator('#panel [data-action=newrun]').count(), 0)
  assert.match(await p.locator('#panel [data-action=skip-starter]').innerText(), /Skip Starter/i)
  await p.locator('#panel [data-action=resume]').first().click()
  await p.keyboard.press('n')
  assert.equal(await pill(), 'Starter 1/3')

  const aims = [[48, 68], [48, 68], [60, 66]]
  for (let step = 0; step < 3; step++) {
    assert.equal(await pill(), `Starter ${step + 1}/3`)
    if (step) {
      assert.match(await note(), step === 1 ? /Wind bends/ : /Boss turns round/)
      await fits(step + 1)
    }
    if (step === 1) {
      assert.equal(await p.locator('#power.coach-power').inputValue(), '60')
      assert.match(await note(), /68%/)
    }
    if (step === 2) {
      // The men's room as it opens: the boss is named, no strip banner, the opening aim is set.
      await reload()
      const seen = await p.evaluate(() => ({
        speech: JSON.parse(document.querySelector('#scene').dataset.speech),
        banner: document.querySelector('#realityBanner').hidden,
        aim: [document.querySelector('#angle').value, document.querySelector('#power').value],
      }))
      assert.equal(seen.speech.tag?.text, 'Boss')
      assert.equal(seen.speech.said, null, 'nothing talks over the coach line')
      assert.equal(seen.banner, true)
      assert.deepEqual(seen.aim, ['54', '68'])
    }
    await fire(...aims[step])
    const text = await card.innerText()
    // Practice points on one line, and the one tile as wide as the card's column.
    const shape = await p.evaluate(() => {
      const line = document.querySelector('.result.starter .score-hero p')
      const tiles = document.querySelector('.result.starter .result-tiles')
      return { height: line.getBoundingClientRect().height, font: parseFloat(getComputedStyle(line.querySelector('strong')).fontSize),
        fits: line.scrollWidth <= line.clientWidth + 1,
        tile: tiles.firstElementChild.getBoundingClientRect().width, tiles: tiles.getBoundingClientRect().width }
    })
    assert.ok(shape.height < shape.font * 1.8 && shape.fits, JSON.stringify(shape))
    assert.ok(shape.tile > shape.tiles - 2, JSON.stringify(shape))
    // On every screen, with the longest wording: whole, and inside its box.
    for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height })
      const wide = await p.evaluate(() => {
        const strong = document.querySelector('.result.starter .score-hero strong')
        const said = strong.textContent
        strong.textContent = 'Puntos de práctica: 9.999'
        const box = strong.closest('.score-hero').getBoundingClientRect(), r = strong.getBoundingClientRect()
        const found = { lines: strong.getClientRects().length, left: r.left - box.left, right: box.right - r.right }
        strong.textContent = said
        return found
      })
      assert.ok(wide.lines === 1 && wide.left >= -1 && wide.right >= -1, `${width}x${height} ${JSON.stringify(wide)}`)
      if (step === 0) await capture(p, `starter_pass_${width}x${height}`)
    }
    await p.setViewportSize({ width: 390, height: 844 })
    assert.match(text, new RegExp(`Starter ${step + 1}/3 done`, 'i'))
    assert.match(text, /Practice points: \d/i)
    assert.match(text, step === 2 ? /Start the real game/i : /Next/i)
    assert.doesNotMatch(text, /\bSR\b|New Run|Ranking|Share|Revive/i)
    await capture(p, `starter${step + 1}_pass`)
    // A language change keeps the card.
    if (step === 0) {
      await reload()
      assert.equal(await pill(), 'Starter 2/3', 'a cleared step stays cleared')
      continue
    }
    if (step < 2) assert.deepEqual(await career(), start)
    await p.locator('#panel [data-action=next]').click()
    await p.clock.runFor(200)
  }
  let data = await save()
  assert.equal(data.starter, 3)
  assert.deepEqual([data.run.round, data.run.score, data.run.bottles, data.run.supports, data.srGames || 0], [0, 0, 4, 4, 0])
  assert.equal(await skip.isHidden(), true)
  assert.equal(await p.locator('#support span').innerText(), '4')
  await reload()
  assert.equal(await skip.isHidden(), true)
  await p.close()

  // Starter rooms fetch no picture but their own bowl's; the last step fetches the man in it and what stage 1 will need.
  const { levelAt } = await import('../src/levels.js')
  const { sceneNames } = await import('../src/scenes.js')
  let seed = 1
  while (!sceneNames(levelAt(0, seed, 'en', 3, DAY)).length) seed++
  const wanted = sceneNames(levelAt(0, seed, 'en', 3, DAY)).map((name) => name + '.webp').sort()
  for (const step of [0, 1, 2]) {
    const s = await browser.newPage({ viewport: { width: 390, height: 844 } })
    const fetched = []
    s.on('pageerror', (e) => errors.push(e.message))
    s.on('request', (r) => r.url().includes('/scenes/') && fetched.push(r.url().split('/scenes/')[1]))
    await s.route('**/api/**', route => route.fulfill({ json: { rank: 0, total: 0, myScore: 0, top: [] } }))
    await s.addInitScript((data) => localStorage.setItem('pipi-duck-1', JSON.stringify(data)),
      { seed, starter: step, run: { orderVersion: 3, day: DAY } })
    await s.goto(url)
    await s.waitForTimeout(800)
    const bowls = fetched.filter((name) => /^toilet-/.test(name) && !(step === 2 && wanted.includes(name)))
    assert.ok(bowls.length < 2, 'bowls on step ' + (step + 1) + ': ' + bowls)
    assert.deepEqual(fetched.filter((name) => !bowls.includes(name)).sort(), step === 2 ? [...new Set(['man-0.webp', ...wanted])].sort() : [], 'pictures on step ' + (step + 1))
    await s.close()
  }

  // Skipping: never while the stream runs or just after, once however fast it is pressed.
  const q = await fresh()
  const button = q.locator('#skipStarter')
  // Two Playwright clicks can take longer than the 600ms guard on a busy host.
  // Advance only the simulation clock while testing this exact time window.
  await q.clock.pauseAt(new Date(await q.evaluate(() => Date.now() + 2000)))
  await q.keyboard.down('Space')
  await q.clock.runFor(500)
  await button.evaluate(el => el.click())
  await q.keyboard.up('Space')
  await button.evaluate(el => el.click())
  await q.clock.runFor(100)
  assert.equal(await q.locator('#runScore').textContent(), 'Starter 1/3')
  await q.clock.runFor(800)
  const box = await button.boundingBox()
  await q.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { clickCount: 2 })
  await q.clock.runFor(300)
  data = await q.evaluate(() => JSON.parse(localStorage.getItem('pipi-duck-1')))
  assert.deepEqual([data.starter, data.run.round, data.run.bottles, data.run.supports], [3, 0, 3, 3])
  assert.equal(await button.isHidden(), true)
  await q.close()

  // With storage blocked Starter still plays and can be left.
  const r = await fresh(undefined, true)
  assert.equal(await r.locator('#runScore').textContent(), 'Starter 1/3')
  await r.keyboard.down('Space')
  await r.clock.runFor(1000)
  await r.keyboard.up('Space')
  await r.clock.runFor(800)
  await r.locator('#skipStarter').click()
  await r.clock.runFor(300)
  assert.equal(await r.locator('#skipStarter').isHidden(), true)
  await r.close()
  console.log('Starter: three practice steps, nothing counted, loss help, skip and blocked storage OK')
}

// The pause button: the clock stands still behind its small card, P works it, and the menu is one tap on.
async function pauseButton(browser) {
  const p = await load(browser, { viewport: { width: 390, height: 844 } })
  await p.clock.install()
  await setSave(p, { seed: 1, sound: false, run: { orderVersion: 4, round: 2, day: DAY } })
  const clock = () => p.locator('#clock').textContent()
  const card = p.locator('#panel .hold')
  const focused = () => p.evaluate(() => document.activeElement?.dataset.action)
  const stands = async (label) => {
    const at = await clock()
    await p.clock.runFor(1500)
    assert.equal(await clock(), at, label + ' stands still')
  }
  const runs = async (label) => {
    assert.equal(await p.locator('dialog').isVisible(), false, label)
    const at = await clock()
    await p.clock.runFor(1500)
    assert.notEqual(await clock(), at, label + ' runs')
  }
  await p.clock.runFor(2000)
  await p.locator('#hold').click()
  assert.ok(await card.isVisible())
  assert.equal(await focused(), 'resume')
  await stands('paused by the button')
  await card.locator('[data-action=resume]').click()
  await runs('resumed')
  await p.locator('#scene').focus()
  await p.evaluate(() => document.activeElement.blur())
  for (const close of ['p', 'Escape', 'Enter', 'Space']) {
    await p.keyboard.press('p')
    assert.ok(await card.isVisible(), 'P opens')
    await stands('paused by P')
    await p.keyboard.press(close)
    await runs(close + ' closes')
    await p.evaluate(() => document.activeElement.blur())
  }
  await p.keyboard.press('Escape')
  assert.equal(await card.count(), 0, 'Esc still opens the menu')
  assert.ok(await p.locator('#panel .menu-settings').isVisible())
  await p.keyboard.press('p')
  await runs('P closes the menu')
  await p.locator('#hold').click()
  await card.locator('[data-action=pause]').click()
  assert.ok(await p.locator('#panel .menu-settings').isVisible(), 'Menu reaches the full menu')
  // 3 AM has it too.
  await p.locator('#panel [data-action=silent]').click()
  await p.clock.runFor(1000)
  if (!(await p.locator('dialog').isVisible())) {
    await p.locator('#hold').click()
    assert.ok(await card.isVisible(), '3 AM')
    await card.locator('[data-action=resume]').click()
    assert.equal(await p.locator('dialog').isVisible(), false)
  }
  await p.close()
  for (const [width, height] of [[320, 568], [360, 640], [390, 844], [568, 320], [667, 375], [1280, 720]]) {
    const page = await load(browser, { viewport: { width, height } })
    for (const lang of ['en', 'es', 'zh', 'ja', 'pt', 'id']) {
      await setSave(page, { seed: 1, sound: false, lang, run: { orderVersion: 4, round: 2, day: DAY } })
      await page.waitForTimeout(150)
      const label = width + 'x' + height + ' ' + lang
      assert.deepEqual(await overlaps(page), [], label + ' header')
      const button = await page.locator('#hold').boundingBox(),
        menu = await page.locator('#pause').boundingBox()
      assert.ok(button.width >= Math.min(40, menu.width) && button.height >= Math.min(40, menu.height), label + ' target')
      assert.ok(button.x + button.width <= menu.x, label + ' left of the menu')
      await page.locator('#hold').click()
      assert.ok(await page.locator('dialog').evaluate((el) => {
        const r = el.getBoundingClientRect()
        return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && el.scrollHeight <= el.clientHeight + 1
      }), label + ' card fits')
      if (lang === 'en') await capture(page, 'pause-' + width + 'x' + height)
    }
    await page.close()
  }
  console.log('pause button OK')
}

// Aim support draws its label only once the line reaches the bowl: sweep the aim until it says so.
async function aimSupport(browser) {
  const p = await load(browser, { viewport: { width: 390, height: 844 } })
  await setSave(p, { seed: 145, sound: false, run: { orderVersion: 2 } })
  await p.evaluate(() => {
    window.labels = []
    const fillText = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (text, ...rest) {
      window.labels.push(text)
      return fillText.call(this, text, ...rest)
    }
  })
  await p.locator('#support').click()
  const locked = () => p.evaluate(() => window.labels.includes('LOCKED'))
  for (let i = 0; i < 60 && !(await locked()); i++) {
    await p.locator('#power').press(i < 30 ? 'ArrowRight' : 'ArrowLeft')
    await p.waitForTimeout(50)
  }
  assert.ok(await locked(), 'the aim line never locked on')
  await p.evaluate(() => (window.labels = []))
  await p.waitForTimeout(300)
  assert.ok(await p.evaluate(() => window.labels.length), 'the game stopped drawing')
  await p.close()
  console.log('Aim support locks on and the game keeps running OK')
}
async function wideResults(browser) {
  const p = await browser.newPage({ viewport: { width: 1920, height: 945 }, reducedMotion: 'reduce' })
  p.on('pageerror', e => errors.push(e.message))
  await p.goto(url + '?mode=3am')
  await p.evaluate(() => document.fonts.ready)
  await p.keyboard.down('Space')
  await p.locator('dialog[data-mode=result][open]:not(.settling)').waitFor()
  await p.keyboard.up('Space')
  const check = async (label, count) => {
    const boxes = await p.locator('.result-actions button').evaluateAll(buttons => buttons.map(button => {
      const { x, y, width, height } = button.getBoundingClientRect()
      return { x, y, width, height, clipped: button.scrollWidth > button.clientWidth + 1 ||
        button.scrollHeight > button.clientHeight + 1, font: parseFloat(getComputedStyle(button).fontSize) }
    }))
    assert.equal(boxes.length, count, label)
    const [primary, ...secondary] = boxes
    const panel = await p.locator('.result-actions').boundingBox()
    const center = panel.x + panel.width / 2
    assert.ok(primary.width <= 300 && primary.width >= 200, label)
    assert.ok(Math.abs(primary.x + primary.width / 2 - center) < 1, label + ' primary off center')
    assert.ok(secondary[0].y >= primary.y + primary.height + 16, label + ' missing second row')
    assert.ok(Math.abs((secondary[0].x + secondary.at(-1).x + secondary.at(-1).width) / 2 - center) < 1, label + ' row off center')
    for (const box of boxes) {
      assert.ok(box.height >= 54 && box.font >= 14 && !box.clipped, label + JSON.stringify(box))
      assert.ok(box.y + box.height <= p.viewportSize().height, label + ' button off screen')
    }
    secondary.forEach((box, i) => {
      assert.ok(Math.abs(box.y - secondary[0].y) < 1 && Math.abs(box.width - secondary[0].width) < 1, label)
      if (i) assert.ok(box.x > secondary[i - 1].x + secondary[i - 1].width, label)
    })
  }
  await check('3 AM', 4)
  await capture(p, 'result_3am_desktop')
  await p.setViewportSize({ width: 390, height: 844 })
  const retry = await p.locator('.result-actions .big').boundingBox()
  assert.ok(retry.width > 340 && (await p.locator('.result-actions .secondary button').first().boundingBox()).y > retry.y + retry.height)
  await capture(p, 'result_3am_phone')
  const { Game } = await import('../src/game.js')
  const { results } = await import('../src/dialogs.js')
  const { trialCard } = await import('../src/modes.js')
  const g = new Game(3, false, 'smart')
  const { dayCode } = await import('../src/trial.js')
  const trial = new Game(0, false, null, { trial: dayCode(DAY) })
  await p.evaluate(() => document.body.classList.remove('silent'))
  for (const game of [g, trial]) Object.assign(game, { ended: true, moment: { kind: 'clean' } })
  for (const [width, height] of [[960, 600], [1366, 768], [2560, 1080]]) {
    await p.setViewportSize({ width, height })
    for (const lang of ['en', 'es', 'zh', 'ja', 'pt', 'id']) {
      const cases = [
        [results(g, { run: { bottles: 3 } }, lang), 5],
        [trialCard(trial, lang, { day: { n: -1, today: false } }), 6],
      ]
      for (const [html, count] of cases) {
        await p.locator('#panel').evaluate((el, html) => { el.innerHTML = html }, html)
        await check(width + ' ' + lang + ' ' + count, count)
        if (width === 960 && lang === 'es') await capture(p, 'result_dense_' + count)
      }
    }
  }
  await p.close()
  console.log('Desktop result actions, six languages and phone resize OK')
}

// A result on an upright phone is a sheet along the bottom: every control whole, the rows without
// scrolling, the stage above it with his head in view. A guest's place is offered only by the sign-in
// build, so that one is made here and served in place of the page.
async function resultSheet(browser) {
  const dir = fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'pipi-auth-'))
  require('node:child_process').execFileSync(process.execPath, ['build.js'], {
    env: { ...process.env, AUTH_REQUIRED: 'true', OUT_DIR: dir }, stdio: 'ignore',
  })
  const page = fs.readFileSync(dir + '/index.html')
  const { Game } = await import('../src/game.js')
  const { results } = await import('../src/dialogs.js')
  // A won card with everything a turn can bring at once.
  const won = (lang) => {
    const g = new Game(3, false, 'smart', { bottles: 3, supports: 3 })
    Object.assign(g, { ended: true, hits: 150, lang, parcels: 1, moment: { kind: 'clean' }, endQuote: 'I could cry. Out of my eyes, even.',
      sr: { before: 1190, after: 1215, delta: 25 },
      score: { points: 1240, time: 8.4, runScore: 12345, streak: 5, bottles: 3, supports: 2, bankBonus: 320, maxBounces: 2,
        gift: { type: 'drink', bottle: 'xl' }, reality: { bonus: 2, clears: 4, newTitle: false, title: 1 } } })
    g.feats.slips = 1
    return results(g, { run: {}, bestScore: 1 }, lang)
  }
  const check = (p, label, most) => p.evaluate(([label, most]) => {
    const sheet = document.querySelector('dialog'), box = sheet.getBoundingClientRect(), rows = sheet.querySelector('.result-scroll')
    const faults = []
    const say = (ok, what) => ok || faults.push(label + ': ' + what)
    say(Math.abs(box.bottom - innerHeight) < 1 && box.left === 0 && box.width === innerWidth, 'not a sheet ' + JSON.stringify(box))
    say(box.height <= most * innerHeight, 'sheet ' + Math.round(box.height) + ' of ' + innerHeight)
    say(rows.scrollHeight <= rows.clientHeight + 1, 'rows scroll')
    for (const el of sheet.querySelectorAll('button')) {
      const r = el.getBoundingClientRect(), name = el.dataset.action
      say(r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth, name + ' off the screen')
      say(el.scrollWidth <= el.clientWidth + 1, name + ' label cut')
      say(r.height >= 40, name + ' is ' + r.height + ' high')
      for (const [x, y] of [[0.5, 0.5], [0.5, 0.1], [0.5, 0.9], [0.06, 0.5], [0.94, 0.5]])
        say(el.contains(document.elementFromPoint(r.left + r.width * x, r.top + r.height * y)), name + ' covered at ' + [x, y])
    }
    const stars = sheet.querySelector('.result-stars')
    const edge = (stars || sheet).getBoundingClientRect().top
    const head = Number(document.querySelector('#stage').dataset.head)
    say(document.elementFromPoint(innerWidth / 2, edge / 2).closest('dialog') === sheet, 'backdrop')
    say(getComputedStyle(document.querySelector('header')).visibility === 'hidden', 'HUD shows')
    say(head >= 0 && head < edge - 30, 'head ' + head + ' against the sheet at ' + edge)
    return faults
  }, [label, most])
  for (const [width, height, lang] of [[360, 634, 'en'], [390, 740, 'ja'], [320, 568, 'es']]) {
    const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
    p.on('pageerror', (e) => errors.push(e.message))
    await p.route('https://accounts.google.com/gsi/client', (r) => r.fulfill({ contentType: 'application/javascript',
      body: 'window.google={accounts:{id:{initialize(){},renderButton(){},disableAutoSelect(){}}}}' }))
    await p.route(url, (r) => r.fulfill({ contentType: 'text/html', body: page }))
    await p.route('**/api/**', (r) => r.fulfill({ json: r.request().url().includes('/auth/') ? { account: null }
      : { rank: 0, total: 4, myScore: 0, projectedRank: r.request().url().includes('candidate=') ? 3 : null, top: [] } }))
    await p.addInitScript((value) => localStorage.getItem('pipi-duck-1') || localStorage.setItem('pipi-duck-1', value),
      JSON.stringify({ seed: 145, starter: 3, sound: false, lang, bestScore: 4584, run: { orderVersion: 2, day: DAY, score: 2216, streak: 2, bottles: 0 } }))
    await p.clock.install()
    await p.goto(url)
    await p.locator('[data-auth=play]').click()
    await p.clock.runFor(600)
    await p.locator('#power').press('Home')
    await p.keyboard.down('Space')
    for (let i = 0; i < 300 && !(await p.locator('dialog[data-mode=result][open]').count()); i++) await p.clock.runFor(100)
    await p.keyboard.up('Space')
    await p.locator('.guest-claim-banner').waitFor()
    const size = width + 'x' + height
    const settle = async () => {
      await p.clock.runFor(900)
      await p.waitForTimeout(400)
    }
    await settle()
    // The narrowest phone has less to spare.
    assert.deepEqual(await check(p, 'lost ' + size, width < 360 ? 0.72 : 0.645), [])
    await capture(p, 'sheet_lost_' + size)
    await p.evaluate((html) => (document.querySelector('#panel').innerHTML = html), won(lang))
    await settle()
    assert.deepEqual(await check(p, 'won ' + size, width < 360 ? 0.8 : 0.685), [])
    await capture(p, 'sheet_won_' + size)
    await p.evaluate(() => document.querySelector('dialog').close())
    await p.clock.runFor(100)
    assert.equal(await p.locator('#stage').evaluate((el) => el.style.transform), '', 'the stage goes back')
    await p.close()
  }
  fs.rmSync(dir, { recursive: true, force: true })
  console.log('Result sheet: whole controls, height, stage and head above it, at three phone sizes OK')
}

;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || ['/usr/bin/chromium'].find(require('node:fs').existsSync),
  })
  try {
    const checks = { layout, touch, pinch, wheel, desktop, offline, savedLevels, reviveAndTimer, scrubFrames, shuffledSway, weatherRow, compactHUD, runnerLook, bottleRewardsAndPauseRank, globalRank, hazards, publishShare, realityCheck, langMenu, bossRestroom, goalHints, newRunSafety, scenes, visitor, aimSupport, starter, pauseButton, resultSheet, wideResults }
    for (const check of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(checks))
      await checks[check](browser)
    assert.deepEqual(errors, [])
    console.log('No browser errors')
  } finally {
    await browser.close()
  }
})()
