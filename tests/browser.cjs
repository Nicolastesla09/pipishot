const assert = require('node:assert/strict')
const fs = require('node:fs')
const { chromium } = require('playwright')
const url = process.env.GAME_URL || 'http://127.0.0.1:3000/'
const out = 'output/playwright/'
fs.mkdirSync(out, { recursive: true })
const errors = []
const capture = (page, name) => page.screenshot({ path: out + name + '.png' })
async function load(browser, opts = {}, offline = false) {
  const p = await browser.newPage(opts)
  p.setDefaultTimeout(12000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  if (offline) {
    await p.context().setOffline(true)
    await p.setContent(fs.readFileSync('./dist/index.html', 'utf8'))
  } else await p.goto(url)
  await p.evaluate(() => document.fonts.ready)
  return p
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
    const issues = await p.evaluate(() => {
      const ids = [
        '#logo',
        '#srBadge',
        '#runBadge',
        '#ranking',
        '#tip',
        '#physics',
        '#drink',
        '#sound',
        '#pause',
        '#tank',
        '#support',
        '#lang',
        '#zoom',
        '#fire',
        '#angle',
        '#power',
      ]
      const rects = ids.map((id) => document.querySelector(id).getBoundingClientRect())
      return ids.filter((id, i) => {
        const r = rects[i]
        if (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight) return true
        return rects.some(
          (b, j) =>
            i !== j && r.top < b.bottom && r.bottom > b.top && r.right > b.left && r.left < b.right,
        )
      })
    })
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
async function desktop(browser) {
  const p = await load(browser, { viewport: { width: 1280, height: 760 } })
  const meter = p.locator('#tank')
  const remaining = async () => Number(await meter.getAttribute('aria-valuenow'))
  const dialog = p.locator('dialog')
  const click = (name) => p.getByRole('button', { name, exact: true }).click()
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
  // New Run wipes the score: the first tap only arms it, the second one confirms.
  await p.keyboard.press('Escape')
  await dialog.waitFor()
  await click('New Run (3/3)')
  assert.ok(await dialog.isVisible())
  await p.getByRole('button', { name: 'Tap again to confirm' }).click()
  await dialog.waitFor({ state: 'hidden' })
  assert.equal(await remaining(), 100)
  await win(p)
  await capture(p, 'win')
  await dialog.getByRole('button', { name: 'Ranking' }).click()
  await capture(p, 'ranking')
  assert.equal(await p.locator('tbody tr').count(), 1)
  await p.keyboard.press('Escape')
  assert.ok(await dialog.getByRole('button', { name: 'Ranking' }).isVisible())
  await click('Next Challenge')
  await p.reload()
  assert.equal(await p.locator('#sound').getAttribute('aria-pressed'), 'false')
  await p.locator('#ranking').click()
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
  await dialog.getByText('New Run (3/3)', { exact: true }).click()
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
async function setSave(page, data) {
  await page.evaluate((value) => localStorage.setItem('pipi-duck-1', JSON.stringify(value)), data)
  await page.reload()
}
async function savedLevels(browser) {
  const page = await load(browser, { viewport: { width: 1280, height: 720 } })
  const best = [3, 2, 3, 1, 2, 3, 3, 2, 1, 0]
  await setSave(page, { best, seed: 1, sound: false })
  assert.equal(await page.getAttribute('#sound', 'aria-pressed'), 'false')
  await page.locator('#pause').click()
  await page.locator('[data-action="lang:es"]').click()
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('pipi-duck-1')))
  assert.deepEqual((await saved()).best, best.slice(0, 9))
  const { levelAt } = await import('../src/levels.js')
  const raised = Array.from({length: 40}, (_, i) => i).find(i => levelAt(i, 1).lift && !levelAt(i, 1).timeLimit)
  await setSave(page, { best, seed: 1, sound: false, run: { round: raised } })
  await capture(page, 'raised')
  const moving = Array.from({length: 40}, (_, i) => i).find(i => levelAt(i, 1).move && !levelAt(i, 1).timeLimit)
  await page.setViewportSize({ width: 390, height: 844 })
  await setSave(page, { best, seed: 1, sound: false, run: { round: moving } })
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
  await setSave(page, { seed: 660, sound: false })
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
  const { levelAt } = await import('../src/levels.js')
  const boss = Array.from({length: 40}, (_, i) => i).find(i => levelAt(i, 660).boss)
  await setSave(page, { seed: 660, sound: false, run: { round: boss } })
  const clock = page.locator('#clock')
  await clock.waitFor()
  await page.locator('#pause').tap()
  const paused = await clock.innerText()
  await page.waitForTimeout(1150)
  assert.equal(await clock.innerText(), paused)
  await page.locator('[data-action=resume]').first().tap()
  await page.locator('[data-action=revive]').waitFor({ timeout: 22000 })
  assert.match(await clock.innerText(), /0\.0s/)
  assert.equal(await page.getAttribute('#tank', 'aria-valuenow'), '100')
  await page.close()
  console.log('Touch scrub, reload, held key, pause and boss timeout OK')
}
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || '/usr/bin/chromium',
  })
  try {
    const checks = { layout, touch, desktop, offline, savedLevels, reviveAndTimer }
    for (const check of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(checks))
      await checks[check](browser)
    assert.deepEqual(errors, [])
    console.log('No browser errors')
  } finally {
    await browser.close()
  }
})()
