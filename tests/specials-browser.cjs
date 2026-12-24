// The special stages and the gauntlet in a real browser:
//   npm run build && node --test tests/specials-browser.cjs
const test = require('node:test')
const assert = require('node:assert/strict')
const { SIZES, aim, clash, dir, finish, open, press, result, screen, sized, spill, start } = require('./play.cjs')
const shot = dir('specials')
const career = { seed: 145, starter: 3, run: { orderVersion: 2, round: 3, score: 700, streak: 2 } }
const MODES = 'pipishot-modes-1'
const progress = (p) => p.evaluate((key) => JSON.parse(localStorage.getItem(key)), MODES)
const setProgress = (p, value) => p.evaluate(([key, value]) => localStorage.setItem(key, JSON.stringify(value)), [MODES, value])
let SPECIALS, held // held: a gauntlet stage that one aim, held down, clears

test.before(async () => {
  const { solve, play } = await import('./trial-bot.js')
  const trial = await import('../src/trial.js')
  SPECIALS = trial.SPECIALS
  for (let n = 1; n < 20 && !held; n++) {
    const code = trial.runCode(n)
    if (trial.trialOf(code).rule === 'flush') continue
    const s = solve(code, { tries: 6 })
    const g = s && play(code, { 60: (g) => g.tap(true) }, { prepare: (g) => ([g.angle, g.power] = [s.angle, s.power]) })
    if (g?.rating) held = { n, angle: s.angle, power: s.power }
  }
  assert.ok(held, 'some stage is cleared by one steady hold')
  await start()
})
test.after(finish)

async function shoot(p, { angle, power }) {
  await aim(p, angle, power)
  await p.keyboard.down('Space')
  await result(p)
  await p.keyboard.up('Space')
}
const MISS = { angle: 5, power: 10 }

test('every special opens from the hub, shows its rule and its sign, and plays', async () => {
  const p = await open('', { save: career, down: true })
  await p.keyboard.press('Escape')
  await press(p, 'modes')
  assert.equal(await screen(p), 'modes')
  assert.equal(await p.locator('.hub-list [data-action^="play:t-"]').count(), SPECIALS.length)
  await shot(p, 'hub')
  for (const name of SPECIALS) {
    await press(p, 'play:t-' + name)
    assert.match(p.url(), new RegExp('play=t-' + name + '$'))
    await aim(p, 52, 46)
    await p.keyboard.down('Space')
    await p.waitForTimeout(1500)
    await shot(p, name)
    await p.keyboard.up('Space')
    assert.deepEqual(await clash(p), [], name)
    await p.keyboard.press('Escape')
    if ((await screen(p)) !== 'modes') await press(p, 'modes')
  }
  const after = await p.evaluate(() => JSON.parse(localStorage.getItem('pipi-duck-1')))
  assert.deepEqual([after.run.score, after.run.round], [700, 3], 'the campaign is where it was')
  await p.context().close()
})

test('the gauntlet: hearts go one at a time, a cleared stage leads on, and it survives a reload', async () => {
  const p = await open('', { save: career, down: true })
  await p.keyboard.press('Escape')
  await press(p, 'modes')
  await press(p, 'run')
  assert.match(p.url(), /play=t-run-1$/)
  await shoot(p, MISS)
  assert.equal(await p.locator('.trial-card .hearts .left').count(), 2)
  assert.deepEqual((await progress(p)).run, { stage: 1, hearts: 2, open: false })
  await shot(p, 'run-lost')
  // Leaving a stage that has begun costs a heart too, and so does closing the page on it.
  await press(p, 'retry')
  await aim(p, MISS.angle, MISS.power)
  await p.keyboard.press('Space', { delay: 200 })
  await p.waitForFunction((key) => JSON.parse(localStorage.getItem(key)).run?.open, MODES)
  await p.reload()
  await p.keyboard.press('Escape')
  await press(p, 'modes')
  await press(p, 'run')
  assert.equal((await progress(p)).run.hearts, 1)
  await shoot(p, MISS)
  assert.match(await p.locator('.trial-card').innerText(), /stage 1|1 of 20|1\b/i)
  assert.equal((await progress(p)).run, null)
  await shot(p, 'run-over')
  await setProgress(p, { best: {}, run: { stage: held.n, hearts: 3, open: false }, furthest: 0 })
  await p.reload()
  await p.keyboard.press('Escape')
  await press(p, 'modes')
  await press(p, 'run')
  assert.match(p.url(), new RegExp('t-run-' + held.n + '$'))
  await shoot(p, held)
  assert.deepEqual((await progress(p)).run, { stage: held.n + 1, hearts: 3, open: false })
  await shot(p, 'run-next')
  await press(p, 'run')
  assert.match(p.url(), new RegExp('t-run-' + (held.n + 1) + '$'))
  await p.context().close()
})

test('hub and stage fit every size in every language', async () => {
  for (const [i, size] of SIZES.entries()) {
    const lang = ['es', 'zh', 'es', 'en'][i]
    const p = await open('', { opts: sized(size), save: { ...career, lang }, down: true, more: { reducedMotion: i % 2 ? 'reduce' : 'no-preference' } })
    await p.keyboard.press('Escape')
    await press(p, 'modes')
    const name = lang + '-' + size.join('x')
    await shot(p, 'hub-' + name)
    assert.deepEqual(await spill(p), [], 'hub ' + name)
    for (const code of ['shake', 'plane', 'bidet']) {
      await press(p, 'play:t-' + code)
      await p.waitForTimeout(700)
      await shot(p, code + '-' + name)
      assert.deepEqual(await clash(p), [], code + ' ' + name)
      await p.keyboard.press('Escape')
      assert.deepEqual(await spill(p), [], 'pause ' + code + ' ' + name)
      await press(p, 'modes')
    }
    await p.context().close()
  }
})
