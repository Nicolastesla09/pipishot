import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { BOSS_VOLUME_ML, bossSchedule, visitClock } from '../src/boss.js'
import { V_MAX, flowMlPerS } from '../src/bio.js'
import { dareOf, nightOf, settleDare } from '../src/challenge.js'
import { encode } from '../src/custom.js'
import { BEAM_X, BEAM_WIDTH, encounterOf, encounterSign } from '../src/encounters.js'
import { rainyScene } from '../src/moods.js'
import { LANGS } from '../src/i18n.js'
import { trialGoal } from '../src/modes.js'
import { acceleration, STEP, TANK, windAt } from '../src/physics.js'
import { signOf } from '../src/specials.js'
import { trialOf } from '../src/trial.js'
import { tt } from '../src/trial-i18n.js'

const trial = (trial, trialVersion) => new Game(0, false, null, { trial, trialVersion })
function advance(g, seconds) {
  for (let i = 0; i < Math.round(seconds / STEP) && !g.ended; i++) g.step()
}

test('heat drains 1% per game second across campaign, daily, custom, challenge and bar', () => {
  const games = [new Game(4, false, null, { orderVersion: 10, seed: 42 }),
    ...['s-10-4-16', 's-10-y-16', 't-free-3', 'day-2026-08-11', encode({ weather: 5 })].map(code => trial(code))]
  for (const g of games) {
    assert.equal(g.level.weather, 'heat')
    assert.equal(g.spent, 0)
    advance(g, 5)
    assert.equal(g.spent, TANK * 0.05)
    assert.equal(g.spent, g.evaporated)
    assert.equal(g.parcels, 0)
    assert.equal(g.began, undefined)
    assert.equal(g.hits, 0)
    g.tap(true)
    advance(g, 1)
    assert.equal(g.began, 5)
    assert.equal(g.evaporated, TANK * 0.06)
    assert.ok(g.spent > g.evaporated)
  }
  const normal = trial('s-10-g-16')
  advance(normal, 5)
  assert.equal(normal.spent, 0)
})

test('refills, last fraction and idle-time ghost replays obey tank limits', () => {
  const g = trial('s-10-4-16')
  advance(g, 5)
  assert.ok(g.drink())
  assert.equal(g.spent, 0)
  advance(g, 30)
  assert.ok(g.ended)
  assert.equal(g.evaporated, TANK * 0.32)
  assert.deepEqual(settleDare(dareOf(g)), nightOf(g))
  const last = trial('t-free-3')
  last.spent = TANK - 0.25
  advance(last, 1)
  assert.equal(last.spent, TANK)
  assert.equal(last.evaporated, 0.25)
  assert.equal(last.evaporating, false)
})

test('the rainy cargo port recovers on release and slips under sustained load at 48 degrees', () => {
  for (const release of [true, false]) {
    const g = trial('s-7-0-1k7mav')
    assert.equal(g.level.room, 31)
    assert.equal(g.level.weather, 'wind')
    Object.assign(g, { angle: 48, power: 68 })
    g.tap(true)
    advance(g, 1)
    assert.ok(g.level.skid > 0.2)
    assert.equal(signOf(g.level, g.time), null)
    if (release) g.tap(false)
    advance(g, 1.6)
    assert.equal(g.feats.slips, release ? 0 : 1)
    assert.equal(g.level.skid, 0)
  }
  for (const room of [1, 16, 29, 31, 85]) assert.ok(rainyScene({ room }))
  for (const weather of ['rain', 'storm']) assert.ok(rainyScene({ room: 0, weather }))
  assert.ok(rainyScene({ room: 9, mood: 'sad' }))
  assert.equal(rainyScene({ room: 0, mood: 'sad' }), false)
  assert.equal(rainyScene({ room: 9, mood: 'sad', weather: 'snow' }), false)
})

test('wet footing does not add trial instructions or interrupt a snow gust sign', () => {
  for (const g of [trial('s-7-0-1k7mav'), trial(encode({ weather: 3 }))]) {
    assert.ok(g.level.wetGround)
    const { goals, timeLimit } = g.level
    for (const lang of LANGS) {
      g.setLang(lang)
      assert.equal(trialGoal(g, lang), tt(lang, 'goal', { goal: goals[0], s: timeLimit }))
    }
  }
  const snowy = trial('s-10-g-16').level
  const wet = { ...snowy, wetGround: true, skid: 0.9 }
  for (const time of [2, 3.2]) {
    assert.ok(encounterSign(snowy, time))
    assert.deepEqual(signOf(wet, time), encounterSign(snowy, time))
  }
})

