import test from 'node:test'
import assert from 'node:assert/strict'
import { levelAt, TOTAL_LEVELS, LOCATIONS, WEATHER_KINDS, shuffleOrder, campaignSlot, randomGoals, calmGoalBonus,
  BOSS_ROOMS, BOSS_STAGES, RESTROOM_STAGES, OFFICE_ROOMS, GENTLE_SLOTS, EARLY_STAGES, BOSS_TIME_LIMIT, MAX_BOSS_LEVEL, FULL_CAMPAIGN_ORDER } from '../src/levels.js'
import { bossSchedule } from '../src/boss.js'
import { ROOM_NAMES, roomName } from '../src/i18n.js'
import { bumperSegments } from '../src/physics.js'

const TIERS = [
  [1, 10],
  [11, 20],
  [21, 30],
  [31, 42],
]
const plain = () => Array.from({ length: TOTAL_LEVELS }, (_, i) => levelAt(i))
const kindsOf = (l) => {
  const k = new Set((l.bumpers || []).map((b) => b.kind))
  if (l.wall) k.add('wall')
  if (l.lift) k.add('lift')
  if (l.move) k.add('move')
  if (l.rope) k.add('rope')
  return k
}

test('the base campaign has 43 stages, and the game has 92 rooms with 92 names in English and Spanish', () => {
  assert.equal(TOTAL_LEVELS, 43)
  assert.equal(LOCATIONS.length, 92)
  assert.equal(ROOM_NAMES.es.length, 92)
  assert.equal(new Set(ROOM_NAMES.en).size, 92)
  assert.equal(new Set(ROOM_NAMES.es).size, 92)
  for (const name of ['Circus Big Top', 'Rooftop at Night', 'Subway Station', 'Spaceship Lab', 'Ice Cave', 'Jungle Temple', 'Ship Deck in a Storm', 'Neon Arcade', 'Factory Floor', 'Moon Base'])
    assert.ok(ROOM_NAMES.en.includes(name), name)
  assert.equal(roomName(13, 'es'), ROOM_NAMES.es[13])
})

test('stages cover every room, climate and obstacle kind, with at least five tightropes', () => {
  // Boss stages are the calm, bare restroom: variety is counted over the others. The men's-room visits
  // hide seven slots of any one order, so the curated set is gathered over many shuffles.
  const seen = new Map()
  for (let seed = 0; seed < 100; seed++)
    for (let i = 0; i < TOTAL_LEVELS; i++) {
      const l = levelAt(i, seed, 'en', FULL_CAMPAIGN_ORDER)
      if (!l.boss) seen.set(campaignSlot(i, seed, FULL_CAMPAIGN_ORDER), l)
    }
  const levels = [...seen.values()]
  const rooms = new Map()
  const weathers = new Map()
  const kinds = new Map()
  for (const l of levels) {
    rooms.set(l.room, (rooms.get(l.room) || 0) + 1)
    weathers.set(l.weather, (weathers.get(l.weather) || 0) + 1)
    for (const k of kindsOf(l)) kinds.set(k, (kinds.get(k) || 0) + 1)
  }
  // Every room outside the boss rooms hosts exactly one curated stage.
  assert.equal(rooms.size, TOTAL_LEVELS - BOSS_STAGES.length)
  for (const [room, n] of rooms) assert.equal(n, 1, `room ${room} appears ${n} times`)
  assert.equal(weathers.size, WEATHER_KINDS.length)
  assert.equal(WEATHER_KINDS.length, 11)
  for (const [w, n] of weathers) assert.ok(n >= 1, `${w} appears ${n} times`)
  for (const kind of ['ceiling', 'backwall', 'cushion', 'wall', 'lift', 'move', 'pendulum', 'fan', 'slider', 'pad', 'rope'])
    assert.ok((kinds.get(kind) || 0) >= 2, `${kind} appears ${kinds.get(kind) || 0} times`)
  const ropes = levels.filter((l) => l.rope)
  assert.ok(ropes.length >= 5)
  assert.ok([10, 27].every(room => ropes.some(l => l.room === room)), 'both circus rooms host tightropes')
  assert.ok(ropes.some((l) => l.room === 32), 'and a wire hangs over the canyon')
  assert.ok(ropes.some((l) => l.room === 28), 'a tower wire')
})

