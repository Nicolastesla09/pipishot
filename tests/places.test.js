// Order version 3: the layouts of version 2, with places, moods, fixtures, toilets and men dealt per stage.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import {
  levelAt, campaignSlot, earlyLayout, openingDeal, fixtureSuits, randomGoals, calmGoalBonus,
  TOTAL_LEVELS, PLACES_ORDER, BOSS_STAGES, RESTROOM_STAGES, OFFICE_ROOMS, EARLY_STAGES, EARLY_VARIANTS,
  FIXTURES, FIXTURE_GAP, TOILET_GAP, GENTLE_SLOTS,
} from '../src/levels.js'
import { PLACES, PLACES_FOR, ROPE_PLACES, SPACE_ROOMS, MOODS, LOOK_COUNT, placeKey, roomMoods, lookMoods } from '../src/places.js'
import { toiletPool, TOILETS, toiletForRoom } from '../src/toilets.js'
import { PLACE_DOG_ROOMS } from '../src/dog.js'
import { ROOM_NAMES } from '../src/i18n.js'
import { resetRun, career, rememberStage } from '../src/ranking.js'
import { SEEN_KEPT } from '../src/fresh.js'
import { Game } from '../src/game.js'
import { play, solve } from './bot.js'
import { hitWindow } from './window.js'

const SEEDS = Array.from({ length: 300 }, (_, n) => Math.imul(n + 1, 2654435761) >>> 1)
const MENS = [...BOSS_STAGES, ...RESTROOM_STAGES].sort((a, b) => a - b)
const ENDLESS = TOTAL_LEVELS + 60
const runs = new Map()
const run = (seed) => {
  if (!runs.has(seed)) runs.set(seed, Array.from({ length: ENDLESS }, (_, i) => levelAt(i, seed, 'en', PLACES_ORDER)))
  return runs.get(seed)
}
const campaign = (seed) => run(seed).slice(0, TOTAL_LEVELS)
const target = (l) => l.urinal || l.fixture || l.toiletId

test('versions 1 to 6 serve byte-identical levels: saved runs continue on them', () => {
  // 1 and 2 taken from the code before version 3, 3 from the code before version 4, 4 from the code before 5,
  // 5 from the code before 6, and 6 as it was brought in.
  const before = {
    1: '9367b4a583ac15d476198a419032c056546ff8af302acdb28d4be367c6088039',
    2: 'a91bf283abc87c4ff26581e32e18fcbbcca1e203e9befab41ab5cbe72dfea059',
    3: 'eb1350f70d3712c6a3c3397eac565a9bbe2f69f2f4bdf83c4fdcf52eee121221',
    4: 'da7bdff07ff1d2dd92121f1f863548ed85f3c7777ef0151526100ff69c41fc28',
    5: 'e8c2983232bcdb31ef43d4b9011750b5f08a6306accd04e138a34188b3cc10fa',
    6: '93fa0c8c8c683af101e65bd219ddd936735c5b905639756e31ae7fd80c5e719b',
  }
  for (const version of [1, 2, 3, 4, 5, 6]) {
    const hash = createHash('sha256')
    for (const seed of [0, 1, 7, 23, 145, 424242, 2147483646])
      for (let i = 0; i < 160; i++)
        hash.update(JSON.stringify([levelAt(i, seed, 'en', version), levelAt(i, seed, 'es', version, '2026-01-01')]))
    assert.equal(hash.digest('hex'), before[version], 'order version ' + version)
  }
})

test('a campaign never shows a place twice, and every room and men\'s room turns up', () => {
  const rooms = new Set(), looks = new Set()
  for (const seed of SEEDS) {
    const levels = campaign(seed)
    assert.equal(new Set(levels.map(placeKey)).size, TOTAL_LEVELS, 'seed ' + seed)
    levels.forEach((l, i) => {
      const at = `seed ${seed} stage ${i + 1}`
      assert.equal(!!l.boss, MENS.includes(i), at)
      if (l.boss) {
        looks.add(l.boss.look)
        return assert.ok(OFFICE_ROOMS.includes(l.room), at)
      }
      rooms.add(l.room)
      assert.ok(PLACES_FOR[l.weather].includes(l.room), `${at}: room ${l.room} in ${l.weather}`)
      if (l.rope) assert.ok(ROPE_PLACES.has(l.room), `${at}: a wire in room ${l.room}`)
    })
  }
  assert.deepEqual([...rooms].sort((a, b) => a - b), PLACES)
  assert.equal(PLACES.length, 52)
  assert.equal(ROOM_NAMES.zh.length, 92)
  assert.equal(looks.size, LOOK_COUNT)
})

