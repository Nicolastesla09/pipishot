// Crossing Streams: fair on both sides, the same every time, and cheap however much water is in the air.
import test from 'node:test'
import assert from 'node:assert/strict'
import { DROPS, Duel, FIELD, KEYS, lidAt, matchOf, REACH, ROUND_TIME, ROUNDS, winnerOf } from '../src/duel.js'
import { STEP } from '../src/physics.js'

const { up, down, more, less, fire } = KEYS
// A script: [from step, keys] in order.
const at = (script, step) => script.reduce((keys, [from, held]) => (from <= step ? held : keys), 0)
function run(a, b, round = 0, each) {
  const d = new Duel(round)
  while (!d.over) {
    d.press(0, at(a, d.steps))
    d.press(1, at(b, d.steps))
    d.step()
    each?.(d)
  }
  return d
}
const facts = (s) => ({ scored: s.scored, left: s.left, clashed: s.clashed, hits: s.hits, angle: s.angle, power: s.power })
// Restless hands, the same each time.
const hands = (seed) => {
  let x = seed
  const next = () => (x = (x * 16807) % 2147483647)
  return Array.from({ length: 60 }, (_, i) => [i * 50 + (next() % 30), [up, down, more, less, 0, 0][next() % 6] + (next() % 5 ? fire : 0)])
}

test('the same keys score the same on either side, in every round', () => {
  let clashes = 0
  for (let round = 0; round < ROUNDS.length; round++)
    for (let seed = 1; seed <= 6; seed++) {
      const [a, b] = [hands(seed * 77), hands(seed * 991)]
      const one = run(a, b, round),
        two = run(b, a, round)
      assert.deepEqual(facts(one.sides[0]), facts(two.sides[1]), round + '/' + seed)
      assert.deepEqual(facts(one.sides[1]), facts(two.sides[0]), round + '/' + seed)
      assert.equal(one.steps, two.steps)
      const w = winnerOf(one)
      assert.equal(winnerOf(two), w < 0 ? -1 : 1 - w)
      clashes += one.sides[0].clashed
    }
  assert.ok(clashes > 500, 'the streams did meet: ' + clashes)
  const same = run(hands(5), hands(5), 1)
  assert.equal(winnerOf(same), -1, 'the same hands on both sides draw')
})

test('drop by drop the two halves of the room mirror each other', () => {
  const [a, b] = [hands(41), hands(4321)]
  const one = new Duel(2),
    two = new Duel(2)
  for (let i = 0; i < 1500; i++) {
    one.press(0, at(a, i)), one.press(1, at(b, i))
    two.press(0, at(b, i)), two.press(1, at(a, i))
    one.step(), two.step()
    const list = (drops, sign) => drops.map((d) => [d.n, sign * d.x + 0, d.y, d.clashed])
    assert.deepEqual(list(one.drops[0], 1), list(two.drops[1], -1))
    assert.deepEqual(list(one.drops[1], 1), list(two.drops[0], -1))
  }
})

test('a lone stream scores; one that is met is knocked away, and both pay', () => {
  const steady = [[0, fire]]
  const alone = run(steady, [])
  assert.equal(alone.sides[0].clashed, 0)
  assert.ok(alone.sides[0].scored > DROPS * 0.3, 'the first aim is a fair one: ' + alone.sides[0].scored)
  // The other one aims lower and pushes: the streams meet in the air.
  const met = run(steady, [[0, down + more], [30, fire]])
  assert.ok(met.sides[0].clashed > 200, String(met.sides[0].clashed))
  assert.ok(met.sides[0].scored < alone.sides[0].scored * 0.6, met.sides[0].scored + ' of ' + alone.sides[0].scored)
})

test('water is never made or lost, and a round always ends', () => {
  for (let round = 0; round < ROUNDS.length; round++) {
    const seen = [0, 0]
    const d = run(hands(9), hands(99), round, (d) => {
      for (const e of d.events) if (e.side) seen[e.side < 0 ? 0 : 1]++
    })
    d.sides.forEach((s, i) => {
      assert.equal(s.fired + s.left, DROPS)
      assert.equal(seen[i] + d.drops[i].length, s.fired)
      assert.ok(s.scored <= s.fired)
    })
    assert.ok(d.time <= ROUND_TIME + STEP)
  }
  const idle = run([], [])
  assert.ok(Math.abs(idle.time - ROUND_TIME) < 2 * STEP)
  assert.equal(winnerOf(idle), -1)
})

test('the grid finds the pairs a full search would, for a small part of the work', () => {
  const d = new Duel(0)
  let looked = 0,
    all = 0
  for (let i = 0; i < 1200; i++) {
    d.press(0, fire)
    d.press(1, fire)
    // What a full search would find just before the next collision step.
    d.step()
    looked += d.pairs
    all += d.drops[0].length * d.drops[1].length
    for (const a of d.drops[0]) for (const b of d.drops[1])
      if (!a.clashed && !b.clashed && Math.hypot(a.x - b.x, a.y - b.y) < REACH)
        assert.ok((a.vx - b.vx) * (b.x - a.x) + (a.vy - b.vy) * (b.y - a.y) <= 1e-9, 'only drops moving apart are left alone')
  }
  assert.ok(looked * 20 < all, looked + ' of ' + all)
})

