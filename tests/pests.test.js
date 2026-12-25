import test from 'node:test'
import assert from 'node:assert/strict'
import { PACE, closeRoach, roachesAt, scareWindows, pestState, pestOf, MAX_PESTS } from '../src/pests.js'
import { levelAt, TOTAL_LEVELS } from '../src/levels.js'
import { Game } from '../src/game.js'
import { TANK, predict, targetX } from '../src/physics.js'
import { bodyCollider } from '../src/rig.js'
import { sceneNames } from '../src/scenes.js'

// A phone and a desktop: bowl box, then the stickman's.
const FIELDS = [
  { w: 390, h: 760, ground: 560, unit: 28, stand: 84, head: { x: 80, y: 505 }, boxes: [[276, 505, 336, 575], [66, 500, 120, 571]] },
  { w: 1200, h: 800, ground: 620, unit: 40, stand: 260, head: { x: 250, y: 455 }, boxes: [[880, 455, 1040, 640], [200, 440, 370, 636]], big: true },
]
const DT = 1 / 60
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))

// Every roach's samples over the 15 s of a stage.
function tracks(pest, field) {
  const all = new Map()
  for (let i = 0; i <= 15 / DT; i++)
    for (const r of roachesAt(pest, field, i * DT)) {
      if (!all.has(r.id)) all.set(r.id, [])
      all.get(r.id).push({ ...r, i })
    }
  return all
}
const pests = [1, 7, 42, 4242].flatMap((seed) => [{ seed }, { seed, slow: true }])

test('roaches are a pure function of seed, field and time', () => {
  for (const field of FIELDS)
    for (const t of [0, 2.9, 4, 9.5, 14]) {
      const a = roachesAt({ seed: 5, slow: true }, field, t)
      for (let u = 0; u < 15; u += 0.7) roachesAt({ seed: 6 }, field, u)
      assert.deepEqual(roachesAt({ seed: 5, slow: true }, structuredClone(field), t), a)
    }
  const at = (seed) => JSON.stringify(roachesAt({ seed }, FIELDS[0], 3))
  assert.notEqual(at(1), at(2))
})

test('roaches creep: no faster than a dart, turning at a limited rate, outside the bowl and the man', () => {
  for (const field of FIELDS)
    for (const pest of pests)
      for (const list of tracks(pest, field).values())
        list.forEach((r, k) => {
          assert.ok(r.speed <= PACE.dart * field.unit + 1e-6, `speed ${r.speed / field.unit}`)
          for (const [x0, y0, x1, y1] of field.boxes)
            assert.ok(!(r.x > x0 && r.x < x1 && r.y > y0 && r.y < y1), `${r.role} in a box at ${r.x},${r.y}`)
          const p = list[k - 1]
          if (!p || p.i !== r.i - 1) return
          assert.ok(Math.hypot(r.x - p.x, r.y - p.y) <= PACE.dart * field.unit * DT + 0.05, `${r.role} jumps`)
          assert.ok(Math.abs(wrap(r.heading - p.heading)) <= PACE.turn * DT + 1e-6, `${r.role} snaps`)
          assert.ok(r.distance >= p.distance - 1e-6)
        })
})

test('lone roaches walk at a crawl with freezes, from the start of the stage', () => {
  for (const field of FIELDS)
    for (const pest of pests) {
      const lone = [...tracks(pest, field).values()].filter((l) => l[0].role === 'lone')
      assert.ok(lone.length === 2 || lone.length === 3)
      for (const list of lone) {
        assert.equal(list[0].i, 0)
        const moving = list.filter((r) => r.speed > 0 && r.speed <= 1.7 * field.unit)
        const mean = moving.reduce((n, r) => n + r.speed, 0) / moving.length / field.unit
        assert.ok(mean >= 1 && mean <= 1.6, `mean crawl ${mean}`)
        let still = 0, longest = 0
        for (const r of list) longest = Math.max(longest, (still = r.speed ? 0 : still + 1))
        assert.ok(longest * DT >= 0.3, 'freezes')
      }
    }
})

