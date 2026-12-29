import test from 'node:test'
import assert from 'node:assert/strict'
import { dareOf, settleDare, nightOf } from '../src/challenge.js'
import { cardFor, finishTurn } from '../src/director.js'
import { LANGS } from '../src/i18n.js'
import { trialGoal } from '../src/modes.js'
import { Game } from '../src/game.js'
import { ADAPTIVE_ORDER, campaignLength, levelAt, WILD_ORDER } from '../src/levels.js'
import { effectiveShot, originOf, STEP } from '../src/physics.js'
import { playMeta } from '../src/playmeta.js'
import { career } from '../src/ranking.js'
import { Player } from '../src/replay.js'
import { signOf } from '../src/specials.js'
import { stageCode, trialOf } from '../src/trial.js'
import { WILD_FIRST, WILD_SLOTS } from '../src/wild.js'

const seed = 42
const opts = { seed, orderVersion: WILD_ORDER }
const landscape = n => new Game(WILD_SLOTS[n], true, null, opts)
function advance(game, seconds) {
  for (let i = 0; i < Math.round(seconds / STEP); i++) game.step()
}

test('order 10 adds ten landscapes without displacing the earlier 54 stages or changing old saves', () => {
  assert.equal(career({ seed, run: { round: 4, orderVersion: WILD_ORDER } }).run.orderVersion, WILD_ORDER)
  assert.equal(campaignLength(WILD_ORDER), 64)
  assert.equal(career({ seed, run: { round: 4, orderVersion: ADAPTIVE_ORDER } }).run.orderVersion, ADAPTIVE_ORDER)
  const rooms = []
  let prior = 0
  for (let i = 0; i < 64; i++) {
    const current = levelAt(i, seed, 'en', WILD_ORDER)
    if (current.wild) {
      rooms.push(current.room)
      continue
    }
    const old = levelAt(prior++, seed, 'en', ADAPTIVE_ORDER)
    if (['rain', 'storm'].includes(old.weather)) Object.assign(old, { wetGround: true, outfit: 'rain' })
    assert.deepEqual(current, old)
  }
  assert.equal(prior, 54)
  assert.deepEqual(rooms, Array.from({ length: 10 }, (_, n) => WILD_FIRST + n))
})

test('wet stages without a clock display the plain goal', () => {
  const game = new Game(1, true, null, { ...opts, seed: 145 })
  assert.ok(game.level.wetGround)
  assert.equal(game.level.timeLimit, undefined)
  for (const lang of LANGS) {
    assert.equal(trialGoal(game, lang), game.level.goals[0] + '%')
  }
})

test('Endless cycles through all landscapes and still deals all eleven adaptive cards', () => {
  const run = { round: 64, orderVersion: WILD_ORDER }
  const cards = new Set(), rooms = new Set()
  for (; run.round < 64 + 7 * 11; run.round++) {
    const index = run.round
    const card = cardFor(run, seed)
    const level = levelAt(index, seed, 'en', WILD_ORDER, null, card)
    if (level.wild) rooms.add(level.room)
    if (level.specialRule) {
      assert.equal(index, 70 + 7 * cards.size)
      cards.add(card)
      assert.equal(trialOf(stageCode({ ...opts, index, card })).level.specialRule, level.specialRule)
      assert.equal(stageCode({ ...opts, index }), '')
    } else assert.equal(card, undefined)
    finishTurn(run, seed, { index, card, ended: true, rating: 3 })
  }
  assert.equal(rooms.size, 10)
  assert.equal(cards.size, 11)
})

test('all ten stages can be cleared unaided, with matching previews, challenge shots and replays', () => {
  const aims = [[38, 50], [26, 70], [46, 72], [30, 74], [50, 67], [46, 51], [62, 93], [38, 60], [46, 56], [38, 36]]
  for (const [n, [angle, power]] of aims.entries()) {
    const game = landscape(n)
    const code = stageCode(game)
    const other = new Game(0, false, null, { trial: code })
    const { room, name } = game.level
    assert.ok(game.level.outfit)
    assert.equal(other.level.room, room)
    assert.equal(other.luck, game.luck)
    const preview = playMeta(new URLSearchParams({ play: code }), 'https://example.com')
    assert.equal(preview.image, 'https://example.com/challenge-scenes/' + room + '.jpg')
    assert.ok(preview.title.includes(name))
    for (const g of [game, other]) {
      Object.assign(g, { angle, power })
      g.tap(true)
      for (let i = 0; !g.ended && i < 34 / STEP; i++) g.step()
      assert.ok(g.ended && g.rating > 0, name + ' ' + g.accuracy)
    }
    assert.equal(other.hits, game.hits, name)
    assert.deepEqual(settleDare(dareOf(other)), nightOf(other), name)
    const replay = new Player(game.tape)
    for (let i = 0; i < game.steps; i++) replay.step()
    assert.equal(replay.game.hits, game.hits, name)
  }
})

test('the closer approaches are clearable and share the same distance', () => {
  const aims = [[38, 46], [26, 65], [46, 67], [30, 71], [50, 63]]
  for (const [n, [angle, power]] of aims.entries()) {
    const g = new Game(WILD_SLOTS[n], true, null, { ...opts, seed: 43 })
    assert.ok(g.level.x < landscape(n).level.x)
    assert.equal(trialOf(stageCode(g)).level.x, g.level.x)
    Object.assign(g, { angle, power })
    g.tap(true)
    for (let i = 0; !g.ended && i < 34 / STEP; i++) g.step()
    assert.ok(g.ended && g.rating > 0, g.level.name)
  }
})

test('a deep lean under fire on a wet roof gives time to recover before a slip', () => {
  const g = landscape(3)
  g.angle = 85
  advance(g, 1)
  assert.equal(g.feats.slips, 0)
  g.tap(true)
  advance(g, 0.32)
  assert.ok(g.level.skid > 0.2)
  assert.equal(signOf(g.level, g.time), null)
  g.tap(false)
  advance(g, 0.5)
  assert.equal(g.level.skid, 0)
  g.angle = 42
  g.tap(true)
  advance(g, 1)
  assert.equal(g.feats.slips, 0)
  g.angle = 85
  advance(g, 1)
  assert.equal(g.feats.slips, 1)
  assert.equal(signOf(g.level, g.time).key, 'slipOn')
  const replay = new Player(g.tape)
  for (let i = 0; i < g.steps; i++) replay.step()
  assert.equal(replay.game.feats.slips, 1)
})

test('ash warns before two opposing coughs, water cuts pressure and flow, cliffs sway', () => {
  const ash = landscape(5).level
  assert.equal(signOf(ash, 1.5).key, 'ash')
  const shot = (level, t) => effectiveShot(45, 55, 100, level, t)
  assert.ok(shot(ash, 2.23).angle > 64)
  assert.ok(shot(ash, 2.79).angle < 30)
  assert.ok(shot(ash, 2.23).speed < shot(ash, 0).speed)
  const reef = landscape(6), dry = landscape(6)
  dry.level.submerged = false
  assert.ok(shot(reef.level, 0).speed < shot(dry.level, 0).speed)
  for (const g of [reef, dry]) {
    g.tap(true)
    advance(g, 0.5)
  }
  assert.equal(reef.spent - 1, (dry.spent - 1) / 2) // both emit once at tap time
  const cliff = landscape(8).level
  assert.notEqual(originOf(cliff, 0).x, originOf(cliff, 1).x)
  assert.notDeepEqual(landscape(1).level.quake, landscape(7).level.quake)
})