test('an adjacent boss gives 15 s and meters actual flow, walk-in conversations retain their time', () => {
  for (const g of [trial('t-boss'), trial('s-9-2-fveb79-20261227'), new Game(2, false, null, { seed: 1, orderVersion: 2 })]) {
    assert.equal(g.timeLeft, 15)
    assert.ok(bossSchedule(g.level.boss).every(([a, b]) => a < b && b < g.level.timeLimit))
    if (g.trial) for (const lang of LANGS) assert.match(trialGoal(g, lang), /15/, lang)
    g.tap(true)
    g.step()
    assert.ok(g.exitMps > 0 && g.exitMps <= V_MAX)
    assert.ok(Math.abs(g.spent * BOSS_VOLUME_ML / TANK - flowMlPerS(g.exitMps) * 2 * STEP) < 1e-8)
    g.tap(false)
    advance(g, 10)
    assert.ok(!g.timeUp)
    advance(g, 5)
    assert.ok(g.timeUp)
  }
  const visit = new Game(2, false, null, { orderVersion: 2, visit: true })
  assert.equal(visit.level.boss.kind, 'visit')
  assert.equal(visit.timeLeft, visitClock(visit.level.boss, 25))
})

test('older trial logs retain their original rules, including the 25 s boss', () => {
  const old = trial('t-boss', 4)
  assert.equal(old.timeLeft, 10)
  advance(old, 12)
  assert.ok(old.timeUp)
  assert.equal(dareOf(old).v, 4)
  assert.deepEqual(settleDare(dareOf(old)), nightOf(old))
  assert.equal(trialOf('t-boss', 3).level.timeLimit, 25)
  assert.equal(trial('t-boss', 3).timeLeft, 25)
  const heat = trial('s-10-4-16', 3)
  advance(heat, 34)
  assert.equal(heat.spent, 0)
  assert.equal(dareOf(heat).v, 3)
  assert.deepEqual(settleDare(dareOf(heat)), nightOf(heat))
  assert.equal(trial('s-10-g-16', 3).level.encounter, undefined)
  assert.ok(!trial('s-7-0-1k7mav', 3).level.wetGround)
})

test('snow gusts and the localized beam affect acceleration only during the announced window', () => {
  for (const room of [13, 19, 34, 36]) assert.equal(encounterOf({ room }), 'alien')
  for (const room of [6, 14, 24, 39, 56, 84]) assert.equal(encounterOf({ room }), 'snowman')
  assert.equal(encounterOf({ room: 9 }), undefined)
  assert.equal(encounterOf({ room: 13, cabin: true }), undefined)
  assert.equal(encounterSign(trial('t-zero').level, 3), null)
  const drop = { x: BEAM_X, vx: 2, vy: 0 }
  for (const [code, kind] of [['s-10-g-16', 'snowman'], ['s-10-1m-16', 'alien']]) {
    const l = trial(code).level
    assert.equal(l.encounter, kind)
    const baseline = { ...l, encounter: undefined }
    assert.equal(signOf(l, 2).state, 'warn')
    assert.equal(signOf(l, 3.2).state, 'on')
    for (const t of [0, 2, 4]) assert.deepEqual(acceleration(drop, l, t), acceleration(drop, baseline, t))
    const normal = acceleration(drop, baseline, 3.2), pulse = acceleration(drop, l, 3.2)
    if (kind === 'snowman') {
      assert.ok(pulse.ax < normal.ax)
      assert.equal(pulse.ay, normal.ay)
    } else {
      assert.ok(pulse.ay > normal.ay)
      assert.equal(pulse.ax, normal.ax)
      const outside = { ...drop, x: BEAM_X + BEAM_WIDTH + 0.1 }
      assert.deepEqual(acceleration(outside, l, 3.2), acceleration(outside, baseline, 3.2))
    }
  }
})

test('life-size rooms retain gravity and use the indoor wind scale', () => {
  const drop = { x: BEAM_X, vx: 2, vy: 0 }
  const indoor = { reality: true, wind: 0, weather: 'calm' }
  const alien = { ...indoor, encounter: 'alien' }
  assert.equal(encounterSign(alien, 3.2), null)
  assert.deepEqual(acceleration(drop, alien, 3.2), acceleration(drop, indoor, 3.2))
  const snow = { ...indoor, encounter: 'snowman' }
  assert.equal(windAt(snow, 3.2), -5.2 * 0.3)
  assert.equal(windAt(snow, 3.2, 0.5), windAt(snow, 3.2) * 0.5)
  assert.equal(windAt(snow, 4), 0)
})
