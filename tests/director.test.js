import assert from 'node:assert/strict'
import test from 'node:test'
import { cardFor, finishTurn, readDirector } from '../src/director.js'
import { Game } from '../src/game.js'
import {
  MOTION_ORDER, ADAPTIVE_ORDER, campaignLength, ENDLESS_CARD_COUNT, ENDLESS_SPECIAL_CYCLE, ENDLESS_SPECIAL_FIRST,
  endlessCardRule, lastCampaignSpecial, levelAt, SPECIAL_ORDER,
} from '../src/levels.js'
import { predict, TANK } from '../src/physics.js'
import { career, recordWin, resetRun, reviveRun } from '../src/ranking.js'
import { Player } from '../src/replay.js'
import { bodyCollider } from '../src/rig.js'

const seed = 145
const first = ENDLESS_SPECIAL_FIRST
const day = '2026-04-18'
const profile = {
  low: { parcels: 40, shotStats: { low: 38, volume: 40, longest: 20 } },
  sustained: { parcels: 100, shotStats: { low: 0, volume: 100, longest: 60 } },
  timing: { feats: { dodges: 1 } },
  precision: { hits: 98, spent: 100 },
  bank: { scoredBankHits: 20 },
}
const target = {
  low: ['trick', 'plane'],
  sustained: ['bidet', 'sensor'],
  timing: ['flush', 'bell'],
  precision: ['zero', 'drunk'],
  bank: ['shake', 'fan'],
}
const runAt = (round, director) => ({ round, orderVersion: ADAPTIVE_ORDER, director })
const turn = (run, fields = {}) => ({ index: run.round, ended: true, rating: 2, ...fields })

test('version 9 keeps the whole seeded v8 roster and moves the complete endless card', () => {
  const length = campaignLength(ADAPTIVE_ORDER)
  assert.equal(length, 54)
  for (let index = 0; index < first + 7 * ENDLESS_CARD_COUNT; index++) {
    assert.deepEqual(levelAt(index, seed, 'en', ADAPTIVE_ORDER, day), levelAt(index, seed, 'en', SPECIAL_ORDER, day))
  }
  for (const index of [first, first + ENDLESS_SPECIAL_CYCLE, first + ENDLESS_SPECIAL_CYCLE * ENDLESS_CARD_COUNT]) {
    const deck = Math.floor((index - first) / (ENDLESS_SPECIAL_CYCLE * ENDLESS_CARD_COUNT))
    for (let card = 0; card < ENDLESS_CARD_COUNT; card++) {
      const planned = levelAt(index, seed, 'en', ADAPTIVE_ORDER, day, card)
      const source = first + (deck * ENDLESS_CARD_COUNT + card) * ENDLESS_SPECIAL_CYCLE
      assert.equal(planned.specialRule, endlessCardRule(seed, deck, card))
      assert.deepEqual(planned, levelAt(source, seed, 'en', SPECIAL_ORDER, day))
    }
  }
  const game = new Game(first, false, null, { seed, card: 2, orderVersion: ADAPTIVE_ORDER })
  assert.equal(game.card, 2)
  assert.equal(game.tape.setup.card, game.card)
  assert.equal(game.level.specialRule, endlessCardRule(seed, 0, game.card))
  const replay = new Player(structuredClone(game.tape))
  assert.equal(replay.game.card, game.card)
  assert.deepEqual(replay.game.level, game.level)
  const baseline = new Game(first + ENDLESS_SPECIAL_CYCLE, false, null, { seed, orderVersion: ADAPTIVE_ORDER })
  assert.equal(baseline.tape.setup.card, 1)
})

test('live Endless attempts measure emitted drops and reset the streak on a new burst', () => {
  const game = new Game(campaignLength(ADAPTIVE_ORDER), false, null, { seed, orderVersion: ADAPTIVE_ORDER })
  game.angle = 20
  game.power = 10
  game.tap(true)
  for (let i = 0; i < 100; i++) game.step()
  game.tap(false)
  assert.ok(game.parcels >= 45)
  assert.equal(game.shotStats.low, game.parcels)
  assert.equal(game.shotStats.longest, game.parcels)
  const low = game.shotStats.low
  game.angle = 60
  game.tap(true)
  for (let i = 0; i < 32; i++) game.step()
  game.tap(false)
  assert.ok(game.parcels > low)
  assert.equal(game.shotStats.low, low)
  assert.equal(game.shotStats.longest, low)
})

