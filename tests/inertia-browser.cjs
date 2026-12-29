// npm run build && node --test tests/inertia-browser.cjs
const test = require('node:test')
const assert = require('node:assert/strict')
const { start, finish, open, press, clash, spill, dir, sized, url } = require('./play.cjs')
const { stageCode, MOTION_ORDER } = require('../src/stage-codes.js')
const { INSERTIONS } = require('../src/wild.js')
const shot = dir('cabins')
let browser
test.before(async () => { browser = await start() })
test.after(finish)

test('the launch mark and bottom credit are centered and leave the game usable', async () => {
  for (const size of [[360,640], [1440,900]]) {
    const p = await browser.newPage({ ...sized(size), reducedMotion: 'reduce' })
    try {
      // Freeze before navigation so even a busy runner can inspect the 1.2 s mark.
      const now = Date.UTC(2026, 0, 1)
      await p.clock.install({ time: new Date(now) })
      await p.clock.pauseAt(new Date(now + 1000))
      await p.goto(url, { waitUntil: 'domcontentloaded' })
      const placement = await p.evaluate(() => {
        const logo = document.querySelector('#launch img')
        const credit = document.querySelector('#launch span')
        const box = logo.getBoundingClientRect(), footer = credit.getBoundingClientRect()
        const centered = rect => Math.abs(rect.x + rect.width / 2 - innerWidth / 2) < 1
        return [logo.naturalWidth > 0, centered(box), centered(footer), credit.textContent,
          Math.abs(box.y + box.height / 2 - innerHeight / 2) < 1,
          footer.top > innerHeight * 0.8 && footer.bottom < innerHeight]
      })
      assert.deepEqual(placement, [true, true, true, 'by LSN', true, true])
      await shot(p, 'launch-' + size[0])
      await p.clock.runFor(1201)
      await p.locator('#launch').waitFor({ state: 'detached', timeout: 5000 })
      assert.ok(await p.locator('#fire').isVisible())
    } finally {
      await p.context().close()
    }
  }
})

test('each new challenge loads the pictured room and its timed cue', async () => {
  for (const [n,index] of INSERTIONS.entries()) {
    const code = stageCode({ orderVersion: MOTION_ORDER, index, seed: 42 })
    const p = await open('?play=' + code, { opts: sized(n === 1 ? [1440,900] : [360,640]),
      save: { starter: 3, lang: 'en', sound: false } })
    try {
      const img = p.locator('.stage-scene')
      await img.evaluate(el => el.decode())
      assert.equal(await img.getAttribute('src'), '/challenge-scenes/' + (92 + n) + '.jpg')
      assert.deepEqual(await spill(p), [])
      await press(p, 'dare-accept')
      await p.waitForFunction(room => performance.getEntriesByType('resource').some(
        e => e.name.endsWith('/scenes/room-' + room + '.webp') && e.decodedBodySize > 0), 92 + n)
      await p.locator('#sign').filter({ hasText: ['Braking', 'Free fall', '3.8 rpm'][n] }).waitFor({ timeout: 15000 })
      assert.deepEqual(await clash(p), [])
      await shot(p, 'stage-' + (index + 1))
    } finally {
      await p.context().close()
    }
  }
})
