// npm run build && node --test tests/wild-browser.cjs
const test = require('node:test')
const assert = require('node:assert/strict')
const { dir, finish, open, press, sized, spill, start, clash } = require('./play.cjs')
const { WILD_FIRST, WILD_SLOTS } = require('../src/wild.js')
const { stageCode, WILD_ORDER } = require('../src/stage-codes.js')
const shot = dir('wild')

test.before(start)
test.after(finish)

test('each landscape opens from its own Challenge card and loads matching art on a phone', async () => {
  for (const [n, index] of WILD_SLOTS.entries()) {
    const room = WILD_FIRST + n
    const code = stageCode({ orderVersion: WILD_ORDER, index, seed: 42 })
    const p = await open('?play=' + code, { opts: sized([360, 640]), save: { starter: 3, lang: 'en', sound: false } })
    try {
      const image = p.locator('.stage-scene')
      await image.evaluate(img => img.decode())
      assert.equal(await image.getAttribute('src'), '/challenge-scenes/' + room + '.jpg')
      assert.deepEqual(await spill(p), [])
      await press(p, 'dare-accept')
      await p.waitForFunction(path => performance.getEntriesByType('resource').some(e => e.name.endsWith(path) && e.decodedBodySize > 0),
        '/scenes/room-' + room + '.webp', { timeout: 5000 })
      await p.waitForTimeout(1500)
      await shot(p, 'play-' + room)
      assert.deepEqual(await clash(p), [])
    } finally {
      await p.context().close()
    }
  }
})

test('the campaign warns before a fall in rain and a cough in the ash cloud', async () => {
  for (const [round, warning, active] of [[22, 'Lower aim', 'Whoa!'], [34, 'Ash!', 'Cough!']]) {
    const save = { seed: 42, starter: 3, lang: 'en', sound: false, run: { round, orderVersion: WILD_ORDER } }
    const p = await open('', { opts: sized([360, 640]), save })
    try {
      const fire = await p.locator('#fire').boundingBox()
      if (round === 22) await p.locator('#angle').fill('85')
      await p.mouse.move(fire.x + 10, fire.y + 12)
      await p.mouse.down()
      for (const text of [warning, active]) {
        await p.locator('#sign').filter({ hasText: text }).waitFor({ timeout: 8000 })
      }
      await p.waitForTimeout(245)
      await shot(p, 'event-' + round)
      await p.mouse.up()
      assert.deepEqual(await clash(p), [])
    } finally {
      await p.context().close()
    }
  }
})

test('idle heat shows steam and stops consuming water while paused', async () => {
  const save = { seed: 42, starter: 3, lang: 'en', sound: false, run: { round: 4, orderVersion: WILD_ORDER } }
  const p = await open('', { opts: sized([360, 640]), save })
  try {
    await p.locator('#tank.evaporating .vapor').waitFor()
    const tank = p.locator('#tank')
    await p.waitForFunction(() => Number(document.querySelector('#tank').getAttribute('aria-valuenow')) <= 96)
    await shot(p, 'evaporation')
    await p.locator('#pause').click()
    const paused = await tank.getAttribute('aria-valuenow')
    await p.waitForTimeout(1200)
    assert.equal(await tank.getAttribute('aria-valuenow'), paused)
  } finally {
    await p.context().close()
  }
})

test('snow and space hazards announce their direction before taking effect', async () => {
  for (const [round, text] of [[16, 'Snow gust'], [58, 'Beam lifts']]) {
    const save = { seed: 42, starter: 3, lang: 'en', sound: false, run: { round, orderVersion: WILD_ORDER } }
    const p = await open('', { opts: sized([360, 640]), save })
    try {
      for (const state of ['warn', 'on'])
        await p.locator('#sign[data-state=' + state + ']').filter({ hasText: text }).waitFor({ timeout: 10000 })
      await p.waitForFunction(() => {
        const sign = document.querySelector('#sign')
        return !sign.hidden && sign.dataset.state === 'on' && sign.querySelector('em').style.transform !== 'scaleX(1)'
      })
      const gap = await p.evaluate(() => {
        const banner = document.querySelector('#realityBanner')
        const sign = document.querySelector('#sign')
        return banner.hidden ? 0 : banner.getBoundingClientRect().top - sign.getBoundingClientRect().bottom
      })
      assert.ok(gap >= 0, 'intro covers hazard')
      await shot(p, 'pulse-' + round)
      assert.deepEqual(await clash(p), [])
    } finally {
      await p.context().close()
    }
  }
})
