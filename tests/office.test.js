// The office cast of order version 4: the sleep leader, the two who help, the ideas man and the curly man.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { levelAt, GROUPS_ORDER, TOTAL_LEVELS, BOSS_STAGES, RESTROOM_STAGES } from '../src/levels.js'
import {
  visitSchedule, visitClock, bossSchedule, bossTremble, bossState, eavesdrop, roleOf, supportive,
  SLEEPER, KIND, ELDER, IDEAS, CURLY, CONFIDENT_SWAY, CONFIDENT_WIND, VISIT_BLOCK,
} from '../src/boss.js'
import { STEP, predict, telemetry, windAt } from '../src/physics.js'
import { VISIT } from '../src/character.js'
import { bodyCollider, pose } from '../src/rig.js'
import { Player, copyTape } from '../src/replay.js'
import { sceneNames } from '../src/scenes.js'
import { LANGS, t } from '../src/i18n.js'
import { tt } from '../src/trial-i18n.js'

const make = (who, opts = {}, index = BOSS_STAGES[0]) =>
  new Game(index, false, null, { seed: 1, orderVersion: 2, visit: who, ...opts })
const run = (g, until, each = () => {}) => {
  while (g.time < until - STEP / 2 && !g.ended) {
    g.step()
    each()
  }
}

test('roles, name tags and the debug visit', () => {
  assert.deepEqual([SLEEPER, KIND, ELDER, IDEAS, CURLY].map(roleOf), ['Sleeper', 'Kind', 'Elder', 'Ideas', 'Boss'])
  assert.deepEqual([SLEEPER, KIND, ELDER, IDEAS].map(supportive), [false, true, true, false])
  for (const lang of LANGS)
    for (const key of ['roleSleeper', 'roleKind', 'roleElder', 'roleIdeas']) assert.notEqual(t(lang, key), key)
  const sleeper = make(SLEEPER)
  assert.equal(sleeper.level.boss.kind, undefined)
  assert.equal(sleeper.level.boss.who, SLEEPER)
  assert.equal(make(KIND).level.boss.kind, 'visit')
  // Without their pictures the stage asks for none of them and still plays.
  assert.ok(Array.isArray(sceneNames(make(IDEAS).level)))
})

