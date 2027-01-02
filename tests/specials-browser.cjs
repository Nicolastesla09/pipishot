// Special campaign stages and legacy links in a real browser.
// Run with npm run build && node --test tests/specials-browser.cjs
const test = require('node:test')
const assert = require('node:assert/strict')
const { SIZES, aim, clash, dir, finish, open, press, result, screen, sized, spill, start } = require('./play.cjs')
const shot = dir('specials')
const DAY = '2026-01-01'
const career = { seed: 145, starter: 3, sound: false, run: { orderVersion: 8, day: DAY, score: 700, streak: 2, bottles: 2, supports: 2 } }
const MODES_KEY = 'pipishot-modes-1'
const CAREER_KEY = 'pipi-duck-1'
const legacyProgress = { best: { 't-bell': 880 }, run: { stage: 5, hearts: 2, open: true }, furthest: 4 }
const read = (p, key) => p.evaluate((key) => JSON.parse(localStorage.getItem(key)), key)
const write = (p, key, value) => p.evaluate(([key, value]) => localStorage.setItem(key, JSON.stringify(value)), [key, value])
let levelAt, t, tt, SPECIALS

test.before(async () => {
  ;({ levelAt } = await import('../src/levels.js'))
  ;({ t } = await import('../src/i18n.js'))
  ;({ tt } = await import('../src/trial-i18n.js'))
  ;({ SPECIALS } = await import('../src/trial.js'))
  await start()
})
test.after(finish)

const saveAt = (stage, lang = 'en', orderVersion = 8) => ({
  ...career, lang, run: { ...career.run, orderVersion, round: stage - 1 },
})
const campaignPage = (stage, opts = {}) =>
  open('', { save: saveAt(stage), down: true, more: { reducedMotion: 'reduce' }, ...opts })
const panel = (p, action) => p.locator('#panel [data-action="' + action + '"]')
const openHub = async (p) => {
  await p.keyboard.press('Escape')
  await press(p, 'modes')
  assert.equal(await screen(p), 'modes')
}
const shoot = async (p, angle, power) => {
  await aim(p, angle, power)
  await p.keyboard.down('Space')
  await result(p)
  await p.keyboard.up('Space')
}
const ruleText = (level, lang) => tt(lang, 'rule_' + level.specialRule, { goal: level.goals[0], s: level.timeLimit })

test('Modes shows the remaining modes in both columns and leaves stored gauntlet progress alone', async () => {
  for (const [i, size] of SIZES.entries()) {
    const lang = ['es', 'zh', 'en', 'es'][i]
    const p = await campaignPage(1, { opts: sized(size), save: saveAt(1, lang) })
    await write(p, MODES_KEY, legacyProgress)
    await p.reload()
    await openHub(p)
    assert.equal(await p.locator('#panel [data-action="run"], #hub-run, .hub-run, .hearts').count(), 0)
    assert.equal(await p.locator('#panel .hub-list [data-action^="play:t-"]').count(), 0)
    assert.equal(await p.getByRole('heading', { name: tt(lang, 'specials'), exact: true }).count(), 0)
    for (const action of ['play:today', 'play:t-free-1', 'play:t-free-2', 'play:t-free-3', 'silent', 'duel', 'pass', 'room', 'maker', 'stream']) {
      assert.equal(await panel(p, action).count(), 1, action)
    }
    assert.equal(await p.locator('#panel .menu-col').count(), 2)
    assert.deepEqual(await spill(p), [], lang + ' ' + size.join('x'))
    assert.deepEqual(await read(p, MODES_KEY), legacyProgress)
    await shot(p, 'hub-' + lang + '-' + size.join('x'))
    await p.context().close()
  }
})