test('a scare brings a few roaches, one of them flying, and they walk off the screen afterwards', () => {
  for (const field of FIELDS)
    for (const pest of pests) {
      const [first, second] = scareWindows(pest)
      const during = roachesAt(pest, field, (first.start + first.end) / 2).filter((r) => r.role !== 'lone')
      assert.ok(during.length >= (field.big ? 6 : 4) && during.length <= (field.big ? 8 : 6), `${during.length}`)
      assert.equal(during.filter((r) => r.role === 'flyer').length, 1)
      for (const list of tracks(pest, field).values()) {
        assert.ok(list.length)
        const last = list.at(-1)
        if (last.role === 'lone' || last.i >= 15 / DT - 1) continue
        const m = field.unit
        assert.ok(last.x < -m || last.x > field.w + m || last.y < -m || last.y > field.h + m, `${last.role} vanishes at ${last.x},${last.y}`)
      }
      assert.ok(second)
      for (let t = 0; t < 15; t += 0.25) assert.ok(roachesAt(pest, field, t).length <= MAX_PESTS)
    }
})

test('reduced motion: roaches sit still', () => {
  const pest = { seed: 3, slow: true }
  const [w] = scareWindows(pest)
  const at = (t) => roachesAt(pest, FIELDS[0], t, true)
  assert.deepEqual(at(w.start + 0.5), at(w.start + 1.5))
  assert.ok(at(w.start + 0.5).length >= 4 && at(w.start + 0.5).every((r) => !r.speed && !r.flying))
})

test('slow schedule: a later, longer opening scare and at most 34% of the clock blocked', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const pest = { ...pestOf(seed, seed), slow: true }
    const windows = scareWindows(pest).filter((w) => w.start < 15)
    assert.ok(windows.length >= 2, 'seed ' + seed)
    assert.ok(windows[0].start >= 2.4 && windows[0].start <= 3.2)
    windows.forEach((w, i) => {
      assert.ok(w.end - w.start >= 2.2 - 1e-9 && w.end - w.start <= 2.8 + 1e-9, `len ${w.end - w.start}`)
      if (i) assert.ok(w.start - windows[i - 1].end >= 3.6 - 1e-9)
    })
    let blocked = 0, warn = 0
    for (let i = 0; i < 15 * 120; i++) {
      const st = pestState(pest, i / 120)
      if (st.active) blocked += 1 / 120
      if (st.warning && i / 120 < windows[0].start) warn += 1 / 120
    }
    assert.ok(blocked <= 15 * 0.34, `seed ${seed}: ${blocked}`)
    assert.ok(Math.abs(warn - 1.1) < 0.03)
  }
})

test('the schedule without slow is unchanged', () => {
  const before = {
    1: [[532, 702, 1027, 1207], [469, 523, 964, 1018]],
    42: [[586, 756, 1082, 1251, 1544, 1712], [523, 577, 1019, 1073, 1481, 1535]],
    9001: [[644, 841, 1444, 1613], [582, 636, 1381, 1435]],
  }
  for (const [seed, want] of Object.entries(before)) {
    const flips = (key) => {
      const out = []
      let prev = false
      for (let i = 0; i <= 15 * 120; i++) {
        const v = pestState({ seed: +seed }, i / 120)[key]
        if (v !== prev) out.push(i)
        prev = v
      }
      return out
    }
    assert.deepEqual([flips('active'), flips('warning')], want)
  }
})

