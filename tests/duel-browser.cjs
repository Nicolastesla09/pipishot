// Crossing Streams in a real browser: npm run build && node --test tests/duel-browser.cjs
const test = require('node:test')
const assert = require('node:assert/strict')
const { SIZES, dir, finish, open, press, sized, start } = require('./play.cjs')
const shot = dir('duel')
const career = { seed: 145, starter: 3, run: { orderVersion: 2, round: 3, score: 700, streak: 2 } }
let LANGS, duo

test.before(async () => {
  ;({ LANGS } = await import('../src/i18n.js'))
  ;({ duo } = await import('../src/duo-i18n.js'))
  await start()
})
test.after(finish)

const enter = async (p) => {
  await p.keyboard.press('Escape')
  await press(p, 'modes')
  await press(p, 'duel')
}
const doIt = async (p, name) => {
  await p.waitForFunction(() => !document.querySelector('#duel .settling'))
  await p.locator('#duel [data-do="' + name + '"]').last().click()
}
const counting = (p) => p.waitForFunction(() => !document.querySelector('#duel').classList.contains('carded') && document.querySelector('.duel-count').hidden)
const hud = (p) => p.evaluate(() => [0, 1].map((i) => ({
  share: parseInt(document.querySelector('.duel-side.s' + i + ' strong').textContent),
  tank: Number(document.querySelector('.duel-side.s' + i + ' .duel-tank').getAttribute('aria-valuenow')),
})))
const card = (p) => p.locator('.duel-card').innerText().then((s) => s.replace(/\s+/g, ' '))
const pace = (p) => p.evaluate(() => new Promise((done) => {
  const times = []
  let last = performance.now()
  const tick = (now) => {
    times.push(now - last)
    last = now
    times.length < 60 ? requestAnimationFrame(tick) : done(times.slice(5).sort((a, b) => a - b)[27])
  }
  requestAnimationFrame(tick)
}))
// Everything of the match that is cut off, off the screen, or over a neighbour.
const crowded = (p) => p.evaluate(() => {
  const out = []
  const box = (s) => [...document.querySelectorAll('#duel ' + s)].filter((e) => e.getClientRects().length).map((e) => [s, e.getBoundingClientRect(), e])
  const all = ['.duel-side', '.duel-mid', '.duel-tools .tool', '.duel-keys', '.duel-card'].flatMap(box)
  for (const [s, r, e] of all) {
    if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) out.push('off ' + s)
    if (e.scrollWidth > e.clientWidth + 1) out.push('cut ' + s)
    if (s !== '.duel-card') for (const [o, q, f] of all) if (f !== e && o !== '.duel-card' && r.left < q.right - 0.5 && r.right > q.left + 0.5 && r.top < q.bottom - 0.5 && r.bottom > q.top + 0.5) out.push(s + ' over ' + o)
  }
  return out
})