test('the lid gives warning, shuts for both, and lets nothing in', () => {
  const rule = ROUNDS[1]
  assert.deepEqual(lidAt(rule, 1), { shut: false, warn: 0 })
  assert.ok(lidAt(rule, 3).warn > 0.3)
  assert.equal(lidAt(rule, 4).shut, true)
  assert.equal(lidAt(ROUNDS[0], 4).shut, false)
  const steady = [[0, fire]]
  run(steady, [], 1, (d) => {
    if (lidAt(rule, d.time).shut) assert.ok(!d.events.some((e) => e.type === 'in'))
  })
  assert.ok(FIELD.half < FIELD.x)
})

test('a match is three rounds or two won', () => {
  assert.deepEqual(matchOf([]), { wins: [0, 0], done: false, winner: -1 })
  assert.deepEqual(matchOf([0]), { wins: [1, 0], done: false, winner: -1 })
  assert.deepEqual(matchOf([1, 1]), { wins: [0, 2], done: true, winner: 1 })
  assert.deepEqual(matchOf([0, 1, -1]), { wins: [1, 1], done: true, winner: -1 })
  assert.deepEqual(matchOf([-1, -1, 0]), { wins: [1, 0], done: true, winner: 0 })
})

test('duel enforces main-game burst lock, bladder curve, drag, anti-probe shifts, rim leak, and self-hits', async () => {
  const { MIN_BURST, MAX_LEAKS, bladderPressure } = await import('../src/physics.js')
  const { staminaOf, speedOf, MAX_SHIFTS } = await import('../src/duel.js')
  // MIN_BURST = 10 burst lock commits 10 drops from a single-tick tap
  const tap = new Duel(0)
  tap.press(0, fire)
  tap.step()
  tap.press(0, 0)
  for (let i = 0; i < 40; i++) tap.step()
  assert.equal(tap.sides[0].fired, MIN_BURST)
  assert.equal(tap.sides[0].bursts, 1)
  // Bladder pressure matches main game and slows down near empty
  assert.equal(staminaOf(DROPS), bladderPressure(0, DROPS))
  assert.equal(staminaOf(Math.floor(DROPS * 0.1)), bladderPressure(DROPS - Math.floor(DROPS * 0.1), DROPS))
  assert.ok(speedOf(44, 50) < speedOf(44, DROPS) * 0.75)
  // Terminal sputter increases cooldown when tank is low
  const low = new Duel(0)
  low.sides[0].left = Math.floor(DROPS * 0.05)
  low.press(0, fire)
  low.step()
  assert.ok(low.sides[0].cooldown >= 4, 'cooldown ' + low.sides[0].cooldown)
  // Anti-probe wind shift fires symmetrically on bursts 3 and 6 only (capped at MAX_SHIFTS = 2)
  const probe = new Duel(0)
  for (let b = 0; b < 7; b++) {
    probe.press(0, fire), probe.press(1, fire)
    probe.step()
    probe.press(0, 0), probe.press(1, 0)
    for (let i = 0; i < 25; i++) probe.step()
    if (b === 1) assert.equal(probe.sides[0].shifts, 0)
    if (b === 2) assert.equal(probe.sides[0].shifts, 1)
  }
  assert.equal(probe.sides[0].shifts, MAX_SHIFTS)
  assert.equal(probe.sides[1].shifts, MAX_SHIFTS)
  assert.equal(probe.sides[0].probed, true)
  assert.equal(probe.sides[0].windShift, probe.sides[1].windShift)
  // Air drag via integrate slows horizontal speed over flight
  const air = new Duel(0)
  air.press(0, fire)
  air.step()
  const vx0 = air.drops[0][0].vx
  for (let i = 0; i < 30; i++) air.step()
  assert.ok(air.drops[0][0].vx < vx0, 'horizontal drag slowed drop')
  // Rim leaks stay capped at MAX_LEAKS
  const rim = new Duel(0)
  let leaks = 0
  for (let n = 0; n < 400; n++) {
    if (rim.rimLeak({ n, burst: 1, vy: -4, vx: 1 }, rim.sides[0], -0.45)) {
      leaks++
      rim.sides[0].leaks++
    }
  }
  assert.ok(leaks > 0 && leaks <= MAX_LEAKS, 'leaks ' + leaks)
  // Aiming high/backwards triggers self-hit, flail reaction, and wet stain
  const self = new Duel(0)
  self.sides[0].angle = 115
  self.sides[0].power = 18
  self.press(0, fire)
  for (let i = 0; i < 240; i++) self.step()
  assert.ok(self.sides[0].selfHits > 0, 'selfHits ' + self.sides[0].selfHits)
  assert.ok(self.sides[0].reaction > 0)
  assert.ok(self.sides[0].stains.length > 0)
  // halt() stops an active burst lock immediately
  const h = new Duel(0)
  h.press(0, fire)
  h.step()
  h.press(0, 0)
  h.halt()
  for (let i = 0; i < 30; i++) h.step()
  assert.equal(h.sides[0].fired, 1)
})

test('a highlight reproduces both sides and a pause without changing the match', async () => {
  const { DuelTape } = await import('../src/duel.js')
  const game = new Duel(0)
  const tape = new DuelTape()
  while (!game.over) {
    if (game.steps === 450) { tape.cut(); game.halt() }
    tape.record(game, KEYS.fire, KEYS.fire | (game.steps < 40 ? KEYS.up : 0))
  }
  const copy = tape.replay(0)
  assert.equal(copy.steps, tape.end - 360)
  const final = structuredClone(game.sides)
  while (copy.steps < game.steps) tape.advance(copy)
  assert.deepEqual(copy.sides, final)
  assert.deepEqual(game.sides, final)
})
