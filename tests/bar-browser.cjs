// The open bar in a real browser: npm run build && node --test tests/bar-browser.cjs
const test = require('node:test')
const assert = require('node:assert/strict')
const { SIZES, aim, clash, dir, finish, open, press, sized, spill, start } = require('./play.cjs')
const shot = dir('bar')
const career = { seed: 145, starter: 3, run: { orderVersion: 2, round: 3, score: 700, streak: 2 } }
let ids

test.before(async () => {
  ids = (await import('../src/bar.js')).DRINK_IDS
  await start()
})
test.after(finish)
const tank = async (p) => parseInt(await p.locator('#tank span').innerText())
const banner = (p) => p.locator('#realityBanner').innerText()

test('every drink works by touch and by key, says what it does, and the campaign keeps its pockets', async () => {
  const p = await open('', { save: career, down: true })
  await p.keyboard.press('Escape')
  await press(p, 'modes')
  await press(p, 'play:t-free-1')
  assert.equal(await p.locator('#drink').isVisible(), false)
  assert.equal(await p.locator('#bar button').count(), 10)
  await p.waitForTimeout(400)
  await shot(p, 'open')
  await aim(p, 52, 40)
  await p.locator('[data-brew=beer]').tap()
  assert.ok((await tank(p)) > 150)
  assert.match(await banner(p), /Draught beer[\s\S]*200%/)
  assert.equal(await p.locator('#bar .on').count(), 1)
  for (const [i, id] of ids.entries()) {
    await p.keyboard.press(String((i + 1) % 10))
    const said = await banner(p)
    assert.ok(id === 'mystery' ? /It was .+!/.test(said) : said.length > 20, id)
    await p.keyboard.down('Space')
    await p.waitForTimeout(650)
    await shot(p, id)
    await p.keyboard.up('Space')
    await p.waitForTimeout(250)
  }
  assert.ok((await p.locator('#bar .on').count()) <= 2)
  await p.keyboard.press('Escape')
  assert.equal(await p.locator('.drink-list dt').count(), 10)
  await shot(p, 'menu')
  assert.deepEqual(await spill(p), [])
  await press(p, 'resume')
  await p.reload()
  assert.equal(await tank(p), 100, 'a reload starts afresh')
  assert.equal(await p.locator('#bar .on').count(), 0)
  await p.keyboard.press('Escape')
  await press(p, 'leave-silent')
  assert.equal(await p.locator('#bar').isVisible(), false)
  assert.equal(await p.locator('#drink').isVisible(), true)
  const after = await p.evaluate(() => JSON.parse(localStorage.getItem('pipi-duck-1')))
  assert.deepEqual([after.run.score, after.run.round, after.run.bottleTypes], [700, 3, ['classic', 'classic', 'classic']])
  await p.context().close()
})

test('a second finger is served while the first holds Fire', async () => {
  const p = await open('?play=t-free-1', { save: career, down: true })
  const at = async (sel) => {
    const r = await p.locator(sel).boundingBox()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  }
  const fire = await at('#fire'),
    tea = await at('[data-brew=energy]')
  const cdp = await p.context().newCDPSession(p)
  const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points })
  await touch('touchStart', [{ ...fire, id: 1 }])
  await p.waitForTimeout(300)
  await touch('touchStart', [{ ...fire, id: 1 }, { ...tea, id: 2 }])
  const before = await tank(p)
  await p.waitForTimeout(200)
  assert.ok((await tank(p)) < before, 'the water still runs under the first')
  // Playwright's browser lifts all fingers at once.
  await touch('touchEnd', [])
  await p.waitForTimeout(100)
  assert.equal(await p.locator('#bar .on').getAttribute('data-brew'), 'energy')
  await p.context().close()
})

test('the bar fits every size in every language', async () => {
  for (const [i, size] of SIZES.entries()) {
    const lang = ['es', 'zh', 'es', 'en'][i],
      name = lang + '-' + size.join('x')
    const p = await open('?play=t-free-' + ((i % 3) + 1), { opts: sized(size), save: { ...career, lang }, down: true, more: { reducedMotion: i % 2 ? 'reduce' : 'no-preference' } })
    await p.waitForTimeout(500)
    await p.keyboard.press('3')
    await p.keyboard.press('2')
    await shot(p, 'play-' + name)
    assert.deepEqual(await clash(p), [], 'play ' + name)
    const low = await p.evaluate(() => {
      const bar = document.querySelector('#bar').getBoundingClientRect(),
        deck = document.querySelector('.controls').getBoundingClientRect(),
        button = document.querySelector('#bar button').getBoundingClientRect()
      return { over: bar.bottom > deck.top + 0.5, left: bar.left < 0, right: bar.right > innerWidth + 0.5, tall: button.height >= 44, wide: button.width >= 44 }
    })
    assert.deepEqual(low, { over: false, left: false, right: false, tall: true, wide: true }, name)
    await p.keyboard.press('Escape')
    await shot(p, 'menu-' + name)
    assert.deepEqual(await spill(p), [], 'menu ' + name)
    await press(p, 'modes')
    assert.deepEqual(await spill(p), [], 'hub ' + name)
    await p.context().close()
  }
})