test('each practiced style influences only the next three cards after three clean wins', () => {
  for (const [style, rules] of Object.entries(target)) {
    let seed = 1
    let expected
    for (; seed < 200 && expected === undefined; seed++) {
      const firstThree = [0, 1, 2].map((card) => endlessCardRule(seed, 0, card))
      if (rules.includes(firstThree[0])) continue
      const choice = firstThree.findIndex((rule) => rules.includes(rule) && rule !== lastCampaignSpecial(seed))
      if (choice > 0) expected = choice
    }
    assert.ok(expected, style)
    seed--
    const run = runAt(first - 3)
    for (const expectedWeight of [0.25, 0.45]) {
      finishTurn(run, seed, turn(run, profile[style]))
      assert.equal(run.director.weights[style], expectedWeight)
      assert.equal(cardFor(run, seed, first), 0)
      assert.equal(run.director.locked, null)
      run.round++
    }
    finishTurn(run, seed, turn(run, profile[style]))
    assert.ok(Math.abs(run.director.weights[style] - 0.61) < 1e-9)
    assert.equal(cardFor(run, seed, first), expected)
    assert.equal(run.director.locked, null)
    run.round++
    assert.equal(cardFor(run, seed), expected)
    assert.equal(run.director.locked, expected)
  }
})

test('only version 9 Endless attempts train the director and only unsupported precision counts', () => {
  for (const index of [0, 9, campaignLength(ADAPTIVE_ORDER) - 1]) {
    const run = runAt(index)
    finishTurn(run, seed, turn(run, profile.bank))
    assert.equal(run.director, undefined)
    assert.equal(cardFor(run, seed), undefined)
  }
  const legacy = { round: first, orderVersion: SPECIAL_ORDER }
  finishTurn(legacy, seed, turn(legacy, profile.bank))
  assert.equal(cardFor(legacy, seed), undefined)
  assert.equal(legacy.director, undefined)
  const run = runAt(campaignLength(ADAPTIVE_ORDER))
  finishTurn(run, seed, turn(run, profile.precision), 1)
  assert.equal(run.director.weights.precision, 0)
  run.round++
  finishTurn(run, seed, turn(run, profile.precision), 0)
  assert.equal(run.director.weights.precision, 0.25)
})

test('the pending card survives a failed try, repeat settlement and a saved reload', () => {
  const run = runAt(first, { deck: 0, played: [], weights: { low: 0.61, sustained: 1, timing: 1, precision: 1, bank: 1 } })
  const card = cardFor(run, seed)
  const attempt = turn(run, { ...profile.low, ended: false, rating: 0 })
  finishTurn(run, seed, attempt)
  assert.equal(run.director.played.length, 0)
  assert.ok(run.director.weights.low < 0.5)
  const after = JSON.stringify(run.director)
  finishTurn(run, seed, attempt)
  assert.equal(JSON.stringify(run.director), after)

  const director = readDirector(JSON.parse(after), run.round, seed)
  const reloaded = runAt(first, director)
  assert.equal(cardFor(reloaded, seed), card)
  const win = turn(reloaded, { ...profile.low, card })
  finishTurn(reloaded, seed, win)
  finishTurn(reloaded, seed, win)
  assert.deepEqual(reloaded.director.played, [card])
  assert.equal(reloaded.director.locked, null)
})

function advanceUntil(game, done, limit = 1600) {
  for (let i = 0; i < limit && !done(); i++) game.step()
  assert.ok(done())
}