test('the same number of lines in every language, and the curly man says his slogan every time', () => {
  const keys = ['sleeperAsk', 'curlyAsk', 'curlyBye', ...['kind', 'elder', 'ideas'].flatMap((n) => [n + 'Ask', n + 'Bye', n + 'Reply']),
    'greetSleeper', 'greetKind', 'greetElder', 'greetIdeas']
  for (const lang of LANGS)
    for (const key of keys) assert.equal(VISIT[lang][key]?.length, VISIT.en[key].length, `${lang}.${key}`)
  for (const lang of LANGS)
    for (const line of VISIT[lang].curlyAsk) assert.match(line, /yeah yeah|that's right/i, `${lang}: ${line}`)
})

test('supportive visitors never block, never tremble and take no firing time', () => {
  for (const who of [KIND, ELDER])
    for (const index of [BOSS_STAGES[0], BOSS_STAGES[4]]) {
      const g = make(who, {}, index)
      const visits = visitSchedule(g.level.boss)
      const glance = levelAt(index, 1, 'en', 2)
      assert.equal(g.level.timeLimit, visitClock(g.level.boss, glance.timeLimit ?? 25))
      assert.ok(g.level.timeLimit >= visits.at(-1).gone + 1 - 1e-9)
      const watched = bossSchedule({ variant: glance.boss.variant % 3, level: glance.boss.level }).reduce((sum, [a, b]) => sum + b - a, 0)
      assert.ok(g.level.timeLimit <= Math.max((glance.timeLimit ?? 25) - watched, visits.at(-1).gone + 1) + 0.1)
      run(g, visits.at(-1).gone + 0.5, () => {
        assert.equal(g.shotBlock, '')
        assert.equal(bossState(g.level.boss, g.time).looking, false)
        assert.equal(bossTremble(g.level, g.time), 0)
        assert.equal(eavesdrop(g.level.boss, g.time), null)
      })
      assert.ok(g.ask, 'he had his say')
    }
  // Anyone else still blocks for four seconds.
  const g = make(IDEAS)
  run(g, visitSchedule(g.level.boss)[0].stop + 1)
  assert.equal(g.shotBlock, 'visitWait')
  assert.ok(VISIT.en.ideasAsk.includes(g.ask.text), g.ask.text)
})

// Fire for a moment and say where the first drop of the stream lands, against what was foreseen.
function shot(g) {
  const foreseen = predict(g.level, g.time, g.angle, g.power, g.stamina, bodyCollider(g),
    g.activeSwayScale, g.activeSpeedBuff, g.activeWindShield)
  g.tap(true)
  const drop = g.drops.at(-1)
  g.tap(false)
  let last
  while (g.drops.includes(drop)) {
    last = drop
    g.step()
  }
  return { foreseen, landed: { x: last.x, y: last.y } }
}

test('the kind manager steadies the aim and calms the wind, in the guide and in the stream alike', () => {
  const g = make(KIND)
  const [v] = visitSchedule(g.level.boss)
  Object.assign(g.level, { weather: 'wind', wind: 3 })
  run(g, v.stop - STEP)
  assert.equal(g.confident, false)
  const sway = g.activeSwayScale,
    shield = g.activeWindShield
  run(g, v.stop + STEP * 2)
  assert.equal(g.confident, true)
  assert.equal(g.emote, 'smug')
  assert.ok(Math.abs(g.activeSwayScale - sway * CONFIDENT_SWAY) < 1e-12)
  assert.ok(Math.abs(g.activeWindShield - shield * CONFIDENT_WIND) < 1e-12)
  assert.notEqual(pose(g, g.time).mood, 'nervous')
  assert.ok(Math.abs(telemetry(g).wind - windAt(g.level, g.time, g.activeWindShield)) < 1e-12)
  const { foreseen, landed } = shot(g)
  const end = foreseen.path.at(-1)
  assert.ok(Math.hypot(landed.x - end.x, landed.y - end.y) < 0.4, `${JSON.stringify(landed)} ${JSON.stringify(end)}`)
  // It stays for the rest of the stage, and is gone after the mop.
  run(g, v.gone + 1)
  assert.equal(g.confident, true)
  g.mop = { complete: true }
  g.endMop()
  assert.equal(g.confident, false)
})

test('the senior colleague gives a free aim support that serves one full burst', () => {
  const g = make(ELDER)
  const [v] = visitSchedule(g.level.boss)
  const supports = g.supports
  // He is in mid burst as the words are said.
  run(g, v.stop - 0.2)
  g.tap(true)
  run(g, v.stop + 0.1)
  assert.deepEqual([g.supportActive, g.supportFired, g.supports], [true, false, supports])
  g.tap(false)
  assert.equal(g.supportActive, true)
  run(g, g.time + 1)
  g.tap(true)
  run(g, g.time + 0.5)
  g.tap(false)
  assert.deepEqual([g.supportActive, g.supports], [false, supports])
  // With one of his own already up, nothing is added.
  const own = make(ELDER)
  own.useSupport()
  run(own, v.stop + 0.1)
  assert.deepEqual([own.supportActive, own.supports], [true, supports - 1])
})

test('a turn with either of them plays back the same', () => {
  for (const who of [KIND, ELDER]) {
    const g = new Game(BOSS_STAGES[0], true, null, { seed: 7, orderVersion: GROUPS_ORDER, visit: who })
    for (let i = 0; i < 3000 && !g.ended; i++) {
      if (i % 200 === 30) g.tap(true)
      if (i % 200 === 130) g.tap(false)
      g.step()
    }
    const again = new Player(copyTape(g.tape))
    while (again.game.steps < g.steps) again.step()
    const story = (x) => structuredClone({ hits: x.hits, spent: x.spent, quote: x.endQuote, speech: x.speech, ask: x.ask,
      confident: x.confident, support: x.supportActive, drops: x.drops.map((d) => [d.x, d.y]) })
    assert.deepEqual(story(again.game), story(g))
  }
})

test('the sleep leader asks about the deadline and unnerves nobody', () => {
  const g = make(SLEEPER)
  const [start] = bossSchedule(g.level.boss)[0]
  const calm = (level) => Math.max(...Array.from({ length: 100 }, (_, i) => Math.abs(bossTremble(level, i * STEP))))
  assert.ok(calm(g.level) <= 0.2 + 1e-9 && calm(make(false).level) > 0.3)
  run(g, start + 0.5)
  assert.equal(g.shotBlock, 'bossWait')
  assert.ok(VISIT.en.sleeperAsk.includes(g.ask.text), g.ask.text)
  // A stage's own question still wins.
  const special = make(SLEEPER)
  special.level.boss = { ...special.level.boss, ask: 'bossFinal' }
  run(special, start + 0.5)
  assert.equal(special.ask.text, tt('en', 'bossFinal'))
})

test('the curly man has his own question and goodbye', () => {
  const g = make(CURLY)
  const [v] = visitSchedule(g.level.boss)
  run(g, v.stop + 1)
  assert.ok(VISIT.en.curlyAsk.includes(g.ask.text), g.ask.text)
  run(g, v.free + 0.1)
  assert.ok(VISIT.en.curlyBye.includes(g.ask.text), g.ask.text)
  assert.equal(v.free - v.stop, VISIT_BLOCK)
})

test('dealing: each of the cast has a place in every campaign, and endless meets them again', () => {
  const MENS = [...BOSS_STAGES, ...RESTROOM_STAGES].sort((a, b) => a - b)
  const met = new Set()
  for (let n = 0; n < 150; n++) {
    const seed = Math.imul(n + 1, 2654435761) >>> 1
    const men = MENS.map((i) => levelAt(i, seed, 'en', GROUPS_ORDER).boss)
    const at = (who) => men.flatMap((s, k) => (s.who === who ? [k] : []))
    for (const who of [SLEEPER, KIND, ELDER, IDEAS]) assert.equal(at(who).length, 1, `seed ${seed}: ${who}`)
    assert.ok(!men[at(SLEEPER)[0]].kind && at(SLEEPER)[0] >= 1, 'seed ' + seed)
    for (const who of [KIND, ELDER, IDEAS]) assert.equal(men[at(who)[0]].kind, 'visit', `seed ${seed}: ${who}`)
    assert.ok(men.some((s) => !s.kind && s.who === CURLY), 'curly at the urinal, seed ' + seed)
    for (let i = TOTAL_LEVELS; i < TOTAL_LEVELS + 90; i++) {
      const boss = levelAt(i, seed, 'en', GROUPS_ORDER).boss
      if (boss) met.add((boss.kind ? 'visit ' : 'glance ') + boss.who)
    }
  }
  for (const who of ['visit 12', 'visit 13', 'visit 14', 'glance 11']) assert.ok(met.has(who), who)
  for (const who of ['glance 12', 'glance 13', 'glance 14', 'visit 11']) assert.ok(!met.has(who), who)
})
