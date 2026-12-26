import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { fly, predict, STEP, TANK } from '../src/physics.js'
import { bodyCollider } from '../src/rig.js'
import { SILENT, BOWL, NOISE, zoneOf, outcomeOf, addNoise, calmDown } from '../src/silent.js'
import { career } from '../src/ranking.js'

const night = (motion = false, opts = {}) => new Game(0, motion, null, { silent: true, ...opts })
function aim(g, angle, power) {
  g.angle = g.tilt = angle
  g.power = power
  return g
}
// Where a parcel dropped straight down at `rel` bowl units from the middle ends up.
function land(g, rel, y = 1.2) {
  const d = { x: g.level.x + rel * g.level.scale, y, vx: 0, vy: -1, age: 0 }
  for (let i = 0; i < 600; i++) {
    const hit = fly(d, g.level, 0, null)
    if (hit) return { d, hit, zone: zoneOf(hit, d.y) }
  }
}
// One parcel through the real Game, from just above the bowl.
function drip(g, rel, y = 1.0) {
  g.drops.push({ x: g.level.x + rel * g.level.scale, y, vx: 0, vy: -1, age: 0, id: g.parcels++, launchAngle: 45 })
  for (let i = 0; i < 600 && g.drops.length; i++) g.step()
}
function finish(g, seconds = SILENT.timeLimit + 8) {
  for (let i = 0; i < seconds / STEP && !g.ended; i++) g.step()
  return verdict(g)
}
const verdict = (g) => ({ outcome: g.silent.outcome, hits: g.hits, peak: g.silent.peak, noise: g.silent.noise,
  points: g.silent.points, spent: g.spent, ticks: g.ticks, shift: g.level.xShift, wind: g.level.windShift })

test('the room is fixed: nothing of the career, the screen or the campaign stage gets in', () => {
  const plain = night()
  const rich = new Game(37, false, 'gold', { silent: true, seed: 999, points: 9e6, streak: 12, bottles: 0, supports: 0 })
  assert.deepEqual(rich.level, plain.level)
  for (const key of ['toilet', 'seed', 'rankPoints', 'supports', 'bottles', 'angle', 'power']) assert.equal(rich[key], plain[key], key)
  // Empty pockets: no refill can undo the tank or the noise, and no inventory is there to spend.
  assert.equal(plain.bottles, 0)
  assert.equal(plain.supports, 0)
  plain.spent = 100
  assert.equal(plain.drink(), false)
  assert.equal(plain.useSupport(), false)
  assert.equal(plain.spent, 100)
  assert.equal(plain.level.goals[0], 58)
  assert.ok(plain.level.timeLimit > 0)
})

test('zones: porcelain, water, outer lip, outside and floor', () => {
  const g = night()
  assert.equal(land(g, 0.25).zone, 'porcelain')
  assert.equal(land(g, -0.32).zone, 'porcelain')
  assert.equal(land(g, -0.08).zone, 'water')
  assert.equal(land(g, -0.5).zone, 'lip')
  assert.equal(land(g, 0.7, 2).zone, 'outside')
  assert.equal(land(g, -1.2).zone, 'floor')
  // What the stage draws is what was struck.
  const wall = land(g, 0.25)
  const [[x0, y0], [x1, y1]] = BOWL.porcelain[1]
  const along = ((wall.d.x - g.level.x) / g.level.scale - x0) / (x1 - x0)
  assert.ok(Math.abs(wall.d.y - (y0 + (y1 - y0) * along)) < 1e-6)
  assert.ok(Math.abs(land(g, -0.08).d.y - BOWL.water.y) < 1e-6)
})

test('a parcel is counted once: porcelain doubles the points, never the volume', () => {
  for (const [rel, hits, points, noise] of [[0.25, 1, 2, NOISE.porcelain], [-0.08, 1, 1, NOISE.water], [-0.5, 0, 0, NOISE.lip], [-1.2, 0, 0, NOISE.floor]]) {
    const g = night()
    drip(g, rel)
    for (let i = 0; i < 20; i++) g.step()
    assert.equal(g.hits, hits, String(rel))
    assert.equal(g.silent.points, points, String(rel))
    assert.ok(Math.abs(g.silent.peak - noise) < 1e-9, String(rel))
    // The puddle and the sparks that follow score nothing and make no sound.
    for (let i = 0; i < 600; i++) g.step()
    assert.equal(g.hits, hits)
    assert.equal(g.silent.points, points)
    assert.equal(g.silent.noise, 0)
    assert.equal(g.spray.length, 0)
  }
})