test('every stage is distinct and theme pairings hold', () => {
  const levels = plain()
  const sig = levels.filter((_, i) => !RESTROOM_STAGES.includes(i)).map((l) => JSON.stringify([l.room, l.weather, [...kindsOf(l)].sort(), l.bumpers?.length || 0]))
  assert.equal(new Set(sig).size, sig.length, 'no two stages share room + weather + obstacle set')
  for (const l of levels.filter((l) => !l.boss)) {
    if (l.room === 13 || l.room === 19) {
      assert.equal(l.weather, 'lowgrav', 'space and the moon are low gravity')
      assert.equal(l.space, true)
    }
    if (l.room === 14) assert.ok(['snow', 'cold'].includes(l.weather), 'ice cave is snowy or cold')
    if (l.room === 16) assert.equal(l.weather, 'storm')
    if (l.room === 15) assert.ok(['humid', 'rain'].includes(l.weather))
    if (![13, 19, 34, 36].includes(l.room)) assert.ok(!l.space)
  }
  const rooms = levels.map((l) => l.room)
  for (let i = 1; i < rooms.length; i++) {
    assert.notEqual(levels[i].room, levels[i - 1].room, 'room repeat in plain order at ' + i)
    if (!levels[i].boss && !levels[i - 1].boss) assert.notEqual(levels[i].weather, levels[i - 1].weather, 'climate repeat in plain order at ' + i)
  }
})