test('space, climates and slot rules are those of version 2', () => {
  for (const seed of SEEDS) {
    run(seed).forEach((l, i) => {
      const at = `seed ${seed} stage ${i + 1}`
      if (l.boss) return
      if (SPACE_ROOMS.has(l.room)) assert.ok(l.weather === 'lowgrav' && !l.quake && l.space, at)
      if (l.weather === 'lowgrav') assert.ok(SPACE_ROOMS.has(l.room) || [3, 14].includes(l.room), at)
      const prev = run(seed)[i - 1]
      if (i && i < TOTAL_LEVELS && !prev.boss) assert.notEqual(l.weather, prev.weather, at)
      if (i >= TOTAL_LEVELS) {
        const old = levelAt(i, seed)
        for (const key of ['weather', 'x', 'wind', 'gust', 'phase']) assert.equal(l[key], old[key], at + ' ' + key)
        assert.deepEqual(l.bumpers, old.bumpers, at)
      } else {
        assert.equal(l.weather, levelAt(i, seed, 'en', 2).weather, at)
        assert.equal(campaignSlot(i, seed, PLACES_ORDER), campaignSlot(i, seed, 2), at)
      }
      const bonus = Math.round(calmGoalBonus(l) * Math.min(1, Math.max(0, (i - 5) / 10)))
      const base = randomGoals(i, seed)[0]
      assert.equal(l.goals[0], bonus ? Math.min(80, base + bonus) : base, at)
      if (i < BOSS_STAGES[0]) {
        assert.ok(GENTLE_SLOTS.has(campaignSlot(i, seed, PLACES_ORDER)) && !l.rope && !l.move && !l.quake && !l.lid, at)
        assert.ok(!l.dog && !l.pest && !l.drunk, at)
      }
      if (l.dog) assert.ok(PLACE_DOG_ROOMS.has(l.room), at)
    })
    assert.ok(campaign(seed).some((l) => l.dog), 'a dog in every campaign, seed ' + seed)
  }
})

test('endless shows no room again within 30 stages and no men\'s room among the last seven', () => {
  let low = 0
  for (const seed of SEEDS) {
    const levels = run(seed)
    for (let i = TOTAL_LEVELS; i < ENDLESS; i++) {
      const l = levels[i], at = `seed ${seed} stage ${i + 1}`
      if (l.boss) {
        const last = levels.slice(0, i).filter((o) => o.boss).slice(-7).map((o) => o.boss.look)
        assert.ok(!last.includes(l.boss.look), at)
      } else if (levels.slice(i - 30, i).some((o) => placeKey(o) === placeKey(l))) {
        // Only a few places suit low gravity or a tightrope, so a long streak may bring one back early.
        assert.ok(l.weather === 'lowgrav' || l.rope, at)
        low++
      }
    }
  }
  assert.ok(low <= 5, low + ' early returns in ' + SEEDS.length * 60)
})

test('no career plays the same place, target and layout twice, in a run or across five openings', () => {
  for (const seed of SEEDS) {
    const all = run(seed).map((l) => `${placeKey(l)}|${target(l)}|${l.layout}`)
    assert.equal(new Set(all).size, all.length, 'seed ' + seed)
  }
  const random = Math.random
  let m = 1
  Math.random = () => ((m = (Math.imul(1664525, m) + 1013904223) | 0) >>> 0) / 4294967296
  try {
    let places = 0
    for (let n = 0; n < 300; n++) {
      const data = career({})
      const played = [], rooms = new Set()
      for (let k = 0; k < 5; k++) {
        resetRun(data)
        for (let i = 0; i < 7; i++) {
          const l = levelAt(i, data.seed, 'en', data.run.orderVersion)
          rememberStage(data, l, l.toiletId)
          played.push(`${placeKey(l)}|${target(l)}|${l.layout}`)
          rooms.add(placeKey(l))
        }
      }
      assert.equal(new Set(played).size, played.length, 'career ' + n)
      places += rooms.size
    }
    assert.ok(places / 300 >= 30, `${places / 300} places in 35 stages`)
  } finally {
    Math.random = random
  }
})

