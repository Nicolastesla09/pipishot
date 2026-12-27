import test from 'node:test'
import assert from 'node:assert/strict'
import { hauntAt, haunts, HAUNT_ROUND, LUNGES } from '../src/haunt.js'

const horror = { mood: 'horror', x: 6.4, room: 7 }
// What she does over `seconds`, as the list of her appearances.
const shows = (level, motion = true, seconds = HAUNT_ROUND * 6) => {
  const out = []
  for (let t = 0; t < seconds; t += 0.05) {
    const h = hauntAt(level, t, motion)
    if (h && out.at(-1)?.start !== h.start) out.push(h)
  }
  return out
}

test('she comes far, then near, then at the screen, round after round', () => {
  for (const level of [horror, { haunted: true, x: 5, room: 2 }, { ghost: { seed: 3 }, x: 5, room: 2 }]) {
    const first = shows(level, true, HAUNT_ROUND)
    assert.deepEqual(first.map((h) => h.phase), ['far', 'near', 'lunge'])
    for (let i = 1; i < first.length; i++) assert.ok(first[i].start > first[i - 1].start)
    assert.ok(first.every((h) => h.side === first[0].side && h.k >= 0 && h.k < 0.1))
  }
})

test('at most two lunges a stage, and none with reduced motion', () => {
  assert.equal(shows(horror).filter((h) => h.phase === 'lunge').length, LUNGES)
  assert.equal(LUNGES, 2)
  const still = shows(horror, false)
  assert.ok(still.length)
  assert.ok(still.every((h) => h.phase !== 'lunge'))
})

test('never in the men\'s room, at 3 AM, with the snake or in another mood', () => {
  assert.equal(haunts({ ...horror, fixed: true }), true)
  for (const level of [{ ...horror, urinal: true }, { ...horror, silent: true }, { ...horror, snake: true }, { ...horror, mood: 'sad' }, null]) {
    assert.equal(haunts(level), false)
    assert.equal(shows(level).length, 0)
  }
})