const MOVING = ['pendulum', 'fan', 'slider']
function pointSeg(px, py, s) {
  const dx = s.x2 - s.x1,
    dy = s.y2 - s.y1
  const t = Math.max(0, Math.min(1, ((px - s.x1) * dx + (py - s.y1) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(px - (s.x1 + t * dx), py - (s.y1 + t * dy))
}
function segDistance(a, b) {
  const cross = (ax, ay, bx, by) => ax * by - ay * bx
  const d1 = cross(a.x2 - a.x1, a.y2 - a.y1, b.x1 - a.x1, b.y1 - a.y1),
    d2 = cross(a.x2 - a.x1, a.y2 - a.y1, b.x2 - a.x1, b.y2 - a.y1),
    d3 = cross(b.x2 - b.x1, b.y2 - b.y1, a.x1 - b.x1, a.y1 - b.y1),
    d4 = cross(b.x2 - b.x1, b.y2 - b.y1, a.x2 - b.x1, a.y2 - b.y1)
  if (d1 * d2 < 0 && d3 * d4 < 0) return 0
  return Math.min(pointSeg(a.x1, a.y1, b), pointSeg(a.x2, a.y2, b), pointSeg(b.x1, b.y1, a), pointSeg(b.x2, b.y2, a))
}

test('obstacle geometry stays inside the playfield and moving parts never touch anything else', () => {
  for (const [i, l] of plain().entries()) {
    if (!l.boss) assert.ok(l.x >= 8.9 && l.x <= 9.6, `bowl x ${l.x} at ${i}`)
    if (l.wall) assert.ok(l.wall[0] > 5.5 && l.wall[0] < 6.3 && l.wall[1] > 1.5 && l.wall[1] < 3, `wall at ${i}`)
    if (l.rope) {
      assert.ok(l.rope.y >= 1.6 && l.rope.y <= 2.6 && l.rope.sway > 0 && l.rope.rate > 0, `rope at ${i}`)
      // A wire stage keeps the sky clear: no ceilings, no swinging parts.
      assert.equal(l.bumpers, undefined, `rope stage ${i} has no bumpers`)
    }
    const ceiling = (l.bumpers || []).find((b) => b.kind === 'ceiling')
    for (const m of (l.bumpers || []).filter((b) => MOVING.includes(b.kind))) {
      if (m.kind === 'pendulum') assert.ok(!ceiling || Math.abs(ceiling.y1 - m.py) < 0.01, `pendulum hangs from the ceiling at ${i}`)
      if (m.kind === 'fan' && ceiling) assert.ok(m.cy + m.r <= ceiling.y1 - 0.19, `fan clears the ceiling at ${i}`)
    }
    // Sample 30 s of motion: a part of one obstacle may not come within 6 cm of another obstacle
    // (static parts of different obstacles may meet in a corner, e.g. a cushion on the back wall).
    const parts = (l.bumpers || []).map((b, k) => ({ b, k }))
    if (l.wall) {
      const [mid, top] = l.wall
      parts.push({ b: { kind: 'wall' }, k: 'wall', segs: [{ x1: mid - 0.24, y1: 0, x2: mid - 0.24, y2: top }, { x1: mid - 0.24, y1: top, x2: mid + 0.24, y2: top }, { x1: mid + 0.24, y1: top, x2: mid + 0.24, y2: 0 }] })
    }
    for (let t = 0; t < 30; t += 0.04) {
      const sets = parts.map((p) => ({ ...p, segs: p.segs || bumperSegments(p.b, t).map((s) => ({ ...s })) }))
      for (let a = 0; a < sets.length; a++) {
        for (let b = a + 1; b < sets.length; b++) {
          if (!MOVING.includes(sets[a].b.kind) && !MOVING.includes(sets[b].b.kind)) continue
          const kinds = [sets[a].b.kind, sets[b].b.kind].sort().join('+')
          if (kinds === 'ceiling+pendulum') continue // the chain is anchored on the ceiling
          for (const sa of sets[a].segs) {
            for (const sb of sets[b].segs) {
              assert.ok(segDistance(sa, sb) > 0.06, `${sets[a].b.kind} touches ${sets[b].b.kind} at stage ${i}, t=${t.toFixed(2)}`)
            }
          }
        }
      }
    }
  }
})

test('stage 0 is the fixed calm tutorial with no calm bonus, and goals ramp inside 56-66', () => {
  for (const seed of [0, 1, 7, 99, 123456]) {
    const l = levelAt(0, seed)
    assert.equal(l.room, 0)
    assert.equal(l.weather, 'calm')
    assert.equal(l.bumpers, undefined)
    assert.equal(l.rope, undefined)
    assert.equal(l.wall, undefined)
    assert.deepEqual(l.goals, randomGoals(0, seed), `calm tutorial goals ${l.goals}`)
  }
  for (let i = 0; i < 150; i++) {
    const [a, b, c] = randomGoals(i, 5)
    assert.ok(a >= 56 && a <= 66 && b === Math.min(88, a + 14) && c === Math.min(96, a + 24))
  }
})

test('shuffle is a permutation inside each tier and varies across seeds', () => {
  const seen = new Set()
  for (let seed = 1; seed <= 60; seed++) {
    const order = shuffleOrder(seed)
    assert.equal(order.length, TOTAL_LEVELS)
    assert.equal(order[0], 0, 'tutorial stays first')
    // Outside the boss stages (which hold the boss-room slots) the tiers never mix.
    const tiers = order.filter((_, i) => !BOSS_STAGES.includes(i)).slice(1)
      .map((slot) => TIERS.findIndex(([a, b]) => slot >= a && slot <= b))
    assert.deepEqual(tiers, [...tiers].sort(), `seed ${seed} mixes tiers`)
    assert.deepEqual([...order].sort((x, y) => x - y), [...Array(TOTAL_LEVELS).keys()])
    seen.add(order.join(','))
  }
  assert.ok(seen.size >= 55, `only ${seen.size} distinct shuffles in 60 seeds`)
  // The slot a seed serves is exactly the shuffled stage, and difficulty (guide) still ramps by slot.
  for (const seed of [3, 11]) {
    const order = shuffleOrder(seed)
    for (let i = 1; i < TOTAL_LEVELS; i++) {
      assert.equal(campaignSlot(i, seed), order[i])
      // A boss stage draws a shorter guide, like any life-size stage.
      const before = levelAt(i - 1, seed).boss ? i - 2 : i - 1
      if (!levelAt(i, seed).boss) assert.ok(levelAt(i, seed).guide < levelAt(before, seed).guide)
    }
  }
  assert.equal(campaignSlot(1, 0), 1)
})

test('no two consecutive stages share a room or a climate, for 200 random seeds and into endless', () => {
  let seed = 20240607
  for (let n = 0; n < 200; n++) {
    seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff || 1
    let prev = levelAt(0, seed)
    for (let i = 1; i < 120; i++) {
      const l = levelAt(i, seed)
      assert.notEqual(l.room, prev.room, `room repeat at stage ${i} seed ${seed}`)
      if (!l.boss && !prev.boss) assert.notEqual(l.weather, prev.weather, `climate repeat at stage ${i} seed ${seed}`)
      prev = l
    }
  }
})

test('retrying a stage with the same seed returns the identical stage', () => {
  for (const seed of [0, 5, 424242]) {
    for (const i of [0, 1, 12, 25, 39, 42, 43, 44, 77, 150]) {
      assert.deepEqual(levelAt(i, seed), levelAt(i, seed))
      assert.deepEqual(levelAt(i, seed, 'es').bumpers, levelAt(i, seed, 'en').bumpers)
    }
  }
  assert.notDeepEqual(
    [1, 2, 3, 4, 5, 6].map((i) => levelAt(i, 1).room),
    [1, 2, 3, 4, 5, 6].map((i) => levelAt(i, 2).room),
  )
})

test('endless stages use the original room pool and climate, mix static and moving obstacles, and stay in bounds', () => {
  const rooms = new Set()
  const weathers = new Set()
  const kinds = new Set()
  let ropes = 0
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    for (let i = TOTAL_LEVELS; i < 243; i++) {
      const l = levelAt(i, seed)
      rooms.add(l.room)
      weathers.add(l.weather)
      for (const k of kindsOf(l)) kinds.add(k)
      if (l.rope) {
        ropes++
        assert.ok([8, 10, 11, 15].includes(l.room), 'wires hang where wires make sense')
      }
      assert.ok(l.boss ? BOSS_ROOMS.has(l.room) : (l.room >= 0 && l.room < 20) || (l.room >= 40 && l.room <= 42))
      if (!l.boss) assert.ok(l.x > 8.7 && l.x < 9.8)
      assert.ok(l.goals[0] >= 63 && l.goals[0] <= 80)
      if (l.weather === 'lowgrav') assert.ok(Math.abs(l.wind) <= 6)
    }
  }
  assert.ok([...Array(20).keys(), 40, 41, 42].every((r) => rooms.has(r)))
  assert.equal(weathers.size, 11)
  for (const k of ['ceiling', 'backwall', 'cushion', 'wall', 'lift', 'move', 'pendulum', 'fan', 'slider', 'pad', 'rope']) assert.ok(kinds.has(k), k)
  assert.ok(ropes > 10)
})

test('full campaign opens in any gentle room across seeds', () => {
  const firstRooms = new Set()
  const challenges = new Set()
  for (let seed = 0; seed < 1024; seed++) {
    const levels = Array.from({ length: TOTAL_LEVELS }, (_, i) => levelAt(i, seed, 'en', 2))
    const own = levels.filter((_, i) => !RESTROOM_STAGES.includes(i))
    assert.equal(new Set(own.map(l => l.room)).size, own.length)
    assert.equal(levels.filter(l => l.boss && l.timeLimit === 25).length, 14)
    assert.ok(levels.some(l => l.dog && l.timeLimit === 25))
    assert.ok(levels.every(l => !((l.dog || l.boss) && l.drunk) && !(l.dog && l.boss)))
    const first = levels[0]
    assert.deepEqual(first, levelAt(0, seed, 'en', 2))
    firstRooms.add(first.room)
    if (first.dog) challenges.add('dog')
    if (first.boss) challenges.add('boss')
    if (first.drunk) challenges.add('drunk')
    assert.deepEqual(levelAt(TOTAL_LEVELS, seed, 'en', 2), levelAt(TOTAL_LEVELS, seed), 'endless order stays compatible')
  }
  assert.equal(firstRooms.size, GENTLE_SLOTS.size)
  assert.deepEqual(challenges, new Set())
})

// Every campaign stage played in the men's room: the seven bosses and the seven extra visits.
const MENS_ROOMS = [...BOSS_STAGES, ...RESTROOM_STAGES].sort((a, b) => a - b)

test('boss stages: stage 3 first, seven in the campaign plus seven visits between, never adjacent, on every seed and order', () => {
  assert.deepEqual(RESTROOM_STAGES, [4, 10, 16, 22, 28, 34, 40])
  MENS_ROOMS.slice(1).forEach((s, i) => assert.ok(s - MENS_ROOMS[i] >= 2 && s - MENS_ROOMS[i] <= 4))
  assert.equal(BOSS_STAGES[0], 2)
  assert.ok(BOSS_STAGES[1] >= 5 && BOSS_STAGES[1] <= 7, 'second boss at stage 6-8')
  BOSS_STAGES.slice(1).forEach((s, i) => assert.ok(s - BOSS_STAGES[i] >= 5 && s - BOSS_STAGES[i] <= 7))
  for (const orderVersion of [1, FULL_CAMPAIGN_ORDER]) {
    const variants = new Set()
    const firstRooms = new Set()
    for (let seed = 0; seed < 500; seed++) {
      const levels = Array.from({ length: TOTAL_LEVELS }, (_, i) => levelAt(i, seed, 'en', orderVersion))
      const bosses = levels.flatMap((l, i) => (l.boss ? [i] : []))
      assert.deepEqual(bosses, MENS_ROOMS, `seed ${seed} order ${orderVersion}`)
      // The extra visits go back to an office; every other stage has a room of its own.
      const own = levels.filter((_, i) => !RESTROOM_STAGES.includes(i))
      assert.equal(new Set(own.map((l) => l.room)).size, own.length)
      RESTROOM_STAGES.forEach((i, k) => {
        const l = levels[i]
        assert.ok(OFFICE_ROOMS.includes(l.room), `seed ${seed} stage ${i + 1}`)
        assert.equal(l.timeLimit, BOSS_TIME_LIMIT)
        assert.ok(!l.dog && !l.pest && !l.drunk)
        assert.deepEqual(l.boss, { variant: (k + 1) % 3, level: levels[BOSS_STAGES[k]].boss.level })
      })
      BOSS_STAGES.forEach((i, k) => {
        const l = levels[i]
        assert.ok(BOSS_ROOMS.has(l.room))
        assert.equal(l.timeLimit, BOSS_TIME_LIMIT)
        assert.ok(!l.dog && !l.pest && !l.drunk)
        assert.equal(calmGoalBonus(l), 0)
        assert.deepEqual(l.boss, { variant: k % 3, level: Math.min(MAX_BOSS_LEVEL, k + 1) })
        variants.add(l.boss.variant)
      })
      const first = levels[2]
      assert.ok(OFFICE_ROOMS.includes(first.room), 'the first boss is met in an office')
      assert.ok(!first.bumpers && !first.wall && !first.rope && !first.move && !first.wind && first.weather === 'calm')
      assert.ok(first.goals[0] <= 62)
      firstRooms.add(first.room)
      // Neighbouring stages never share a room or climate (the layouts are fixed, the order works around them).
      for (let i = 1; i < TOTAL_LEVELS; i++) {
        assert.notEqual(levels[i].room, levels[i - 1].room)
        if (!levels[i].boss && !levels[i - 1].boss) assert.notEqual(levels[i].weather, levels[i - 1].weather, `climate repeat, seed ${seed} order ${orderVersion} stage ${i}`)
      }
    }
    assert.equal(variants.size, 3)
    assert.equal(firstRooms.size, OFFICE_ROOMS.length)
  }
})

test('endless brings a boss about every third stage, deterministically, never two in a row', () => {
  for (let seed = 0; seed < 500; seed++) {
    const at = []
    for (let i = TOTAL_LEVELS; i < 163; i++) {
      const l = levelAt(i, seed)
      if (!l.boss) continue
      at.push(i)
      assert.ok(BOSS_ROOMS.has(l.room))
      assert.equal(l.timeLimit, BOSS_TIME_LIMIT)
      assert.ok(!l.dog && !l.pest && !l.drunk)
      assert.equal(l.boss.level, MAX_BOSS_LEVEL)
    }
    assert.ok(at[0] >= 46 && at[0] <= 47, `first endless boss at ${at[0]}`)
    for (let k = 1; k < at.length; k++) assert.ok(at[k] - at[k - 1] >= 2 && at[k] - at[k - 1] <= 4, `gap ${at[k - 1]}-${at[k]}`)
    assert.ok(at.length >= 39 && at.length <= 40, `${at.length} bosses in 120 endless stages`)
  }
  assert.deepEqual(levelAt(at43(), 9), levelAt(at43(), 9))
})
const at43 = () => [46, 47].find((i) => levelAt(i, 9).boss)

test('later bosses glance longer and more often but always leave most of the clock', () => {
  for (const variant of [0, 1, 2]) {
    let prev = 0
    for (let level = 1; level <= MAX_BOSS_LEVEL; level++) {
      const list = bossSchedule({ variant, level }).sort((a, b) => a[0] - b[0])
      for (let i = 0; i < list.length; i++) {
        assert.ok(list[i][1] <= BOSS_TIME_LIMIT && (!i || list[i][0] - list[i - 1][1] > 0.35), 'glances never merge')
      }
      const blocked = list.reduce((sum, [a, b]) => sum + b - a, 0)
      assert.ok(blocked > prev && blocked < BOSS_TIME_LIMIT * 0.4, `variant ${variant} level ${level}: ${blocked}s`)
      prev = blocked
    }
  }
})

test('stages before the first boss are gentle and stages 4-7 stay easy or medium, on every seed and order', () => {
  assert.ok(GENTLE_SLOTS.size >= 6 && [...GENTLE_SLOTS].every((slot) => slot <= 10))
  for (const orderVersion of [1, FULL_CAMPAIGN_ORDER]) {
    for (let seed = 0; seed < 500; seed++) {
      for (let i = 0; i < EARLY_STAGES; i++) {
        if (BOSS_STAGES.includes(i)) continue
        const slot = campaignSlot(i, seed, orderVersion)
        const l = levelAt(i, seed, 'en', orderVersion)
        const at = `seed ${seed} order ${orderVersion} stage ${i + 1} slot ${slot}`
        assert.ok(slot <= 20, at)
        if (i >= BOSS_STAGES[0]) continue
        assert.ok(GENTLE_SLOTS.has(slot) && slot <= 10, at)
        assert.ok(!l.rope && !l.move && !['storm', 'sandstorm'].includes(l.weather), at)
        assert.ok(!(l.bumpers || []).some((b) => ['pendulum', 'fan', 'slider'].includes(b.kind)), at)
        assert.ok(!l.dog && !l.pest && !l.drunk && !l.timeLimit, at)
      }
    }
  }
})

test('stages 1-6 never ask more than 60% for the first star; the calm bonus phases in until stage 16', () => {
  for (const orderVersion of [1, FULL_CAMPAIGN_ORDER]) {
    for (let seed = 0; seed < 500; seed++) {
      for (let i = 0; i < TOTAL_LEVELS + 5; i++) {
        const l = levelAt(i, seed, 'en', orderVersion)
        const at = `seed ${seed} order ${orderVersion} stage ${i + 1}: ${l.goals[0]}%`
        const base = randomGoals(i, seed)[0]
        const share = Math.min(1, Math.max(0, (i - 5) / 10))
        const bonus = Math.round(calmGoalBonus(l) * share)
        assert.equal(l.goals[0], bonus ? Math.min(80, base + bonus) : base, at)
        if (i < 6) assert.ok(l.goals[0] <= 60, at)
      }
    }
  }
})

test('men\'s-room visits change no other stage, and every campaign keeps at least one dog', () => {
  for (const orderVersion of [1, FULL_CAMPAIGN_ORDER]) {
    for (let seed = 0; seed < 5000; seed++) {
      let dogs = 0
      for (let i = 0; i < TOTAL_LEVELS; i++) {
        if (BOSS_STAGES.includes(i)) continue
        const l = levelAt(i, seed, 'en', orderVersion)
        if (l.dog) dogs++
        if (RESTROOM_STAGES.includes(i)) assert.ok(!l.dog && l.boss, `seed ${seed} stage ${i + 1}`)
      }
      assert.ok(dogs > 0, `no dog: seed ${seed} order ${orderVersion}`)
    }
  }
})
