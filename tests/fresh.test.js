import test from 'node:test'
import assert from 'node:assert/strict'
import { freshSeed, openRun, readSeen, remember, sight, RUNS_KEPT, SEEN_KEPT } from '../src/fresh.js'
import { levelAt, ERAS_ORDER } from '../src/levels.js'
import { placeKey } from '../src/places.js'
import { career, resetRun, rememberStage } from '../src/ranking.js'

const rng = (m = 1) => () => ((m = (Math.imul(1664525, m) + 1013904223) | 0) >>> 0) / 4294967296
const stagesOf = (seed, count = 8) => Array.from({ length: count }, (_, i) => levelAt(i, seed, 'en', ERAS_ORDER))

// The share of places outside the men's rooms that the last five runs had already shown.
function share(choose, players = 8, runs = 24) {
  let sum = 0, n = 0
  for (let p = 0; p < players; p++) {
    const random = rng(1000 * p + 7), past = []
    let seen = []
    for (let k = 0; k < runs; k++) {
      const seed = choose(seen, random)
      seen = openRun(seen, seed)
      const levels = stagesOf(seed)
      for (const level of levels) seen = remember(seen, sight(level))
      const rooms = levels.map(placeKey).filter((key) => key[0] === 'r')
      if (k >= 8) {
        const last = new Set(past.slice(-5).flat())
        sum += rooms.filter((key) => last.has(key)).length / rooms.length
        n++
      }
      past.push(rooms)
    }
  }
  return sum / n
}

test('a new run brings back few of the places of the last five', () => {
  const picked = share((seen, random) => freshSeed(seen, random, { limit: Infinity }))
  const dealt = share((seen, random) => Math.floor(random() * 0x7fffffff) || 1)
  console.log('# places of the last five: picked', picked.toFixed(3), 'dealt', dealt.toFixed(3))
  assert.ok(picked < 0.2, 'picked ' + picked)
  assert.ok(dealt > 0.3, 'dealt ' + dealt)
})

test('the choice follows the random it is given, and never takes a recent seed', () => {
  const history = openRun(remember(openRun([], 5), sight(stagesOf(5)[0])), 7)
  const pick = () => freshSeed(history, rng(3), { limit: Infinity })
  assert.equal(pick(), pick())
  const first = Math.floor(rng(3)() * 0x7fffffff)
  assert.equal(freshSeed([], rng(3)), first, 'nothing seen: one random seed')
  assert.notEqual(freshSeed(['#' + first], rng(3)), first)
  assert.ok(![1, 5].includes(freshSeed(['#1', '#5', 'r1'], () => 0, { tries: 3 })))
})

test('a damaged memory is read as far as it can be, and old saves load', () => {
  for (const raw of [undefined, null, 'r1', 7, {}]) {
    assert.deepEqual(readSeen(raw), [])
    assert.ok(freshSeed(raw, rng()) > 0)
  }
  const bad = [null, 7, {}, '#x', 'nonsense', '<b>', 'r1', '#9', 'w13']
  assert.deepEqual(readSeen(bad), ['r1', '#9', 'w13'])
  assert.ok(freshSeed(bad, rng()) > 0)
  // A save from before runs were marked.
  assert.deepEqual(career({ seed: 3, seen: ['r1', 'l:12', 't:squat'] }).seen, ['r1', 'l:12', 't:squat'])
  assert.deepEqual(career({ seed: 3 }).seen, [])
})

test('the memory holds the stages played, run by run, and stays small', () => {
  const data = career({})
  for (let k = 0; k < 20; k++) {
    resetRun(data)
    assert.equal(data.seen.at(-1), '#' + data.seed, 'dealt, not yet seen')
    for (const level of stagesOf(data.seed, 3)) rememberStage(data, level, level.toiletId)
  }
  assert.equal(data.seen.filter((key) => key[0] === '#').length, RUNS_KEPT + 1)
  for (let i = 0; i < 100; i++) rememberStage(data, levelAt(i, data.seed, 'en', ERAS_ORDER), 'classic')
  for (const kind of [/^[rw]/, /^l:/, /^[tf]:/, /^c:/]) assert.ok(data.seen.filter((key) => kind.test(key)).length <= SEEN_KEPT)
  assert.deepEqual(career(JSON.parse(JSON.stringify(data))).seen, data.seen)
})