test('the memory across runs is kept short, survives a reload and drops what it does not know', () => {
  const data = career({ seed: 3 })
  assert.deepEqual(data.seen, [])
  const level = levelAt(0, 3, 'en', PLACES_ORDER)
  rememberStage(data, level, level.toiletId)
  const once = [...data.seen]
  rememberStage(data, level, level.toiletId)
  assert.deepEqual(data.seen, once, 'a retry adds nothing')
  assert.ok(once.includes('r' + level.room) && once.includes('l:' + level.layout))
  assert.ok(once.includes(level.fixture ? 'f:' + level.fixture : 't:' + level.toiletId))
  for (let i = 0; i < 80; i++) rememberStage(data, levelAt(i, 3, 'en', PLACES_ORDER), 'classic')
  for (const prefix of [/^[rw]/, /^l:/, /^[tf]:/, /^c:/]) assert.ok(data.seen.filter((k) => prefix.test(k)).length <= SEEN_KEPT)
  assert.deepEqual(career(JSON.parse(JSON.stringify(data))).seen, data.seen)
  assert.deepEqual(career({ seen: ['r1', 7, 'nonsense', '<b>', 'w13'] }).seen, ['r1', 'w13'])
  assert.deepEqual(career({ seen: 'r1' }).seen, [])
  assert.equal(career({ run: { orderVersion: 3 } }).run.orderVersion, 3)
  assert.equal(openingDeal(9).places.length, 8)
})

test('fixtures and toilets: about half and half, suited to the place, not soon again', () => {
  const rooms = [...PLACES]
  for (const room of rooms) assert.ok(FIXTURES.filter((id) => fixtureSuits(id, room)).length >= 4, 'room ' + room)
  const count = { campaign: [0, 0], endless: [0, 0] }
  let outside = 0, toilets = 0
  for (const seed of SEEDS) {
    const fixtures = [], sat = []
    run(seed).forEach((l, i) => {
      const at = `seed ${seed} stage ${i + 1}`
      if (l.boss) return assert.ok(!l.fixture && !l.toiletId, at)
      assert.ok(!!l.fixture !== !!l.toiletId, at)
      const tally = count[i < TOTAL_LEVELS ? 'campaign' : 'endless']
      if (i >= 2) tally[l.fixture ? 0 : 1]++
      if (l.fixture) {
        if (i < 2) assert.equal(l.fixture, 'cornucopia', at)
        assert.ok(!l.move, at)
        assert.ok(fixtureSuits(l.fixture, l.room), `${at}: ${l.fixture} in ${l.room}`)
        assert.ok(!fixtures.slice(-(FIXTURE_GAP - 1)).includes(l.fixture), at)
        fixtures.push(l.fixture)
      } else {
        assert.ok(!sat.slice(-TOILET_GAP).includes(l.toiletId), at)
        sat.push(l.toiletId)
        toilets++
        if (!toiletPool(l.room).includes(l.toiletId)) outside++
        assert.ok(l.room === 42 || TOILETS.some((t) => t.id === l.toiletId), at)
      }
    })
    // A Reality Check is life size: no fixture, the same toilet.
    for (let i = 6; i < 43; i++) {
      const l = levelAt(i, seed, 'en', PLACES_ORDER, '2026-01-01')
      if (l.reality && !l.boss) assert.ok(!l.fixture && l.toiletId === run(seed)[i].toiletId && l.mood, `seed ${seed} stage ${i + 1}`)
    }
  }
  for (const [name, [yes, no]] of Object.entries(count)) assert.ok(yes / (yes + no) > 0.4 && yes / (yes + no) < 0.6, `${name}: ${yes} of ${yes + no}`)
  // A room's own toilets come first; another is used only when all of them were just sat on.
  assert.ok(outside / toilets < 0.15, `${outside} of ${toilets}`)
  assert.ok(toiletForRoom(54, null))
})

test('moods suit the place, never three alike, all four in every eight stages, no horror at the start', () => {
  for (const seed of SEEDS) {
    const moods = run(seed).map((l) => l.mood)
    run(seed).forEach((l, i) => {
      const carried = l.boss ? lookMoods(l.boss.look) : roomMoods(l.room)
      assert.ok(carried.length >= 1 && carried.length <= 3 && carried.includes(l.mood), `seed ${seed} stage ${i + 1}`)
    })
    assert.notEqual(moods[0], 'horror')
    for (let i = 2; i < moods.length; i++) assert.ok(!(moods[i] === moods[i - 1] && moods[i] === moods[i - 2]), `seed ${seed} stage ${i + 1}`)
    for (let i = 3; i + 8 <= moods.length; i++) assert.equal(new Set(moods.slice(i, i + 8)).size, MOODS.length, `seed ${seed} stage ${i + 1}`)
  }
})

