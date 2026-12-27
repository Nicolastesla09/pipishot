// Titles and the languages in a real browser: npm run build && node --test tests/lang-browser.cjs
const fs = require('node:fs')
const test = require('node:test')
const assert = require('node:assert/strict')
const { SIZES, aim, clash, dir, finish, open, press, result, sized, spill, start, url } = require('./play.cjs')
const shot = dir('lang')
const career = { seed: 145, starter: 3, run: { orderVersion: 2, round: 3, score: 700, streak: 2 } }
let LANGS, HTML_LANG, tt, rt, t, pack

test.before(async () => {
  ;({ LANGS, HTML_LANG, t } = await import('../src/i18n.js'))
  ;({ tt } = await import('../src/trial-i18n.js'))
  ;({ rt } = await import('../src/replay-i18n.js'))
  pack = await import('../src/character.js')
  await start()
})
test.after(finish)
const tank = async (p) => parseInt(await p.locator('#tank span').innerText())
const choose = async (p, root, code) => {
  await p.locator(root + ' .lang-btn').click()
  await p.locator(root + ' [data-lang=' + code + ']').click()
}
// During play: the pill in the HUD, or on a phone the one in the pause menu.
const inPlay = async (p, code) => {
  if (await p.locator('#lang').isVisible()) return choose(p, '#lang', code)
  await p.locator('#pause').click()
  await choose(p, '.pause-lang', code)
  await p.keyboard.press('Escape')
  await p.locator('dialog').waitFor({ state: 'hidden' })
}

test('the language changes in the middle of a turn and between turns, and the turn goes on', async () => {
  const p = await open('?play=t-bell', { save: career, down: true })
  await aim(p, 92, 40)
  await p.keyboard.down('Space')
  await p.waitForTimeout(900)
  await p.keyboard.up('Space')
  const before = await tank(p)
  assert.ok(before < 100)
  for (const code of LANGS.slice(1)) {
    await inPlay(p, code)
    assert.equal(await p.evaluate(() => document.documentElement.lang), HTML_LANG[code])
    assert.equal(await p.locator('#angleLabel').innerText().then((s) => s.toLowerCase()), t(code, 'angle').toLowerCase())
    assert.equal(await tank(p), before, code + ': no water lost or gained')
    // The rule goes by itself after 6 s, which the first of these switches is well within.
    if (code === LANGS[1]) assert.match(await p.locator('#realityBanner:not([hidden])').innerText(), new RegExp(tt(code, 'name_bell'), 'i'))
  }
  await inPlay(p, 'pt')
  await shot(p, 'mid-turn')
  await p.keyboard.down('Space')
  await result(p)
  await p.keyboard.up('Space')
  await p.waitForFunction(() => !document.querySelector('dialog.settling'))
  const said = async () => (await p.locator('#panel').innerText()).replace(/\s+/g, ' ')
  assert.match(await said(), new RegExp(rt('pt', 'b_selfService')))
  // The card has no picker of its own: the next turn's language is chosen in the menu.
  assert.equal(await p.locator('#panel .lang-btn').count(), 0)
  for (const code of ['ja', 'es']) {
    await press(p, 'retry')
    await p.locator('dialog').waitFor({ state: 'hidden' })
    await inPlay(p, code)
    await aim(p, 92, 40)
    await p.keyboard.down('Space')
    await result(p)
    await p.keyboard.up('Space')
    await p.waitForFunction(() => !document.querySelector('dialog.settling'))
    const text = await said()
    assert.ok(text.toLowerCase().includes(tt(code, 'tryAgain').toLowerCase()), code)
    assert.ok(pack.SPEECH[code].lose.concat(pack.SPEECH[code].nearMiss).some((line) => text.includes(line)), code + ': his last words too')
    assert.deepEqual(await spill(p), [], code)
    await shot(p, 'result-' + code)
  }
  await p.context().close()
})

test('hub, stage, menu and rules fit every size in the new languages', async () => {
  await Promise.all(['ja', 'pt', 'id'].map(async (lang) => {
    for (const size of SIZES) {
      const name = lang + '-' + size.join('x')
      const p = await open('', { opts: sized(size), save: { ...career, lang }, down: true, more: { reducedMotion: 'reduce' } })
      await p.waitForTimeout(300)
      assert.deepEqual(await clash(p), [], 'campaign ' + name)
      const hud = await p.locator('#lang').isVisible()
      if (!hud) await p.locator('#pause').click()
      const root = hud ? '#lang' : '.pause-lang'
      await p.locator(root + ' .lang-btn').click()
      await p.waitForTimeout(200)
      const list = await p.evaluate((root) => {
        const r = document.querySelector(root + ' .lang-list').getBoundingClientRect()
        return r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth
      }, root)
      assert.ok(list, 'the list stays on screen: ' + name)
      if (lang === 'pt') await shot(p, 'list-' + name)
      await p.keyboard.press('Escape')
      if (hud) await p.keyboard.press('Escape')
      await shot(p, 'pause-' + name)
      assert.deepEqual(await spill(p), [], 'pause ' + name)
      await press(p, 'modes')
      await shot(p, 'hub-' + name)
      assert.deepEqual(await spill(p), [], 'hub ' + name)
      for (const code of ['t-free-1', 't-bidet']) {
        if (code === 't-free-1') await press(p, 'play:' + code)
        else await p.goto(url + '?play=' + code)
        await p.waitForTimeout(500)
        await shot(p, code + '-' + name)
        assert.deepEqual(await clash(p), [], code + ' ' + name)
        await p.keyboard.press('Escape')
        assert.deepEqual(await spill(p), [], 'pause ' + code + ' ' + name)
      }
      await p.context().close()
    }
  }))
})

// No recorder, so "Save clip" ends in the picture: the longest things written on it, looked at by eye.
test('the clip picture and the score card are written in the new languages', async () => {
  for (const lang of ['ja', 'pt', 'id']) {
    const p = await open('?play=t-bell', { save: { ...career, lang }, down: true })
    await p.evaluate(() => delete window.MediaRecorder)
    await aim(p, 92, 40)
    await p.keyboard.down('Space')
    await result(p)
    await p.keyboard.up('Space')
    await press(p, 'clip')
    const [file] = await Promise.all([p.waitForEvent('download'), press(p, 'clip-file')])
    await file.saveAs('output/playwright/lang/clip-' + lang + '.png')
    await p.route('**/src/**', (r) => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync('.' + new URL(r.request().url()).pathname, 'utf8') }))
    const card = await p.evaluate(async (lang) => {
      const { cardFile } = await import('/src/share.js')
      const file = await cardFile({ score: 1234567, rank: 42, index: 9 }, lang, 'https://pipishot.example/')
      return [...new Uint8Array(await file.arrayBuffer())]
    }, lang)
    fs.writeFileSync('output/playwright/lang/card-' + lang + '.png', Buffer.from(card))
    await p.context().close()
  }
})

test('a previous Vietnamese save keeps its run and opens in English', async () => {
  const p = await open('', { save: { ...career, lang: 'vi' }, down: true })
  assert.equal(await p.locator('html').getAttribute('lang'), 'en')
  assert.equal(await p.title(), t('en', 'pageTitle'))
  assert.deepEqual(await p.locator('#lang [data-lang]').evaluateAll((items) => items.map((el) => el.dataset.lang)), LANGS)
  await inPlay(p, 'ja')
  await p.reload()
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('pipi-duck-1')))
  assert.equal(saved.lang, 'ja')
  assert.equal(saved.run.round, career.run.round)
  assert.equal(saved.run.score, career.run.score)
  await p.context().close()
})
