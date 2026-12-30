import assert from 'node:assert/strict'
import test from 'node:test'
import { Game } from '../src/game.js'
import { WILD_ORDER, STAFF_ORDER, MOTION_ORDER, baseStage, campaignLength, campaignSlot, CLUB_ORDER, levelAt, openingDeal, SPECIAL_ORDER, TOTAL_LEVELS } from '../src/levels.js'
import { dimsOf, predict, TANK, targetX } from '../src/physics.js'
import { career, recordWin, reloadPenalty, resetRun, retryRun } from '../src/ranking.js'
import { Player } from '../src/replay.js'
import { bodyCollider } from '../src/rig.js'
import { parseStageCode, SPECIALS, stageCode, trialOf } from '../src/trial.js'
import { tt } from '../src/trial-i18n.js'

const seed = 145
const day = '2026-04-18'
const campaign = (index, careerSeed = seed, lang = 'en') => levelAt(index, careerSeed, lang, SPECIAL_ORDER, day)
const sortedRules = SPECIALS.filter((rule) => rule !== 'boss').sort()
const slots = [9, 13, 17, 21, 25, 29, 33, 37, 41, 45, 49]
const groups = [['bell', 'drunk', 'fan', 'shake'], ['bidet', 'flush', 'sensor', 'slip'], ['plane', 'trick', 'zero']]

test('new campaigns add all specials in seeded groups and preserve the original stages', () => {
  assert.equal(campaignLength(CLUB_ORDER), TOTAL_LEVELS)
  assert.equal(campaignLength(SPECIAL_ORDER), 54)
  const orders = []
  for (const careerSeed of [1, 2, seed]) {
    let base = 0
    const rules = []
    for (let i = 0; i < campaignLength(SPECIAL_ORDER); i++) {
      const level = campaign(i, careerSeed)
      if (slots.includes(i)) {
        assert.equal(baseStage(i, SPECIAL_ORDER), undefined)
        assert.equal(campaignSlot(i, careerSeed, SPECIAL_ORDER), undefined)
        assert.ok(level.specialRule)
        assert.ok(!level.reality && !level.boss)
        rules.push(level.specialRule)
      } else {
        assert.equal(baseStage(i, SPECIAL_ORDER), base)
        assert.equal(campaignSlot(i, careerSeed, SPECIAL_ORDER), campaignSlot(base, careerSeed, CLUB_ORDER))
        assert.deepEqual(level, levelAt(base, careerSeed, 'en', CLUB_ORDER, day))
        base++
      }
    }
    assert.equal(base, TOTAL_LEVELS)
    let offset = 0
    for (const group of groups) {
      assert.deepEqual(rules.slice(offset, offset + group.length).sort(), group)
      offset += group.length
    }
    orders.push(rules)
  }
  assert.ok(orders.some((order) => order.join() !== orders[0].join()))
  const opening = openingDeal(seed, 12, SPECIAL_ORDER)
  assert.equal(opening.stages.length, 12)
  assert.equal(opening.stages[9], `c:r${campaign(9).room}|${campaign(9).toiletId}|${campaign(9).layout}`)
  assert.equal(opening.stages[10], openingDeal(seed, 12).stages[9])
})

test('endless deals complete decks without repeats across boundaries and preserves original slots', () => {
  for (const careerSeed of [1, 2, seed]) {
    let base = TOTAL_LEVELS
    let previous = campaign(slots.at(-1), careerSeed).specialRule
    let deck = []
    for (let i = 54; i < 54 + 7 * 11 * 3; i++) {
      const level = campaign(i, careerSeed)
      if ((i - 54) % 7 === 6) {
        assert.notEqual(level.specialRule, previous)
        previous = level.specialRule
        deck.push(level.specialRule)
        if (deck.length === sortedRules.length) {
          assert.deepEqual(deck.sort(), sortedRules)
          deck = []
        }
      } else {
        assert.deepEqual(level, levelAt(base, careerSeed, 'en', CLUB_ORDER, day))
        base++
      }
    }
  }
  assert.ok(campaign(60 + 7 * 10000).specialRule)
})

test('special stage links preserve rule, camera, toilet and goals', () => {
  for (const index of [...slots, 60]) {
    const planned = campaign(index)
    const code = stageCode({ orderVersion: SPECIAL_ORDER, index, seed, day, level: planned })
    assert.ok(code.startsWith('s-8-'))
    assert.deepEqual(parseStageCode(code), { orderVersion: SPECIAL_ORDER, index, seed, day: undefined })
    const spec = trialOf(code)
    const { trialVersion, ...level } = spec.level
    assert.deepEqual(level, planned)
    assert.equal(spec.rule, planned.specialRule)
    assert.equal(spec.toilet, planned.toiletId)
    const reply = new Game(0, false, null, { trial: code, lang: 'es' })
    assert.equal(reply.level.name, tt('es', 'name_' + spec.rule))
    assert.equal(reply.trial.rule, spec.rule)
    assert.equal(reply.toilet, planned.toiletId)
  }
})