test('every parcel of a real stream resolves exactly once', () => {
  const g = aim(night(), 45, 29)
  const seen = new Set()
  const splash = g.splash.bind(g)
  g.splash = (d, hit) => {
    assert.ok(!seen.has(d.id), 'parcel landed twice')
    seen.add(d.id)
    splash(d, hit)
  }
  g.tap(true)
  finish(g)
  assert.ok(seen.size <= g.parcels)
  assert.ok(g.hits <= seen.size)
  assert.equal(g.silent.points, g.hits * 2)
})

test('held as it is the default aim goes into the water and wakes the house', () => {
  const g = night(true)
  assert.equal(predict(g.level, 0, ...SILENT.aim, g.stamina, bodyCollider(g)).bowl, 'water')
  g.tap(true)
  const lit = []
  for (let i = 0; i < 2400 && !g.ended; i++) {
    g.step()
    if (g.silent.lit && !lit.length) lit.push(g.time, g.silent.outcome)
  }
  assert.equal(g.silent.outcome, 'alarm')
  assert.equal(g.silent.peak, 100)
  assert.equal(lit[1], '', 'the light comes on before the door')
  assert.ok(g.hits > 0 && g.accuracy < 58)
  assert.ok(!g.cleared && g.ended)
})

test('a small adjustment onto the porcelain wins quietly in one shot', () => {
  const [angle, power] = SILENT.aim
  const g = aim(night(), angle, power + 6)
  assert.equal(predict(g.level, 0, g.angle, g.power, g.stamina, bodyCollider(g)).bowl, 'porcelain')
  g.tap(true)
  const end = finish(g)
  assert.equal(end.outcome, 'win')
  assert.ok(g.accuracy >= 58)
  assert.ok(end.peak < 50, 'peak ' + end.peak)
  assert.equal(end.points, end.hits * 2)
  assert.equal(g.bursts, 1)
})

test('the light comes on at 80 and the door opens at 100', () => {
  assert.equal(SILENT.light, 80)
  assert.equal(SILENT.alarm, 100)
  assert.equal(addNoise(99, 'floor', 1), 100)
  assert.equal(calmDown(0.01, STEP), 0)
  const at = (noise) => {
    const g = night()
    g.silent.noise = noise
    g.silentSplash({ x: g.level.x, y: 0.56, vx: 0, vy: -1 }, { type: 'water', bowl: 'water', t: 0 })
    return g.silent
  }
  const w = NOISE.water
  assert.equal(at(80 - w - 0.2).lit, false)
  assert.equal(at(80 - w + 0.2).lit, true)
  assert.equal(at(80 - w + 0.2).outcome, '')
  assert.equal(at(100 - w - 0.2).outcome, '')
  assert.equal(at(100 - w + 0.2).outcome, 'alarm')
})

test('the alarm beats the goal, even from the very same drop', () => {
  assert.equal(outcomeOf({ noise: 100, met: true, airborne: false }), 'alarm')
  const g = night()
  g.hits = 0.58 * TANK - 1
  g.silent.noise = 99.5
  drip(g, -0.08, 0.6)
  assert.equal(g.accuracy, 58)
  assert.equal(g.silent.outcome, 'alarm')
  assert.equal(g.cleared, false)
  // Below the alarm the same drop wins.
  const quiet = night()
  quiet.hits = 0.58 * TANK - 1
  drip(quiet, -0.08, 0.6)
  assert.equal(quiet.silent.outcome, 'win')
})

test('water still in the air at the goal can still wake them', () => {
  const g = night()
  g.hits = 0.58 * TANK - 1
  g.silent.noise = 70
  g.drops.push({ x: g.level.x + 0.3, y: 0.82, vx: 0, vy: -1, age: 0, id: 1 })
  g.drops.push({ x: g.level.x - 1.5, y: 1.4, vx: 0, vy: -1, age: 0, id: 2, vol: 45 })
  for (let i = 0; i < 20; i++) g.step()
  assert.ok(g.silent.met)
  assert.equal(g.silent.outcome, '', 'not won while a drop is in the air')
  finish(g)
  assert.equal(g.silent.outcome, 'alarm')
})

test('an empty tank is judged only after the last drop lands', () => {
  const g = aim(night(), 45, 29)
  g.spent = TANK - 1
  g.tap(true)
  g.step()
  assert.equal(g.spent, TANK)
  assert.equal(g.drops.length, 1)
  assert.equal(g.silent.outcome, '')
  assert.equal(finish(g).outcome, 'empty')
  // Water already in the air when the tank runs dry still counts, and can still win it.
  const last = night()
  last.spent = TANK
  last.hits = 0.58 * TANK - 1
  last.drops.push({ x: last.level.x + 0.3, y: 1, vx: 0, vy: -1, age: 0, id: 1 })
  last.step()
  assert.equal(last.silent.outcome, '')
  assert.equal(finish(last).outcome, 'win')
})