test('campaign specials appear in all eleven slots and in endless, with localized rule and regular campaign controls', async () => {
  const stages = Array.from({ length: 11 }, (_, i) => 10 + 4 * i)
  const p = await campaignPage(stages[0], { opts: sized([360, 640]) })
  const seen = []
  for (const n of [...stages, 61]) {
    const lang = n === 26 ? 'es' : 'en'
    await write(p, CAREER_KEY, saveAt(n, lang))
    await p.reload()
    const level = levelAt(n - 1, career.seed, lang, 8, DAY)
    assert.ok(level.specialRule, 'stage ' + n)
    seen.push(level.specialRule)
    const banner = p.locator('#realityBanner.rule:not([hidden])')
    await banner.waitFor()
    assert.equal(await banner.locator('b').textContent(), level.name)
    assert.equal(await banner.locator('span').textContent(), ruleText(level, lang))
    assert.equal(await p.locator('body').evaluate((el) => el.classList.contains('trial')), false)
    assert.equal(new URL(p.url()).searchParams.get('play'), null)
    assert.equal(await p.locator('#support span').textContent(), '2')
    assert.match(await p.locator('#runScore').textContent(), /700/)
    assert.equal(await p.locator('#clock').isVisible(), true)
    if (['drunk', 'shake', 'slip', 'bidet'].includes(level.specialRule)) {
      const sign = p.locator('#sign')
      await sign.waitFor()
      assert.ok((await sign.textContent()).trim(), level.name)
    }
    assert.deepEqual(await clash(p), [], level.name)
    if (n === 26 || n === 61) await shot(p, 'campaign-' + n)
    await p.keyboard.press('Escape')
    assert.equal(await screen(p), 'pause')
    const rule = p.locator('#panel .special-how')
    const title = t(lang, 'stage') + ' ' + n + ' · ' + level.name
    assert.equal(await rule.locator('strong').textContent(), title)
    assert.equal(await rule.textContent(), title + ' ' + ruleText(level, lang))
    assert.ok((await rule.boundingBox()).y < 200, 'pause rule is at the top')
    assert.deepEqual(await spill(p), [], level.name)
    assert.equal(await panel(p, 'newrun').count(), 1)
    assert.equal(await panel(p, 'leave-silent').count(), 0)
  }
  assert.deepEqual([...new Set(seen.slice(0, 11))].sort(), SPECIALS.filter((rule) => rule !== 'boss').sort())
  await p.context().close()
})

test('clearing a campaign special updates the run, persists after reload, and offers the next campaign stage', async () => {
  const p = await campaignPage(10)
  await shoot(p, 53, 42)
  assert.equal(await p.locator('.result.won').count(), 1)
  assert.equal(await p.locator('.trial-card').count(), 0)
  const after = await read(p, CAREER_KEY)
  assert.equal(after.run.round, 10)
  assert.equal(after.run.streak, 3)
  assert.ok(after.run.score > career.run.score)
  const hit = await p.locator('.result-tiles dd').last().innerText()
  await press(p, 'challenge')
  await press(p, 'dare-copy')
  await p.waitForFunction(() => window.copied)
  const copied = await p.evaluate(() => window.copied)
  const shared = new URL(copied.match(/https?:\/\/\S+$/)[0])
  const points = after.run.score - career.run.score
  assert.equal(shared.searchParams.get('pts'), String(points))
  assert.equal(shared.searchParams.get('hit') + '%', hit)
  assert.ok(copied.includes(points.toLocaleString('en') + ' pts'))
  await press(p, 'replay-close')
  assert.equal(await panel(p, 'next').count(), 1)
  assert.equal(await read(p, MODES_KEY), null)
  await press(p, 'next')
  // Stage 11 is timed, so play has already begun when the page is closed.
  await p.waitForFunction((key) => JSON.parse(localStorage.getItem(key))?.run?.active === true, CAREER_KEY)
  await p.reload()
  await p.keyboard.press('Escape')
  assert.equal(await p.locator('#panel .special-how').count(), 0, 'stage 11 is an original campaign stage')
  const reloaded = await read(p, CAREER_KEY)
  assert.equal(reloaded.run.retried, true, 'the regular reload penalty still applies')
  assert.deepEqual([reloaded.run.round, reloaded.run.score, reloaded.run.streak], [10, after.run.score, 0])
  await p.context().close()
})

test('a legacy t-run link plays on its own without costing a heart or moving the campaign', async () => {
  const p = await open('?play=t-run-1', { save: saveAt(4, 'en', 7), down: true })
  await write(p, MODES_KEY, legacyProgress)
  await p.reload()
  const runBefore = (await read(p, CAREER_KEY)).run
  await p.keyboard.press('Escape')
  assert.match(await p.locator('.menu-head').textContent(), /Gauntlet 1\/20/)
  await press(p, 'resume')
  await shoot(p, 5, 10)
  assert.equal(await p.locator('.trial-card.lost').count(), 1)
  assert.equal(await p.locator('.hearts').count(), 0)
  assert.equal(await panel(p, 'run').count(), 0)
  assert.equal(await panel(p, 'next').count(), 0)
  assert.deepEqual(await read(p, MODES_KEY), legacyProgress)
  await press(p, 'retry')
  assert.equal(new URL(p.url()).searchParams.get('play'), 't-run-1')
  assert.deepEqual((await read(p, CAREER_KEY)).run, runBefore)
  await p.context().close()
})