test('a numbered special and its link use the same luck for aim shifts and rim leakage', () => {
  const live = new Game(9, false, null, { seed, orderVersion: SPECIAL_ORDER, luck: 111 })
  const linked = new Game(0, false, null, { trial: stageCode(live), luck: 222 })
  assert.equal(live.tape.luck, linked.tape.luck)

  for (let i = 0; i < 240; i++) {
    for (const game of [live, linked]) {
      if (i % 48 === 0) game.tap(true)
      if (i % 48 === 24) game.tap(false)
      game.step()
    }
  }
  assert.ok(live.shifts > 0)
  assert.equal(live.level.xShift, linked.level.xShift)
  assert.equal(live.level.windShift, linked.level.windShift)
  assert.deepEqual(live.drops, linked.drops)

  const drop = { x: targetX(live.level, live.time) - 0.42, y: dimsOf(live.level).rim, vx: 0, vy: -4 }
  const hit = { type: 'rim', ny: 1 }
  const liveLeaks = Array.from({ length: 60 }, () => live.rimLeak(drop, hit))
  assert.ok(liveLeaks.some(Boolean))
  assert.deepEqual(liveLeaks, Array.from({ length: 60 }, () => linked.rimLeak(drop, hit)))
})

test('career reloads and retries follow the saved order and protect all 71 campaign stages', () => {
  const data = career()
  assert.equal(data.run.orderVersion, STAFF_ORDER)
  const game = new Game(23, false, null, { seed, orderVersion: data.run.orderVersion, bottles: 1, supports: 0 })
  data.run.round = game.index
  assert.deepEqual(retryRun(data, game), { ok: true, index: game.index })
  assert.equal(game.trial, undefined)
  assert.equal(game.bottles, 1)
  assert.equal(game.supports, 0)
  assert.equal(data.run.bottles, 1)
  assert.equal(data.run.supports, 0)
  assert.ok(game.level.shake)
  for (let i = 0; i < 240; i++) game.step()
  assert.ok(Math.abs(game.level.hold - 2) < 0.02)
  game.setLang('es')
  assert.equal(game.level.name, tt('es', 'name_shake'))

  for (const [version, index, penalty] of [[CLUB_ORDER, 42, 'retry'], [CLUB_ORDER, 43, 'lost'], [SPECIAL_ORDER, 53, 'retry'], [SPECIAL_ORDER, 54, 'lost'], [WILD_ORDER, 63, 'retry'], [WILD_ORDER, 64, 'lost'], [MOTION_ORDER, 66, 'retry'], [MOTION_ORDER, 67, 'lost'], [STAFF_ORDER, 70, 'retry'], [STAFF_ORDER, 71, 'lost']]) {
    const stored = career({ seed, run: { orderVersion: version, round: index, active: true, retried: true, day } })
    assert.equal(stored.run.orderVersion, version)
    assert.equal(stored.run.day, day)
    assert.equal(reloadPenalty(stored), penalty)
    assert.equal(stored.run.round, penalty === 'retry' ? index : 0)
  }
  assert.equal(resetRun(data).orderVersion, STAFF_ORDER)
})

// These aims clear every campaign special on one seed. Use the normal guide's prediction to
// time each burst, including the separate aim for the flush button.
const aims = [[60, 44], [56, 44], [76, 72], [60, 44], [36, 40], [36, 40], [28, 44], [40, 40], [12, 24], [56, 44], [68, 78]]
test('all campaign specials are beatable from one tank with empty pockets', () => {
  for (const [i, index] of slots.entries()) {
    const game = new Game(index, false, null, { seed, day, orderVersion: SPECIAL_ORDER, bottles: 0, supports: 0 })
    const { level } = game
    const first = trialOf('t-' + level.specialRule).level.goals[0]
    assert.deepEqual(level.goals, [first, Math.min(88, first + 14), Math.min(96, first + 24)])
    for (let step = 0; step < 5700 && !game.ended; step++) {
      if (step % 3 === 0) {
        const shut = level.specialRule === 'flush' && !level.events.some((event) => event.to > game.time + 0.9)
        ;[game.angle, game.power] = shut ? [48, 62] : aims[i]
        const shot = predict(level, game.time, game.angle, game.power, game.stamina, bodyCollider(game),
          game.activeSwayScale, game.activeSpeedBuff, game.activeWindShield)
        const hits = shot.type === 'water' && (shot.bounces || 0) >= (level.bank || 0)
        const on = !game.cleared && game.spent < TANK && !game.shotBlock && (shut ? !game.drops.length : hits)
        if (on !== game.firing) game.tap(on)
      }
      game.step()
    }
    assert.ok(game.ended && game.rating, level.specialRule)
    assert.equal(game.trial, undefined)
    const replay = new Player(structuredClone(game.tape))
    for (let step = 0; step <= game.steps; step++) replay.step()
    assert.equal(replay.game.rating, game.rating)
    assert.deepEqual(replay.game.feats, game.feats)
    const data = career({ seed, run: { round: index, orderVersion: SPECIAL_ORDER, bottles: 0, supports: 0 } })
    recordWin(data, game, 'en', () => 0.99)
    assert.equal(data.run.round, index + 1)
    assert.ok(data.run.score > 0)
  }
})