test('standing still never wins and does not go on for ever', () => {
  const g = night()
  const end = finish(g, 60)
  assert.equal(end.outcome, 'time')
  assert.equal(end.hits, 0)
  assert.ok(g.ended)
  assert.ok(Math.abs(g.time - SILENT.timeLimit) < 2, String(g.time))
  g.tap(true)
  assert.equal(g.firing, false)
})

// One script of inputs by tick: bursts enough for both anti-probe jumps, a drink and an aim support
// (both refused), adjustments mid-stream and a dribble on his own feet.
const SCRIPT = {
  5: ['aim', 45, 29], 10: ['tap', true], 40: ['tap', false], 100: ['tap', true], 130: ['tap', false],
  200: ['tap', true], 215: ['aim', 48, 30], 260: ['tap', false], 280: ['drink'], 300: ['support'],
  320: ['tap', true], 380: ['aim', 100, 12], 400: ['tap', false], 450: ['aim', 45, 30], 460: ['tap', true],
  500: ['tap', false], 560: ['tap', true], 600: ['aim', 45, 24], 700: ['tap', false], 760: ['aim', 45, 29], 770: ['tap', true],
}
function replay(g, framesPerSecond) {
  let tick = 0,
    accumulator = 0
  while (!g.ended && tick < 6000) {
    accumulator += 1 / framesPerSecond
    while (accumulator >= STEP && !g.ended) {
      const input = SCRIPT[tick]
      if (input?.[0] === 'aim') {
        g.angle = input[1]
        g.power = input[2]
      } else if (input?.[0] === 'tap') g.tap(input[1])
      else if (input?.[0] === 'drink') g.drink()
      else if (input?.[0] === 'support') g.useSupport()
      g.step()
      tick++
      accumulator -= STEP
    }
  }
  return { ...verdict(g), bursts: g.bursts, shifts: g.shifts, self: g.selfHits }
}

test('the same inputs by tick give the same night at any frame rate, motion, screen or luck', () => {
  const first = replay(night(), 60)
  assert.ok(first.bursts >= 6, 'bursts ' + first.bursts)
  assert.equal(first.shifts, 2)
  assert.ok(first.self > 0)
  for (const fps of [24, 30, 90, 144, 240]) assert.deepEqual(replay(night(), fps), first, fps + ' fps')
  assert.deepEqual(replay(night(true), 60), first, 'motion on')
  const random = Math.random
  Math.random = () => 0.97
  try {
    for (const aspect of [0.4, 2.7]) {
      const g = night(true)
      g.aspect = aspect
      assert.deepEqual(replay(g, 60), first, 'aspect ' + aspect)
    }
  } finally {
    Math.random = random
  }
})

test('a night in 3 AM leaves the career exactly as it was', () => {
  const data = career({ seed: 145, starter: 3, run: { orderVersion: 4, round: 6, score: 900, streak: 3, active: true,
    bottles: 2, supports: 1 }, attempt: { acc: 20 }, sr: 1300, bestScore: 4000 })
  const before = structuredClone(data)
  for (const power of [23, 29]) {
    const g = aim(night(true, { seed: data.seed, streak: data.run.streak, bottles: data.run.bottles,
      bottleTypes: data.run.bottleTypes, supports: data.run.supports, points: 9999 }), 45, power)
    g.tap(true)
    for (let i = 0; i < 120; i++) g.step()
    g.drink()
    g.useSupport()
    finish(g)
  }
  assert.deepEqual(data, before)
})

test('the campaign does not take any of the 3 AM rules', () => {
  const g = new Game(0, false, null, { seed: 145 })
  assert.equal(g.silent, undefined)
  assert.equal(g.level.silent, undefined)
  g.tap(true)
  assert.equal(g.burstLock, 9)
})

test('a shot that leaves the room leaves nothing behind', () => {
  const g = aim(night(), 48, 100)
  g.firing = true
  let out = 0
  for (let i = 0; i < 4 / STEP; i++) {
    g.step()
    out += g.drops.some((d) => d.x > g.level.x + 2)
    for (const w of [...g.beads, ...g.wetSpots]) assert.ok(Number.isFinite(w.x + w.volume), 'step ' + i)
  }
  assert.ok(out > 0, 'it does fly past the bowl')
})