test('only the current order deals slow pests, and their rooms stay winnable', () => {
  for (const version of [1, 2, 3, 4])
    for (let i = 0; i < TOTAL_LEVELS; i++) {
      const { pest } = levelAt(i, 0, 'en', version)
      if (pest) assert.equal(!!pest.slow, version === 4, `order ${version} stage ${i}`)
    }
  const left = new Set([9, 12, 23])
  for (let seed = 0; seed < 60 && left.size; seed++)
    for (let index = 0; index < TOTAL_LEVELS; index++) {
      const level = levelAt(index, seed, 'en', 4)
      if (!level.pest || !left.delete(level.room)) continue
      const run = new Game(index, false, null, { seed, orderVersion: 4 })
      run.aspect = 1
      const l = run.level
      const player = bodyCollider(run)
      const aim = () => {
        let bestErr = 0.22, best = null
        for (const angle of [30, 36, 42, 48, 54, 60, 66, 72])
          for (let power = 40; power <= 100; power += 2) {
            const f = predict(l, run.time, angle, power, run.stamina, player)
            if (f.type !== 'water') continue
            const err = Math.abs(f.path.at(-1).x - targetX(l, run.time + f.age))
            if (err < bestErr) { bestErr = err; best = { angle, power } }
          }
        return best
      }
      for (let frame = 0; frame < 120 * 20 && !run.ended; frame++) {
        if (run.spent < TANK && frame % 12 === 0) {
          if (run.stamina < 60 && run.bottles > 0) run.drink()
          const shot = aim()
          if (!shot) run.tap(false)
          else {
            run.angle = shot.angle
            run.power = shot.power
            if (!run.firing) run.tap(true)
          }
        }
        run.step()
      }
      assert.ok(run.ended && run.rating >= 1, `seed ${seed} stage ${index} room ${l.room}: ${run.accuracy}% / ${l.goals[0]}%`)
    }
  assert.equal(left.size, 0)
})

test('one close-up roach in each scare of a slow stage, above the man and the bowl, gone soon after', () => {
  const desktop = { w: 1280, h: 720, ground: 540, unit: 40, stand: 300, head: { x: 290, y: 370 }, boxes: [[930, 420, 1080, 560], [250, 350, 420, 556]] }
  for (const field of [...FIELDS, desktop])
    for (let seed = 1; seed <= 40; seed++) {
      const pest = { seed, slow: true }
      const windows = scareWindows(pest).filter((w) => w.start < 15)
      let shown = 0, before = null
      for (let i = 0; i < 15 / DT; i++) {
        const t = i * DT
        const r = closeRoach(pest, field, t)
        if (r) {
          assert.ok(windows.some((w) => t >= w.start - DT && t <= w.end + 1.2), `seed ${seed}: there at ${t}`)
          assert.ok(r.length <= Math.min(field.w * 0.36, 170) && r.length >= 70)
          assert.ok(r.speed <= PACE.dart * r.length, `speed ${r.speed / r.length}`)
          if (r.speed && windows.some((w) => t >= w.start && t < w.end))
            assert.ok(r.speed >= 0.8 * r.length && r.speed <= 1.1 * r.length)
          for (const [x0, y0, x1] of field.boxes)
            assert.ok(r.x + r.length / 2 < x0 || r.x - r.length / 2 > x1 || r.y + r.length * 0.4 <= y0, `over a box at ${r.x},${r.y}`)
          assert.ok(r.y - r.length * 0.4 >= 135, 'under the HUD')
          if (before) assert.ok(Math.abs(wrap(r.heading - before.heading)) <= PACE.turn * DT + 1e-6)
          else {
            shown++
            assert.ok(r.x < -r.length / 2 || r.x > field.w + r.length / 2, 'walks in from a side')
          }
        } else if (before) assert.ok(before.x < -before.length / 2 || before.x > field.w + before.length / 2, 'walks off')
        before = r
      }
      assert.equal(shown, windows.length, 'seed ' + seed)
      assert.equal(closeRoach({ seed }, field, windows[0].start + 1), null)
      const still = closeRoach(pest, field, windows[0].start + 1, true)
      assert.deepEqual(closeRoach(pest, field, windows[0].start + 1.5, true), still)
      assert.ok((still.x === 0 || still.x === field.w) && !still.speed)
    }
})

test('the close-up picture is fetched for slow pest stages only', () => {
  assert.deepEqual(sceneNames({ room: 9, pest: { seed: 1, slow: true } }), ['roach-close'])
  assert.deepEqual(sceneNames({ room: 9, pest: { seed: 1 } }), [])
})
