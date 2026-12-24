// Funny titles: one a turn at most, and only for what happened.
import test from 'node:test'
import assert from 'node:assert/strict'
import { BADGES, badgeOf, faceSVG, SELF_HITS } from '../src/badges.js'
import { REPLAY_TEXT } from '../src/replay-i18n.js'
import { TANK } from '../src/physics.js'
import { Game } from '../src/game.js'
import { MOMENTS } from '../src/moments.js'
import { play, solve, turn } from './trial-bot.js'

const hold = (code, angle, power, more) => play(code, { 30: (g) => g.tap(true) }, { prepare: (g) => ([g.angle, g.power] = [angle, power]), ...more })
// A finished turn as the rules see it.
const past = (over) => ({ ended: true, parcels: 50, feats: { slips: 0, caught: 0 }, level: {}, selfHits: 0, hits: 0, rating: 0, spent: 60, ...over })

test('real turns: a dry tank, straight up, and his own puddle', () => {
  const far = hold('t-free-1', 5, 100)
  assert.equal(far.hits, 0)
  assert.equal(far.spent, TANK)
  assert.equal(badgeOf(far), 'sahara')
  assert.equal(badgeOf(hold('t-bell', 30, 95)), 'ceo', 'the clock ran out before the tank did')
  const up = hold('t-bell', 92, 40)
  assert.ok(up.selfHits >= SELF_HITS)
  assert.equal(badgeOf(up), 'selfService')
  const slip = hold('t-slip', 20, 12)
  assert.ok(slip.feats.slips > 0)
  assert.equal(badgeOf(slip), 'victim')
})

test('real wins: drunk, off two bounces, and under the boss\u2019s nose', () => {
  assert.equal(badgeOf(solve('t-drunk').game), 'drunkenMaster')
  assert.equal(badgeOf(solve('t-trick').game), 'professor')
  const boss = solve('t-boss').game
  assert.equal(boss.feats.caught, 0)
  assert.equal(badgeOf(boss), 'employee')
  const seen = hold('t-boss', 40, 45)
  assert.ok(seen.feats.caught > 0)
  assert.notEqual(badgeOf(seen), 'employee')
})

test('nothing before the end, nothing for nothing, nothing in Starter', () => {
  const g = turn('t-bell')
  assert.equal(badgeOf(g), null)
  assert.equal(badgeOf(past({ parcels: 0 })), null)
  assert.equal(badgeOf(past({ starter: 0 })), null)
  assert.equal(badgeOf(past({ hits: 20 })), null, 'an ordinary miss is only that')
  assert.equal(badgeOf(past({ rating: 1, hits: 120, maxBouncesScored: 1 })), null)
  assert.equal(badgeOf(past({ unbanked: 5 })), null, 'it did go in, it just did not count')
  assert.equal(badgeOf(past()), 'ceo')
})

test('3 AM: a win in silence, not one with the light on', () => {
  const night = (peak, outcome = 'win') => past({ hits: 90, silent: { outcome, peak } })
  assert.equal(badgeOf(night(40)), 'ninja')
  assert.equal(badgeOf(night(85)), null)
  assert.equal(badgeOf(night(100, 'alarm')), null)
  assert.equal(badgeOf(new Game(0, false, null, { silent: true })), null)
})

test('several at once: the one the clip shows, else the rarest', () => {
  const two = { rating: 1, hits: 130, maxBouncesScored: 3, drunkWin: 0.5 }
  assert.equal(badgeOf(past(two)), 'professor')
  assert.equal(badgeOf(past({ ...two, moment: { kind: 'clean' } })), 'drunkenMaster')
  assert.equal(badgeOf(past({ ...two, moment: { kind: 'professor' } })), 'professor')
})

test('each has a face, a moment that exists, and words in every language', () => {
  for (const [id, { goes }] of Object.entries(BADGES)) {
    assert.ok(MOMENTS[goes], id)
    assert.match(faceSVG(id), /^<svg.*<path.*<\/svg>$/)
    assert.doesNotMatch(faceSVG(id), /NaN|undefined/)
    for (const [lang, text] of Object.entries(REPLAY_TEXT)) for (const k of ['b_', 'bw_']) assert.ok(text[k + id], lang + ' ' + k + id)
  }
})
