import { test } from 'node:test'
import assert from 'node:assert/strict'
import { STARTER_STAGES, starterLevel, isNewcomer, finishStarter } from '../src/starter.js'
import { career } from '../src/ranking.js'
import { Game } from '../src/game.js'
import { predict } from '../src/physics.js'
import { bodyCollider } from '../src/rig.js'
import { play } from './bot.js'

const GOALS = [[30, 50, 70], [40, 58, 75], [40, 58, 75]]

test('three plain stages with the planned goals', () => {
  assert.equal(STARTER_STAGES, 3)
  GOALS.forEach((goals, step) => {
    const level = starterLevel(step)
    assert.deepEqual(level.goals, goals)
    for (const hazard of ['drunk', 'dog', 'pest', 'move', 'wall', 'rope', 'bumpers', 'quake', 'lid', 'fixture'])
      assert.ok(!level[hazard], `step ${step} has ${hazard}`)
    assert.ok(level.room < 43, 'built-in picture')
    assert.notEqual(starterLevel(step), level)
  })
  assert.equal(starterLevel(0).weather, 'calm')
  assert.ok(!starterLevel(0).wind)
  assert.ok(starterLevel(1).wind)
  assert.ok(!starterLevel(1).gust)
  const restroom = starterLevel(2)
  assert.ok(restroom.urinal)
  assert.equal(restroom.boss.level, 1)
})

// The share of plain aims that hit, fired as a fresh game would at time 0.
function share(g) {
  g.aspect = 1
  let hit = 0,
    all = 0
  for (let angle = 20; angle <= 70; angle += 2)
    for (let power = 40; power <= 100; power += 4) {
      all++
      const shot = predict(g.level, 0, angle, power, g.stamina, bodyCollider(g), g.activeSwayScale, g.activeSpeedBuff, g.activeWindShield)
      if (shot.type === 'water') hit++
    }
  return hit / all
}

test('each step stays playable with the standard bowl and an easier goal', () => {
  for (let step = 0; step < STARTER_STAGES; step++) {
    if (step < 2) assert.equal(starterLevel(step).scale, 1)
    const got = share(new Game(step, false, null, { starter: step }))
    console.log(`# starter ${step + 1}: ${(got * 100).toFixed(1)}% of aims hit`)
    assert.ok(got >= 0.1, `step ${step} share ${got}`)
  }
  const first = new Game(0, false, null, { starter: 0 })
  assert.equal(first.starter, 0)
  assert.equal(predict(first.level, 0, 48, 68, first.stamina, bodyCollider(first)).type, 'water')
  assert.equal(new Game(0, false).starter, undefined)
})

test('the last step opens on the urinal, a few degrees under the drain hole', () => {
  const g = new Game(2, false, null, { starter: 2 })
  const shot = (angle) => predict(g.level, 0, angle, g.power, g.stamina, bodyCollider(g), g.activeSwayScale).type
  assert.deepEqual([g.angle, g.power], [54, 68])
  assert.equal(shot(54), 'rim')
  assert.equal(shot(58), 'water')
  const plain = new Game(0, false, null, { starter: 0 })
  assert.deepEqual([plain.angle, plain.power], [48, 68])
})

test('nothing but the boss talks over the coach line', () => {
  const g = new Game(2, false, null, { starter: 2 })
  for (let i = 0; i < 120 * 3; i++) g.step()
  assert.equal(g.speech.text, '')
})

test('the shared test player passes every step', () => {
  for (let step = 0; step < 3; step++) {
    const g = play(new Game(step, false, null, { starter: step, rand: () => 0.5 }))
    assert.ok(g.rating >= 1, `step ${step}: ${g.accuracy}%`)
  }
})

test('a newcomer is a device with no sign of play', () => {
  for (const stored of [null, {}, { seed: 7, lang: 'es', sound: false, run: { round: 0, score: 0, active: false } }])
    assert.ok(isNewcomer(stored), JSON.stringify(stored))
  for (const sign of [
    { best: [1] }, { records: [{ points: 1 }] }, { seen: ['r1'] }, { srGames: 1 }, { bestScore: 10 },
    { completed: { score: 5 } }, { run: { round: 1 } }, { run: { score: 3 } }, { run: { active: true } },
  ])
    assert.equal(isNewcomer(sign), false, JSON.stringify(sign))
})

test('the next Starter step is saved with the career', () => {
  assert.equal(career({}).starter, 0)
  assert.equal(career({ srGames: 1 }).starter, 3)
  assert.equal(career({ starter: 2 }).starter, 2)
  assert.equal(career({ starter: 9 }).starter, 0)
  assert.equal(career({ starter: 9, bestScore: 4 }).starter, 3)
  assert.equal(career(JSON.parse(JSON.stringify(career({ starter: 1 })))).starter, 1)
})

test('clearing Starter gives one drink and one aim support, once; skipping gives none', () => {
  const data = career({})
  finishStarter(data)
  assert.equal(data.starter, 3)
  assert.deepEqual([data.run.bottles, data.run.bottleTypes.length, data.run.supports], [4, 4, 4])
  finishStarter(data)
  assert.deepEqual([data.run.bottles, data.run.supports], [4, 4])
  const skipper = career({})
  finishStarter(skipper, { skipped: true })
  assert.deepEqual([skipper.starter, skipper.run.bottles, skipper.run.supports], [3, 3, 3])
})

test('practice teaches power and a release without changing the opening win', () => {
  const hold = (starter, power, resume = false) => {
    const g = new Game(starter, false, null, { starter, rand:()=>0.5 })
    if (power) g.power = power
    if (resume) g.angle = 58
    g.tap(true)
    for (let i=0; i<2400 && !g.ended; i++) {
      if (resume && !g.shotBlock && !g.firing) g.tap(true)
      g.step()
    }
    return g
  }
  assert.ok(hold(0).rating)
  const short = hold(1)
  assert.equal(short.rating, 0)
  assert.ok(short.misses.short > short.misses.far)
  assert.ok(hold(1, 68).rating)
  assert.equal(hold(2).rating, 0)
  assert.ok(hold(2, 68, true).rating)
})
