import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { career } from '../src/ranking.js'
import { Player } from '../src/replay.js'
import { stageCode, trialOf } from '../src/trial.js'
import { cardFor, finishTurn } from '../src/director.js'
import { levelAt, STAFF_ORDER, MOTION_ORDER, WILD_ORDER, campaignLength } from '../src/levels.js'
import { INSERTIONS } from '../src/wild.js'
import { cabinG, cabinSign, RING_RATE, RING_RADIUS } from '../src/inertia.js'
import { acceleration, G, STEP } from '../src/physics.js'
import { trialGoal } from '../src/modes.js'
import { LANGS } from '../src/i18n.js'
import { playMeta } from '../src/playmeta.js'

const opts = { orderVersion: MOTION_ORDER, seed: 42 }
test('new careers interleave three cabins with all 64 old stages and preserve v10 links', () => {
  assert.equal(career().run.orderVersion, STAFF_ORDER)
  assert.equal(campaignLength(MOTION_ORDER), 67)
  assert.equal(stageCode({ ...opts, index: 14 }), 's-11-e-16')
  for (const seed of [1, 42, 8574]) {
    let old = 0
    for (let i = 0; i < 67; i++) {
      const current = levelAt(i, seed, 'en', MOTION_ORDER)
      if (INSERTIONS.includes(i)) {
        assert.equal(current.room, 92 + INSERTIONS.indexOf(i))
        continue
      }
      const previous = levelAt(old, seed, 'en', WILD_ORDER)
      assert.equal(trialOf(stageCode({index:old, seed, orderVersion: WILD_ORDER})).level.room, previous.room)
      // The stage code supplies a new luck seed for the interludes.
      if (previous.wild) current.specialLuck = previous.specialLuck
      assert.deepEqual(current, previous)
      old++
    }
    assert.equal(old, 64)
  }
})

test('Endless runs all thirteen landscapes alongside complete adaptive decks', () => {
  const run = { round: 67, orderVersion: MOTION_ORDER }
  const cards = new Set(), rooms = new Set()
  for (; run.round < 67 + 7 * 13; run.round++) {
    const index = run.round
    const card = cardFor(run, opts.seed)
    const level = levelAt(index, opts.seed, 'en', MOTION_ORDER, null, card)
    if (level.wild) rooms.add(level.room)
    if (level.specialRule) {
      assert.notEqual(card, undefined)
      if (index < 67 + 77) cards.add(card)
      assert.equal(trialOf(stageCode({ ...opts, index, card })).level.specialRule, level.specialRule)
    } else assert.equal(card, undefined)
    finishTurn(run, opts.seed, { index, card, ended: true, rating: 3 })
  }
  assert.equal(rooms.size, 13)
  assert.equal(cards.size, 11)
})

test('inertial forces track the warning clock, with balanced acceleration cycles', () => {
  const at = (inertia, time, vx = 0, vy = 0) => acceleration({ x: 6, y: 0, vx, vy }, { inertia }, time, 0)
  for (const kind of ['train', 'lift']) {
    assert.equal(cabinSign(kind, 2).state, 'warn')
    assert.deepEqual(at(kind, 2), { ax: 0, ay: -G })
    assert.equal(cabinSign(kind, 2.8).state, 'on')
    let v = 0
    for (let i = 0; i < 7 / STEP; i++) v += cabinG(kind, i * STEP) * G * STEP
    assert.ok(Math.abs(v) < 0.00005)
  }
  assert.ok(at('train', 3).ax > 0 && at('train', 5).ax < 0)
  assert.equal(Math.abs(at('lift', 2.8).ay), 0)
  assert.equal(at('lift', 4).ay, -1.5 * G)
  const ring = at('ring', 0, 5, 3)
  assert.equal(ring.ay, -(RING_RATE ** 2 * RING_RADIUS + 2 * RING_RATE * 5))
  assert.equal(ring.ax, 2 * RING_RATE * 3)
})

test('each cabin is winnable and challenges and replays reproduce the shot', () => {
  for (const [n, index] of INSERTIONS.entries()) {
    const game = new Game(index, true, null, opts)
    const code = stageCode(game)
    const other = new Game(0, false, null, { trial: code })
    const preview = playMeta(new URLSearchParams({play: code}), 'https://example.com')
    assert.equal(preview.image, 'https://example.com/challenge-scenes/' + (92 + n) + '.jpg')
    for (const lang of LANGS) assert.doesNotMatch(trialGoal(game, lang), /undefined|sg_/)
    const [angle, power] = [[40,58],[32,64],[50,66]][n]
    for (const g of [game, other]) {
      Object.assign(g, { angle, power })
      g.tap(true)
      for (let i = 0; !g.ended && i < 34 / STEP; i++) g.step()
      assert.ok(g.ended && g.rating > 0, g.level.name)
    }
    assert.equal(other.hits, game.hits)
    const replay = new Player(game.tape)
    for (let i = 0; i < game.steps; i++) replay.step()
    assert.equal(replay.game.hits, game.hits)
  }
})