test('a revived special keeps its card through a mid-cleaning save and a clear', () => {
  let data = career({ seed, run: {
    ...runAt(first, { deck: 0, played: [], weights: { timing: 0.6 } }), bottles: 3, supports: 0,
  } })
  const selected = cardFor(data.run, seed)
  assert.equal(selected, 2)
  const make = () => new Game(first, false, data.run.cleaning?.toilet, {
    seed: data.seed, orderVersion: data.run.orderVersion, card: cardFor(data.run, data.seed),
    bottles: data.run.bottles, supports: data.run.supports, mop: data.run.cleaning,
  })
  const loss = make()
  ;[loss.angle, loss.power] = [20, 20]
  loss.tap(true)
  advanceUntil(loss, () => loss.ended)
  assert.equal(loss.rating, 0)
  finishTurn(data.run, seed, loss)
  const failed = structuredClone(data.run.director)
  finishTurn(data.run, seed, loss)
  assert.deepEqual(data.run.director, failed)
  assert.ok(failed.weights.timing < 0.5)
  assert.deepEqual(failed.played, [])
  assert.deepEqual(reviveRun(data, loss), { ok: true, index: first })
  assert.equal(data.run.bottles, 0)
  assert.equal(data.run.retried, true)

  const cleaning = make()
  assert.equal(cleaning.card, selected)
  assert.ok(cleaning.mopPress())
  advanceUntil(cleaning, () => cleaning.mop.done === 1)
  data.run.cleaning.done = cleaning.mop.done
  data = career(JSON.parse(JSON.stringify(data)))
  assert.deepEqual(data.run.director, failed)
  const replay = make()
  assert.equal(replay.mop.done, 1)
  assert.equal(replay.card, selected)
  assert.equal(replay.level.specialRule, loss.level.specialRule)
  assert.equal(replay.luck, loss.luck)
  advanceUntil(replay, () => {
    if (replay.mopReady) replay.mopPress()
    return replay.mop.complete
  }, 3000)
  data.run.cleaning = null
  replay.endMop()

  ;[replay.angle, replay.power] = [52, 40]
  for (let i = 0; i < 720 && !replay.ended; i++) {
    if (i % 3 === 0) {
      const shot = predict(replay.level, replay.time, replay.angle, replay.power, replay.stamina,
        bodyCollider(replay), replay.activeSwayScale, replay.activeSpeedBuff, replay.activeWindShield)
      const on = !replay.cleared && !replay.shotBlock && replay.spent < TANK && shot.type === 'water'
      if (on !== replay.firing) replay.tap(on)
    }
    replay.step()
  }
  assert.ok(replay.ended && replay.rating === 3)
  finishTurn(data.run, seed, replay)
  const cleared = structuredClone(data.run.director)
  finishTurn(data.run, seed, replay)
  assert.deepEqual(data.run.director, cleared)
  assert.deepEqual(cleared.played, [selected])
  assert.equal(cleared.locked, null)
  recordWin(data, replay, 'en', () => 0.99)
  assert.equal(data.run.round, first + 1)
  assert.ok(Object.values(cleared.weights).some((weight) => weight > 0))
  resetRun(data)
  assert.equal(data.run.orderVersion, MOTION_ORDER)
  assert.equal(data.run.round, 0)
  assert.equal(data.run.director, undefined)
})

test('finished Trials and 3 AM attempts cannot train or advance the Endless deck', () => {
  const run = runAt(first, { deck: 0, played: [], weights: { timing: 0.6 } })
  cardFor(run, seed)
  const before = structuredClone(run.director)
  for (const opts of [{ trial: 't-bell' }, { silent: true }]) {
    const game = new Game(first, false, null, opts)
    ;[game.angle, game.power] = [20, 20]
    game.tap(true)
    advanceUntil(game, () => game.ended)
    finishTurn(run, seed, game)
    assert.deepEqual(run.director, before)
  }
})

test('each adaptive deck is complete and cannot repeat at its boundaries', () => {
  const run = runAt(first)
  let previous = lastCampaignSpecial(seed)
  const window = () => Array.from({ length: ENDLESS_CARD_COUNT }, (_, card) => card)
    .filter((card) => !run.director?.played.includes(card)).slice(0, 3)
  for (let deck = 0; deck < 6; deck++) {
    const seen = new Set()
    for (let n = 0; n < ENDLESS_CARD_COUNT; n++) {
      const options = window()
      run.director ??= readDirector(null, run.round, seed)
      run.director.weights[Object.keys(profile)[(deck + n) % 5]] = 1
      const card = cardFor(run, seed)
      assert.ok(options.includes(card))
      const rule = endlessCardRule(seed, deck, card)
      assert.ok(!seen.has(card))
      assert.notEqual(rule, previous)
      seen.add(card)
      previous = rule
      finishTurn(run, seed, turn(run, { card }))
      run.round += ENDLESS_SPECIAL_CYCLE
      run.director = readDirector(JSON.parse(JSON.stringify(run.director)), run.round, seed)
    }
    assert.equal(seen.size, ENDLESS_CARD_COUNT)
    assert.equal(run.director.deck, deck + 1)
  }
})

test('missing or malformed saved cards are rebuilt without duplicates', () => {
  const round = first + 3 * ENDLESS_SPECIAL_CYCLE
  const state = readDirector({
    deck: 0, played: [0, 0, 999], locked: 99,
    weights: { low: NaN, sustained: -1, timing: '1', precision: Infinity, bank: 10 },
  }, round, seed)
  assert.deepEqual(state.played, [0, 1, 2])
  assert.equal(state.locked, null)
  assert.deepEqual({ ...state.weights, bank: 0 }, { low: 0, sustained: 0, timing: 0, precision: 0, bank: 0 })
  assert.ok(Math.abs(state.weights.bank - 1.25) < 1e-9)
  const run = runAt(round, state)
  assert.ok([3, 4, 5].includes(cardFor(run, seed)))
  assert.equal(readDirector({ ...state, locked: 1 }, round, seed).locked, null)
})