test('a legacy t-bidet link keeps its rule, standalone score, and way back to the campaign', async () => {
  const p = await open('?play=t-bidet', { save: saveAt(4, 'en', 7), down: true, opts: sized([360, 640]) })
  await p.locator('#sign').waitFor()
  const intro = p.locator('#realityBanner.rule')
  assert.equal(await intro.locator('b').textContent(), 'Toilet Revenge')
  await p.keyboard.press('Escape')
  assert.match(await p.locator('#panel .silent-how').textContent(), /Stop or hit the nozzle 5×/)
  await press(p, 'resume')
  await shoot(p, 5, 10)
  assert.equal(await p.locator('.trial-card.lost').count(), 1)
  assert.ok(Number.isInteger((await read(p, MODES_KEY)).best['t-bidet']))
  assert.deepEqual(await clash(p), [])
  await press(p, 'modes')
  assert.equal(await panel(p, 'play:t-bidet').count(), 0)
  await p.reload()
  await p.keyboard.press('Escape')
  await press(p, 'leave-silent')
  assert.equal(new URL(p.url()).searchParams.get('play'), null)
  const { round, score, orderVersion } = (await read(p, CAREER_KEY)).run
  assert.deepEqual([round, score, orderVersion], [3, 700, 7])
  await p.context().close()
})

test('an adaptive Endless card stays locked through a retry or reload and reproduces through a copied link', async () => {
  const { cardFor } = await import('../src/director.js')
  const { parseStageCode } = await import('../src/trial.js')
  const save = saveAt(61, 'en', 9)
  const trained = { ...save, run: { ...save.run, director: { weights: { timing: 1 } } } }
  const p = await campaignPage(61, { save: trained })
  const current = async () => (await read(p, CAREER_KEY)).run
  await p.waitForFunction((key) => {
    const run = JSON.parse(localStorage.getItem(key))?.run
    return run?.active && run?.director
  }, CAREER_KEY)
  const before = await current()
  const card = cardFor(structuredClone(before), save.seed)
  assert.equal(card, 2, 'timing weight selects the third available card for this seed')
  assert.equal(before.director.locked, card, 'the career has persisted its selected card')
  const level = levelAt(60, save.seed, 'en', 9, DAY, card)

  await p.keyboard.press('Escape')
  const title = 'Stage 61 · ' + level.name
  const pauseTitle = p.locator('#panel .special-how strong')
  assert.equal(await pauseTitle.textContent(), title)
  await press(p, 'retry')
  await p.keyboard.press('Escape')
  assert.equal(await pauseTitle.textContent(), title)
  const retried = await current()
  assert.equal(retried.retried, true)
  assert.equal(cardFor(structuredClone(retried), save.seed), card)

  await press(p, 'challenge')
  await press(p, 'dare-copy')
  await p.waitForFunction(() => window.copied)
  const copied = await p.evaluate(() => window.copied)
  const url = new URL(copied.match(/https?:\/\/\S+$/)[0])
  const code = url.searchParams.get('play')
  assert.ok(copied.includes(level.name))
  assert.equal(parseStageCode(code)?.card, card)
  const q = await open('?' + url.searchParams, { save, down: true })
  assert.equal(await screen(q), 'met')
  assert.equal(await q.locator('.met .trial-name').textContent(), title)
  assert.equal(await q.locator('.met .rules').textContent(), ruleText(level, 'en'))
  await press(q, 'dare-accept')
  const intro = q.locator('#realityBanner.rule:not([hidden])')
  await intro.waitFor()
  assert.equal(await intro.locator('b').textContent(), title)
  assert.equal(await intro.locator('span').textContent(), ruleText(level, 'en'))
  await q.keyboard.press('Escape')
  assert.equal(await screen(q), 'pause')
  assert.equal(await q.locator('.menu-head h2').textContent(), title)
  assert.equal(await q.locator('.silent-how').textContent(), ruleText(level, 'en'))
  assert.equal((await read(q, CAREER_KEY)).run.director, undefined, 'opening the shared link does not update a career')
  await q.context().close()

  // Reloading a first attempt keeps its card and charges the existing Endless retry penalty.
  await write(p, CAREER_KEY, { ...save, run: { ...before, active: true } })
  await p.reload()
  await p.keyboard.press('Escape')
  assert.equal(await pauseTitle.textContent(), title)
  const reloaded = await current()
  assert.equal(reloaded.retried, true)
  assert.equal(reloaded.streak, 0)
  assert.equal(reloaded.score, save.run.score)
  assert.equal(cardFor(structuredClone(reloaded), save.seed), card)
  await press(p, 'resume')
  await shoot(p, 49, 40)
  assert.equal(await p.locator('.result.won').count(), 1)
  const cleared = await current()
  assert.equal(cleared.round, 61)
  assert.ok(cleared.score > reloaded.score)
  assert.deepEqual(cleared.director.played, [card])
  assert.equal(cleared.director.locked, null)
  await p.context().close()
})
