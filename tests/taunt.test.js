import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { absurdAim, TAUNT_COOLDOWN } from '../src/taunt.js'
import { CHATTER, pickChatter } from '../src/character.js'
import { LANGS } from '../src/i18n.js'

const run = (g, seconds) => { for (let i = 0; i < seconds * 120; i++) g.step() }
const aimed = (index, angle, power = 68) => {
  const g = new Game(index, false, null, { lang: 'en' })
  g.aspect = 1
  g.angle = angle
  g.power = power
  return g
}
// A shot that goes in on the first stage.
function goodShot() {
  for (let angle = 30; angle <= 70; angle += 2)
    for (let power = 40; power <= 95; power += 1) {
      const g = aimed(0, angle, power)
      g.tap(true)
      run(g, 2)
      if (g.hits > 0) return { angle, power }
    }
  throw new Error('no good shot')
}

test('taunt: backward aim is absurd, a shot that reaches the bowl is not', () => {
  assert.equal(absurdAim(aimed(0, -160)), 'backward')
  assert.equal(absurdAim(aimed(0, 150)), 'backward')
  const { angle, power } = goodShot()
  assert.equal(absurdAim(aimed(0, angle, power)), null)
  assert.equal(absurdAim(aimed(5, angle, power)), null)
})

test('taunt: straight at the floor counts, but not on the first two stages', () => {
  assert.equal(absurdAim(aimed(3, -85, 30)), 'far')
  assert.equal(absurdAim(aimed(0, -85, 30)), null)
  assert.equal(absurdAim(aimed(1, -85, 30)), null)
})

test('taunt: firing backward speaks once per stage; good aim never does', () => {
  const g = aimed(0, -160)
  g.tap(true)
  run(g, 0.6)
  assert.ok(CHATTER.en.tauntAim.includes(g.speech.text), g.speech.text)
  const started = g.speech.started
  run(g, 12)
  assert.ok(g.speech.started === started || !CHATTER.en.tauntAim.includes(g.speech.text))

  const { angle, power } = goodShot()
  const ok = aimed(0, angle, power)
  ok.tap(true)
  run(ok, 1.5)
  assert.ok(!CHATTER.en.tauntAim.includes(ok.speech.text))
})

test('taunt: drops that hit him are detected, stain him and are mocked once', () => {
  const g = aimed(0, 90, 40) // straight up: it all comes back down
  g.tap(true)
  run(g, 3)
  assert.ok(g.selfHits > 0, 'no self hit')
  assert.ok(g.selfStains.length > 0 && g.selfStains.length <= 12)
  assert.ok(g.said.tauntSelf)
})

test('taunt: a shared cooldown, and boss or hurry lines are never replaced', () => {
  const g = aimed(5, 48)
  g.time = 10
  g.taunt('tauntSelf')
  assert.ok(g.said.tauntSelf)
  g.time = 10 + TAUNT_COOLDOWN - 0.1
  g.taunt('tauntAim')
  assert.ok(!g.said.tauntAim)
  g.time = 10 + TAUNT_COOLDOWN + 0.1
  g.taunt('tauntAim')
  assert.ok(g.said.tauntAim)

  for (const [category, priority] of [['boss', 3], ['hurry', 4]]) {
    const b = aimed(5, 48)
    b.time = 1
    b.say(category, { priority, duration: 3 })
    const text = b.speech.text
    b.time = 2.5
    b.taunt('tauntSelf')
    assert.equal(b.speech.text, text)
    assert.ok(!b.said.tauntSelf)
  }
})

test('taunt: plenty of lines of each kind in every language', () => {
  for (const lang of LANGS)
    for (const kind of ['tauntAim', 'tauntSelf']) {
      assert.ok(new Set(CHATTER[lang][kind]).size >= 20, `${lang}.${kind}`)
      assert.ok(pickChatter(kind, lang))
    }
})