test('two people play a match on one keyboard, and play it again', async () => {
  const p = await open('', { opts: { viewport: { width: 1280, height: 720 } }, save: career, down: true })
  const before = await p.evaluate(() => localStorage.getItem('pipi-duck-1'))
  await enter(p)
  await shot(p, 'intro')
  await doIt(p, 'start')
  await counting(p)
  // Both hold fire at once, and one of them steers.
  await p.keyboard.down('KeyF')
  await p.keyboard.down('Enter')
  for (const key of ['KeyD', 'KeyA']) {
    await p.keyboard.down(key)
    await p.waitForTimeout(250)
    await p.keyboard.up(key)
  }
  await p.waitForTimeout(1200)
  await shot(p, 'crossing')
  const mid = await hud(p)
  assert.ok(mid[0].tank < 95 && mid[1].tank < 95 && mid[0].tank > 50, JSON.stringify(mid))
  // Looking away stops everything and lets go of every key.
  await p.keyboard.press('Escape')
  assert.match(await card(p), new RegExp(duo('en', 'pausedT')))
  const still = await hud(p)
  await p.waitForTimeout(700)
  assert.deepEqual(await hud(p), still)
  await doIt(p, 'resume')
  await p.waitForTimeout(700)
  assert.deepEqual((await hud(p)).map((s) => s.tank), still.map((s) => s.tank), 'no key is still held')
  await p.keyboard.up('KeyF')
  await p.keyboard.up('Enter')
  // From here only the left one plays: two rounds in a row are the match.
  const alone = async (name) => {
    await p.keyboard.down('KeyF')
    await p.locator('.duel-card:not([hidden])').waitFor({ timeout: 60000 })
    await p.keyboard.up('KeyF')
    await shot(p, name)
  }
  await alone('round-1')
  assert.match(await card(p), new RegExp(duo('en', 'roundWon', { name: 'Player 1' })))
  const score = await hud(p)
  await doIt(p, 'replay')
  await p.locator('.duel-skip').waitFor()
  await p.locator('.duel-skip').waitFor({ state:'hidden', timeout:12000 })
  assert.deepEqual(await hud(p), score)
  assert.match(await card(p), new RegExp(duo('en', 'roundWon', { name: 'Player 1' })))
  await doIt(p, 'next')
  await counting(p)
  await alone('match')
  assert.match(await card(p), new RegExp(duo('en', 'duelWon', { name: 'Player 1' })))
  assert.match(await card(p), /2 : 0/)
  await doIt(p, 'replay')
  await doIt(p, 'skip')
  assert.match(await card(p), /2 : 0/)
  await doIt(p, 'start')
  await counting(p)
  assert.deepEqual((await hud(p)).map((s) => s.share), [0, 0])
  await p.keyboard.press('Escape')
  await doIt(p, 'close')
  assert.equal(await p.locator('#duel').count(), 0)
  assert.equal(await p.evaluate(() => document.querySelector('dialog[open]').dataset.screen), 'modes')
  assert.equal(await p.evaluate(() => localStorage.getItem('pipi-duck-1')), before, 'the campaign is as it was')
  await p.context().close()
})

test('on a touch screen each half is a player', async () => {
  const p = await open('', { opts: sized([844, 390]), save: career, down: true })
  await enter(p)
  await doIt(p, 'start')
  await counting(p)
  const cdp = await p.context().newCDPSession(p)
  const touch = (type, ...points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) })
  await touch('touchStart', [150, 250], [700, 250])
  await touch('touchMove', [170, 230], [690, 240])
  await p.waitForTimeout(1500)
  await shot(p, 'touch')
  const both = await hud(p)
  assert.ok(both.every((s) => s.tank < 95), JSON.stringify(both))
  await touch('touchEnd')
  await p.waitForTimeout(100)
  const after = await hud(p)
  await p.waitForTimeout(600)
  assert.deepEqual((await hud(p)).map((s) => s.tank), after.map((s) => s.tank), 'letting go stops both')
  await p.context().close()
})

test('it fits every size in every language, and stands still when motion is reduced', async () => {
  for (const size of SIZES)
    await Promise.all(LANGS.map(async (lang) => {
      const name = lang + '-' + size.join('x')
      const p = await open('', { opts: sized(size), save: { ...career, lang }, down: true, more: { reducedMotion: 'reduce' } })
      await enter(p)
      assert.deepEqual(await crowded(p), [], 'intro ' + name)
      if (lang === 'es') await shot(p, 'intro-' + name)
      await doIt(p, 'start')
      await counting(p)
      assert.deepEqual(await crowded(p), [], 'play ' + name)
      if (['es', 'zh'].includes(lang)) await shot(p, 'play-' + name)
      await p.context().close()
    }))
})

test('two full streams and their collisions are drawn at a playable rate', async () => {
  const p = await open('', { opts: { viewport: { width: 1280, height: 720 } }, save: career, down: true })
  await enter(p)
  await doIt(p, 'start')
  await counting(p)
  await p.keyboard.down('KeyF')
  await p.keyboard.down('Enter')
  await p.waitForTimeout(1200)
  const duel = await pace(p)
  // The stage of the campaign, with its stream on, is the measure: this machine may have no graphics chip.
  const q = await open('?play=t-bell', { opts: { viewport: { width: 1280, height: 720 } }, save: career, down: true })
  await q.keyboard.down('Space')
  await q.waitForTimeout(1200)
  const stage = await pace(q)
  console.log('median frame ms: duel', duel.toFixed(1), 'stage', stage.toFixed(1))
  assert.ok(duel < Math.max(20, stage * 1.35), duel + ' against ' + stage)
  await q.context().close()
  await p.context().close()
})
