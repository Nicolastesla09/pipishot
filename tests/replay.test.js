import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { STEP, TANK } from '../src/physics.js'
import { SILENT } from '../src/silent.js'
import { Player, Replay, copyTape, BEFORE, AFTER, SLOW } from '../src/replay.js'
import { MOMENTS, momentOf, better } from '../src/moments.js'

const DAY = '2026-12-23'
const stage = (seed, round, opts = {}) => new Game(round, true, null, { seed, orderVersion: 2, day: DAY, ...opts })
const run = (g, steps, before) => {
  for (let i = 0; i < steps && !g.ended; i++) {
    before?.(i)
    g.step()
  }
  return g
}
// Everything the player could have seen or been paid for.
const story = (g) => structuredClone({
  steps: g.steps, time: g.time, hits: g.hits, spent: g.spent, bursts: g.bursts, bank: g.bankHits, self: g.selfHits,
  leaks: g.leaks, shifts: [g.level.windShift, g.level.xShift], misses: g.misses, quote: g.endQuote, mood: g.endMood,
  speech: g.speech, ask: g.ask, moment: g.moment, ended: g.ended, cleared: g.cleared, puddles: g.wetSpots.length,
  silent: g.silent, drops: g.drops.map((d) => [d.x, d.y]), fx: g.fx.length, bottles: g.bottles, supports: g.supports,
})
// A lively turn: bursts enough for both jumps, a drink, an aim support, a turned phone, a new language.
function play(g, steps = 3600) {
  return run(g, steps, (i) => {
    if (i === 0) [g.aspect, g.level.scale] = [1.7, 1.4]
    if (i % 90 === 30) g.tap(true)
    if (i % 90 === 75) g.tap(false)
    if (i === 200) [g.angle, g.power] = [58, 61]
    if (i === 260) g.drink()
    if (i === 300) g.useSupport()
    if (i === 420) [g.aspect, g.level.scale] = [1.1, 1.07]
    if (i === 480) g.halt()
    if (i === 500) g.setLang('es')
    if (i === 700) [g.angle, g.power] = [100, 20]
  })
}

test('a tape played back is the same turn, drop for drop and word for word', () => {
  for (const [seed, round] of [[2, 2], [7, 5], [145, 8], [31, 14], [5, 20]]) {
    const g = play(stage(seed, round))
    const again = new Player(copyTape(g.tape))
    while (again.game.steps < g.steps) again.step()
    assert.deepEqual(story(again.game), story(g), seed + '/' + round)
  }
})

test('watching three times changes nothing: not the tape, not the turn, not the next showing', () => {
  const g = play(stage(7, 5))
  const tape = JSON.stringify(g.tape),
    before = story(g)
  const seen = [1, 2, 3].map(() => {
    const r = new Replay(g.tape, g.moment)
    while (!r.wind(50));
    while (r.advance(1 / 60));
    return story(r.game)
  })
  assert.deepEqual(seen[1], seen[0])
  assert.deepEqual(seen[2], seen[0])
  assert.equal(JSON.stringify(g.tape), tape)
  assert.deepEqual(story(g), before)
})

test('a moment in the first second can still be watched', () => {
  const g = stage(3, 0)
  g.angle = 100
  g.power = 20
  g.tap(true)
  run(g, 100)
  assert.equal(g.moment.kind, 'friendly')
  assert.ok(g.moment.step * STEP < 1)
  const r = new Replay(g.tape, g.moment)
  assert.equal(r.from, 0)
  assert.equal(r.ready, true)
  while (r.advance(1 / 30) && r.offset < 0);
  assert.ok(r.game.selfHits > 0)
})

test('the shot runs about five seconds, slow at the moment, and plain under reduced motion', () => {
  const g = new Game(0, true, null, { silent: true })
  g.tap(true)
  run(g, 6000)
  assert.equal(g.moment.kind, 'house')
  const time = (motion, fps) => {
    const r = new Replay(g.tape, g.moment, motion)
    while (!r.wind(50));
    let slow = 0
    do if (r.speed === SLOW) slow += 1 / fps
    while (r.advance(1 / fps))
    return { shown: r.shown, slow, offset: r.offset }
  }
  for (const fps of [30, 60]) {
    const { shown, slow, offset } = time(true, fps)
    assert.ok(shown > 4.5 && shown < 5.6, 'shown ' + shown)
    assert.ok(slow > 2.5 && slow < 3.2, 'slow ' + slow)
    assert.ok(Math.abs(offset - AFTER) < 0.02)
  }
  const plain = time(false, 60)
  assert.equal(plain.slow, 0)
  assert.ok(Math.abs(plain.shown - (BEFORE + AFTER + 0.5)) < 0.1)
})

test('the noise, the door and the verdict in the replay are those of the night', () => {
  const g = new Game(0, true, null, { silent: true })
  g.tap(true)
  run(g, 6000)
  const at = new Player(g.tape)
  while (at.game.steps < g.moment.step - 1) at.step()
  assert.equal(at.game.silent.outcome, '')
  at.step()
  assert.equal(at.game.silent.outcome, 'alarm')
  assert.equal(at.game.silent.peak, 100)
  assert.equal(at.game.hits, g.hits)
})

test('the reference scenes: the boss cuts the stream, and three cushions end in his own face', () => {
  const boss = stage(2, 2)
  ;[boss.angle, boss.power] = [64, 59]
  run(boss, 40 / STEP, (i) => i === 120 && boss.tap(true))
  assert.equal(boss.moment.kind, 'review')
  const bank = stage(7, 5)
  bank.aspect = 1.96 // an upright phone
  bank.level.scale = 1.58
  ;[bank.angle, bank.power] = [50, 82]
  run(bank, 40 / STEP, (i) => i === 120 && bank.tap(true))
  assert.equal(bank.moment.kind, 'friendly')
  assert.ok(bank.moment.bounces >= 3, 'bounces ' + bank.moment.bounces)
})

test('one moment is kept: the higher rank, and of two alike the first', () => {
  const a = momentOf('friendly', 10),
    b = momentOf('friendly', 40),
    c = momentOf('house', 50)
  assert.equal(better(better(null, a), b), a)
  assert.equal(better(a, c), c)
  assert.equal(better(c, a), c)
  assert.ok(momentOf('professor', 1, null, 3).rank > momentOf('professor', 1, null, 1).rank)
  for (const { zoom } of Object.values(MOMENTS)) assert.ok(zoom >= 1 && zoom <= 1.5)
})

test('one drop short is said only when one unit was missing', () => {
  const end = (hits) => {
    const g = new Game(0, true, null, { silent: true })
    g.hits = hits
    g.spent = TANK
    run(g, 600)
    return g.moment.kind
  }
  const goal = (SILENT.goal * TANK) / 100
  assert.equal(goal, 116)
  assert.equal(end(goal - 1), 'oneDrop')
  assert.equal(end(goal - 2), 'short')
  // A life-size stage counts by volume, and never claims it.
  const real = Array.from({ length: 43 }, (_, i) => stage(145, i)).find((g) => g.level.reality && !g.level.boss)
  assert.ok(real)
  real.hits = (real.level.goals[0] * TANK) / 100 - 1
  real.spent = TANK
  run(real, 600)
  assert.notEqual(real.moment.kind, 'oneDrop')
})

test('the tape of a long turn stays small', () => {
  const g = play(stage(145, 0), 6000)
  assert.ok(g.steps > 1200)
  assert.ok(JSON.stringify(g.tape).length < 12000, String(JSON.stringify(g.tape).length))
})
