import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { IDEAD, IT_MAN, BOSS_SECONDS } from '../src/boss.js'
import { levelAt, openingDeal, staffOpeningKeys, campaignLength, MOTION_ORDER, STAFF_ORDER } from '../src/levels.js'
import { campaignCode, stageCode, parseStageCode } from '../src/stage-codes.js'
import { sight } from '../src/fresh.js'
import { cardFor, finishTurn } from '../src/director.js'
import { career } from '../src/ranking.js'

const added = [5, 17, 34, 50]
test('staff encounters are spaced, introduce IT early and leave all 67 prior stages playable', () => {
  assert.equal(career().run.orderVersion, STAFF_ORDER)
  assert.equal(campaignLength(STAFF_ORDER), 71)
  for (let seed = 1; seed <= 100; seed++) {
    const encounters = []
    let previous = 0
    const opening = openingDeal(seed, 12, STAFF_ORDER)
    assert.deepEqual(staffOpeningKeys(seed), [2, 4, 5].map(i => opening.stages[i]))
    for (let i = 0; i < 71; i++) {
      const level = levelAt(i, seed, 'en', STAFF_ORDER)
      if (i < 12) assert.ok(sight(level).includes(opening.stages[i]))
      if (!added.includes(i)) {
        const old = levelAt(previous++, seed, 'en', MOTION_ORDER)
        if (old.wild) old.specialLuck = level.specialLuck
        assert.deepEqual(level, old)
      }
      if (level.boss) {
        if (encounters.length) assert.ok(i - encounters.at(-1).i >= 3)
        encounters.push({ i, ...level.boss })
      }
    }
    assert.equal(previous, 67)
    assert.equal(encounters.length, 12)
    assert.equal(new Set(encounters.map(b => b.look)).size, 12)
    for (const who of [IT_MAN, IDEAD]) assert.equal(encounters.filter(b => b.who === who).length, 2)
    assert.ok(encounters.some(b => b.i < 18 && b.who === IT_MAN))
    assert.ok(encounters.some(b => b.i < 18 && b.who === 4 && !b.group))
    assert.ok(encounters.some(b => added.includes(b.i) && b.who < 4 && !b.kind))
  }
})

test('the four encounters keep their cast, drain, boss clock and visit timing in friend challenges', () => {
  for (const seed of [1, 2, 42, 145]) {
    for (const index of added) {
      const game = new Game(index, false, null, { seed, orderVersion: STAFF_ORDER })
      const code = campaignCode(game)
      assert.equal(parseStageCode(code).orderVersion, STAFF_ORDER)
      const linked = new Game(0, false, null, { trial: code })
      for (const key of ['boss', 'room', 'urinal', 'drain', 'timeLimit', 'goals'])
        assert.deepEqual(linked.level[key], game.level[key], key)
      if (game.level.boss.kind === 'visit') assert.ok(game.level.timeLimit > BOSS_SECONDS)
      else assert.equal(game.level.timeLimit, BOSS_SECONDS)
    }
  }
})

test('after stage 71 Endless keeps its landscape cycle and adaptive card links', () => {
  const seed = 42
  const run = { round: campaignLength(STAFF_ORDER), orderVersion: STAFF_ORDER }
  const rooms = new Set(), cards = new Set()
  for (let i = 0; i < 13 * 7; i++, run.round++) {
    const index = run.round
    const card = cardFor(run, seed)
    const level = levelAt(index, seed, 'en', STAFF_ORDER, null, card)
    assert.equal(level.room, levelAt(index - 4, seed, 'en', MOTION_ORDER, null, card).room)
    if (level.wild) rooms.add(level.room)
    if (level.specialRule) {
      assert.equal(parseStageCode(stageCode({ index, seed, orderVersion: STAFF_ORDER, card })).card, card)
      if (i < 11 * 7) cards.add(card)
    } else assert.equal(card, undefined)
    finishTurn(run, seed, { index, card, ended: true, rating: 3 })
  }
  assert.equal(rooms.size, 13)
  assert.equal(cards.size, 11)
})