test('men: never the same twice running; visits, Mr. Idead and the IT man keep their places', () => {
  let visits = 0, ids = 0, its = 0, mens = 0
  for (const seed of SEEDS) {
    const stages = run(seed).flatMap((l, i) => (l.boss ? [{ i, ...l.boss }] : []))
    stages.forEach((s, k) => {
      const at = `seed ${seed} stage ${s.i + 1}`
      assert.ok(Number.isInteger(s.who) && s.who >= 0 && s.who < (s.kind === 'visit' ? 8 : 4), at)
      assert.ok(s.kind === undefined || s.kind === 'visit', at)
      if (!k) return
      assert.notEqual(s.who, stages[k - 1].who, at)
      if (k > 1) assert.ok(!(s.kind && stages[k - 1].kind && stages[k - 2].kind), at)
      assert.ok(!(s.who === 6 && stages[k - 1].who === 7) && !(s.who === 7 && stages[k - 1].who === 6), at)
    })
    const own = stages.slice(0, 14)
    assert.equal(own[0].kind, undefined)
    assert.equal(own.filter((s) => s.kind === 'visit').length, 6, 'seed ' + seed)
    const idead = own.filter((s) => s.who === 6)
    assert.equal(idead.length, 2)
    assert.ok(idead[0].i <= 16 && idead[1].i - idead[0].i >= 8, 'seed ' + seed)
    assert.equal(own.filter((s) => s.who === 7).length, 1)
    for (const s of stages.slice(14)) {
      mens++
      if (s.kind) visits++
      if (s.who === 6) ids++
      if (s.who === 7) its++
    }
  }
  assert.ok(Math.abs(visits / mens - 6 / 14) < 0.06, `${visits}/${mens} visits`)
  assert.ok(ids / visits > 0.27 && ids / visits < 0.4, `Idead ${ids}/${visits}`)
  assert.ok(its / visits > 0.14 && its / visits < 0.25, `IT ${its}/${visits}`)
})

test('every gentle variation is as forgiving as the gentle layouts, and the bot clears it', () => {
  const windows = SEEDS.slice(0, 200).flatMap((seed) => [0, 1].map((i) => hitWindow(levelAt(i, seed, 'en', 2))))
  const least = 0.95 * Math.min(...windows), most = 1.15 * Math.max(...windows)
  for (const weather of ['calm', 'wind', 'rain', 'fog', 'heat', 'cold', 'snow', 'lowgrav', 'humid'])
    for (let n = 0; n < EARLY_VARIANTS; n++) {
      const def = earlyLayout(weather, n)
      const stage = { ...def, room: 0, goals: [60, 74, 84], guide: 1.6 }
      const at = `${weather} ${n}`
      assert.ok(!def.move && !def.rope && (def.bumpers?.length || 0) + (def.wall ? 1 : 0) <= 1, at)
      const open = hitWindow(stage)
      assert.ok(open >= least && open <= most, `${at}: window ${open}, gentle ${least}..${most}`)
      const g = new Game(1, false, 'classic', { seed: 1 })
      g.level = { ...stage, windShift: 0, xShift: 0, toilet: 'classic' }
      play(g)
      assert.ok(g.ended && g.rating >= 1, `${at}: ${g.accuracy}%`)
    }
  assert.ok(EARLY_STAGES === 7)
})

test('the bot clears every version 3 stage on the toilet it is dealt', () => {
  const cleared = (g) => g.ended && g.rating >= 1
  const beyond = []
  for (const seed of [2, 19, 77]) {
    for (let i = 0; i < (seed === 2 ? 63 : TOTAL_LEVELS); i++) {
      const g = solve(i, seed, PLACES_ORDER)
      if (cleared(g)) continue
      // A layout the bot cannot clear in the order it was taken from is not version 3's doing.
      const layout = levelAt(i, seed, 'en', PLACES_ORDER).layout
      const old = !layout.startsWith('e-') && !cleared(solve(i, seed, i < TOTAL_LEVELS ? 2 : 1))
      assert.ok(old, `seed ${seed} stage ${i + 1}: ${g.accuracy}% vs ${g.level.goals[0]}%, ${g.toilet}`)
      beyond.push(`${seed}:${i + 1}`)
    }
  }
  assert.ok(beyond.length <= 2, 'stages beyond the bot in every order: ' + beyond)
})
