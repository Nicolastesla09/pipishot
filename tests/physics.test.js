import test from 'node:test'
import assert from 'node:assert/strict'
import { levelAt, TOTAL_LEVELS, calmGoalBonus, calmBonusShare, campaignSlot, BOSS_STAGES, RESTROOM_STAGES, FULL_CAMPAIGN_ORDER } from '../src/levels.js'
import { Game } from '../src/game.js'
import { bodyCollider } from '../src/rig.js'
import { TOILETS, HAUNTED_TOILET } from '../src/toilets.js'
import { URINALS } from '../src/urinal.js'
import { starterLevel } from '../src/starter.js'
import {
  G,
  STEP,
  bowlScale,
  MAX_TARGET_SCALE,
  dimsOf,
  ORIGIN,
  TANK,
  RIM,
  HALF,
  stars,
  targetX,
  launch,
  integrate,
  fly,
  predict,
  telemetry,
  windAt,
} from '../src/physics.js'

function close(a, b, tolerance = 0.001) {
  assert.ok(Math.abs(a - b) < tolerance, a + ' ≠ ' + b)
}
test('ballistic motion agrees with the analytic solution without air drag', () => {
  const start = launch(48, 70)
  const drop = { ...start }
  for (let i = 0; i < 120; i++) integrate(drop, 0, STEP, 0)
  close(drop.age, 1)
  close(drop.x, ORIGIN.x + start.vx)
  close(drop.y, ORIGIN.y + start.vy - G / 2)
  close(drop.vy, start.vy - G)
})
test('wind, drag, pressure and kidney stamina affect range', () => {
  const range = (wind, stamina, power) => predict({ x: 30, wind }, 0, 45, power, stamina).path.at(-1).x
  const still = range(0, 100, 70)
  assert.ok(range(-5, 100, 70) < still && still < range(5, 100, 70))
  assert.ok(range(0, 40, 70) < still && range(0, 100, 65) < still)
  const d = launch(48, 70)
  const speed = d.vx
  integrate(d, 0)
  assert.ok(d.vx < speed)
})
test('swept contact catches the rim, lid, floor and barriers without awarding side hits', () => {
  const level = levelAt(0)
  function down(x) {
    const d = { x, y: 2, vx: 0, vy: -250, age: 0 }
    return fly(d, level, 0).type
  }
  assert.equal(down(level.x), 'water')
  assert.equal(down(level.x - HALF - 0.04), 'rim')
  assert.equal(down(level.x + HALF + 0.03), 'lid')
  assert.equal(down(5), 'floor')
  const d = { x: level.x - 0.72, y: 0.52, vx: 90, vy: 0, age: 0 }
  assert.equal(fly(d, level, 0).type, 'rim')
  const walled = Array.from({ length: TOTAL_LEVELS }, (_, i) => levelAt(i)).find((l) => l.wall?.[1] >= 2.6 && !l.boss)
  assert.equal(predict(walled, 0, 45, 70, 100).type, 'wall')
  assert.equal(predict(levelAt(0), 0, 8, 10, 100).type, 'floor')
})
test('moving bowl is sampled at impact, not at launch', () => {
  const level = Array.from({ length: TOTAL_LEVELS }, (_, i) => levelAt(i)).find((l) => l.move && !l.boss),
    time = 0.13
  const d = launch(47, 72, 100, 0, level, time)
  const path = predict(level, time, 47, 72, 100)
  let hit
  for (let i = 0; !hit && i < 480; i++) hit = fly(d, level, time + STEP * i)
  close(d.x, path.path.at(-1).x)
  close(d.y, path.path.at(-1).y)
  assert.equal(hit.type, path.type)
  assert.ok(Math.abs(targetX(level, time + d.age) - level.x) > 0.5)
})
test('thresholds, hold, release, and final settling of the last drops', () => {
  const [g1, g2, g3] = levelAt(0).goals
  assert.ok(g1 >= 56 && g1 <= 60, `Expected stage 1 goal in [56, 60], got ${g1}`)
  const d1 = Math.ceil((g1 * TANK) / 100)
  const d2 = Math.ceil((g2 * TANK) / 100)
  const d3 = Math.ceil((g3 * TANK) / 100)
  assert.deepEqual(
    [d1 - 1, d1, d2 - 1, d2, d3 - 1, d3].map((n) => stars(n, [g1, g2, g3])),
    [0, 1, 1, 2, 2, 3],
  )
  const g = new Game(0, false)
  g.angle = 12
  g.tap(true)
  for (let i = 0; i < 120; i++) g.step()
  g.tap(false)
  const used = g.spent
  for (let i = 0; i < 240; i++) g.step()
  assert.equal(g.spent, used)
  assert.equal(g.drops.length, 0)
  g.tap(true)
  for (let i = 0; i < 1000 && !g.ended; i++) g.step()
  assert.equal(g.spent, TANK)
  assert.equal(g.drops.length, 0)
  assert.equal(g.rating, 0)
  assert.ok(g.ended)
})

test('the camera keeps toilet sprites and urinal profiles at their authored proportions', () => {
  const levels = [0, 1, 2].map(i => starterLevel(i))
  for (const { id } of [...TOILETS, { id: HAUNTED_TOILET }]) {
    levels.push({ toilet: id }, { toilet: id, reality: true, opening: 0.36, drain: 0.12 })
  }
  for (const { id } of URINALS) levels.push({ reality: true, urinal: id, drain: 0.08 })
  for (const level of levels) {
    for (const aspect of [1, 1.02, 1.35, MAX_TARGET_SCALE]) {
      const { kx, ky } = dimsOf(level)
      const horizontal = bowlScale(aspect, level) / aspect
      close(level.urinal ? horizontal : horizontal * kx / ky, 1)
    }
  }
})

test('a wider portrait projection uses the visible water opening', () => {
  for (const aspect of [1, 1.45, 1.96]) {
    const level = { ...levelAt(0), scale: bowlScale(aspect) }
    for (const offset of [-0.53, -0.37, 0, 0.25, 0.52]) {
      const drop = { x: level.x + offset * level.scale, y: 2, vx: 0, vy: -250, age: 0 }
      assert.equal(fly(drop, level, 0).type, offset < -HALF ? 'rim' : offset > HALF ? 'lid' : 'water')
    }
  }
})

test('short aim misses the objective while a clean shot clears stage 1', () => {
  for (const assist of [false, true]) {
    const g = new Game(0, false)
    if (assist) g.power = 70
    else g.angle = 12
    g.tap(true)
    for (let frame = 0; frame < 2400 && !g.ended; frame++) {
      if (assist && [150, 350, 550].includes(frame) && !g.cleared) assert.ok(g.drink())
      g.step()
    }
    if (assist) {
      assert.ok(g.rating >= 1 && g.cleared)
    } else {
      assert.equal(g.rating, 0)
      assert.equal(g.spent, TANK)
    }
    assert.ok(g.ended)
  }
})

test('360-degree angle launch handles negative angles (-180° to 180°)', () => {
  const down = launch(-90, 60)
  assert.ok(down.vy < -5 && Math.abs(down.vx) < 0.01)
  const backDown = launch(-135, 60)
  assert.ok(backDown.vx < 0 && backDown.vy < 0)
  const back = launch(-180, 60)
  assert.ok(back.vx < -5 && Math.abs(back.vy) < 0.01)
})

test('retries match, location changes, guide gets shorter and goals stay randomized in 56-80%', () => {
  let prev = levelAt(0)
  const seenGoals = new Set([prev.goals[0]])
  for (let i = 1; i < 1000; i++) {
    const l = levelAt(i)
    assert.deepEqual(l, levelAt(i))
    // A boss stage is life size and draws a shorter guide; the ramp is over the others.
    if (!l.boss) assert.ok(l.guide < (prev.arcadeGuide ?? prev.guide) && l.guide > 0.6, `guide ${l.guide} vs ${prev.guide} at ${i}`)
    assert.notEqual(l.room, prev.room, `room repeat at ${i}`)
    assert.ok(l.goals[0] >= 56 && l.goals[0] <= 80, `goal ${l.goals[0]} out of [56, 80] at ${i}`)
    const bonus = Math.round(calmGoalBonus(l) * calmBonusShare(i))
    assert.equal(l.goals[1], bonus > 0 ? Math.min(90, l.goals[0] + 10) : Math.min(88, l.goals[0] + 14))
    assert.equal(l.goals[2], bonus > 0 ? Math.min(97, l.goals[0] + 17) : Math.min(96, l.goals[0] + 24))
    assert.ok(l.goals[0] < l.goals[1] && l.goals[1] < l.goals[2] && l.goals[2] <= 100)
    seenGoals.add(l.goals[0])
    prev = l.boss ? { ...l, arcadeGuide: prev.arcadeGuide ?? prev.guide } : l
  }
  assert.ok(seenGoals.size >= 10, `Expected randomized goals, saw only ${seenGoals.size} values`)
})

test('billiards bumpers reflect trajectories, cap bounces, and match predict()', () => {
  const ceilLevel = {
    x: 9.2,
    bumpers: [{ x1: 3.5, y1: 3.0, x2: 11.0, y2: 3.0, bounce: 0.85, kind: 'ceiling' }],
  }
  const pred = predict(ceilLevel, 0, 58, 78, 100)
  assert.ok(pred.bounces >= 1, 'Expected at least 1 ceiling bounce')
  assert.ok(pred.path.some((pt) => pt.bounced))

  const d = launch(58, 78, 100, 0, ceilLevel, 0)
  let hit,
    bounces = 0
  for (let i = 0; i < 540; i++) {
    hit = fly(d, ceilLevel, STEP * i)
    if (hit?.bounced) {
      bounces++
      hit = null
    } else if (hit) break
  }
  assert.equal(bounces, pred.bounces)
  assert.equal(hit?.type || 'out', pred.type)
  close(d.x, pred.path.at(-1).x, 0.01)
  close(d.y, pred.path.at(-1).y, 0.01)
})

test('weather affects drag, launch speed, gusting wind and telemetry', () => {
  const sand = { x: 25, weather: 'sandstorm', wind: 0 }
  const cold = { x: 25, weather: 'cold', wind: 0 }
  const heat = { x: 25, weather: 'heat', wind: 0 }
  const calm = { x: 25, weather: 'calm', wind: 0 }
  const vOf = (l) => Math.hypot(launch(45, 70, 100, 0, l, 0).vx, launch(45, 70, 100, 0, l, 0).vy)
  assert.ok(vOf(cold) < vOf(calm))
  assert.ok(vOf(sand) < vOf(calm))
  assert.ok(vOf(heat) > vOf(calm))
  const gusty = { wind: -3, gust: 2, gustRate: 2, phase: 0 }
  assert.notEqual(windAt(gusty, 0), windAt(gusty, Math.PI / 4))
  const g = new Game(0, false)
  const t0 = telemetry(g)
  assert.equal(t0.live, false)
  assert.ok(t0.v > 0 && t0.a > 0)
  g.tap(true)
  g.step()
  const t1 = telemetry(g)
  assert.equal(t1.live, true)
  assert.ok(Number.isFinite(t1.vx) && Number.isFinite(t1.ay))
})

// A test player with access to the physical model (the HUD only renders a
// short arc). Every 100 ms it may adjust angle & integer pressure or rest. No boosts.
// It predicts with the stickman's own collision capsules, and gets flatter angles under low gravity
// (the jet floats much farther) and a wider fan of angles whenever a wire, wall or obstacle is in play.
export function solve(index, seed = 0, orderVersion = 1, goal = null, visit = undefined) {
  const g = new Game(index, false, null, { seed, orderVersion, visit }),
    l = g.level
  // A boss run stops at its first star, so to show that more is in reach the star is moved up.
  if (goal) l.goals = [goal, goal + 1, goal + 2]
  g.aspect = 1
  const player = bodyCollider(g)
  const lowGravity = l.weather === 'lowgrav'
  // A drain hole is a few centimetres wide: a boss stage takes flat shots and every step of power.
  const angles = l.urinal
    ? [0, 8, 15, 22, 30, 38, 45, 50, 55, 65]
    : lowGravity
    ? [16, 24, 32, 40, 48, 56, 64]
    : l.rope || l.wall || l.bumpers?.length
      ? [30, 36, 42, 48, 54, 60, 66, 72]
      : [45, 50, 55]
  // A boss search is long, so the last aim is kept while it still finds the drain hole.
  let held = null
  const aim = () => {
    if (held && predict(l, g.time, held.angle, held.power, g.stamina, player).type === 'water') return held
    const found = search()
    if (l.urinal) held = found
    return found
  }
  const search = () => {
    let bestErr = 0.22,
      found = null
    for (const angle of angles) {
      for (let power = l.urinal ? 10 : 40; power <= 100; power += l.urinal ? 1 : 2) {
        const f = predict(l, g.time, angle, power, g.stamina, player)
        if (f.type !== 'water') continue
        const err = Math.abs(f.path.at(-1).x - targetX(l, g.time + f.age))
        if (err < bestErr) {
          bestErr = err
          found = { angle, power }
        }
      }
    }
    return found
  }
  for (let frame = 0; frame < 120 * 110 && !g.ended; frame++) {
    if (g.spent < TANK && frame % 12 === 0) {
      if (g.stamina < 60 && g.bottles > 0) g.drink()
      const shot = aim()
      if (!shot) {
        g.tap(false)
      } else {
        g.angle = shot.angle
        g.power = shot.power
        if (!g.firing) g.tap(true)
      }
    }
    g.step()
  }
  return g
}
// Highest first-star goal a curated layout can be dealt: the shuffle moves it anywhere inside the
// stages its tier fills. Boss stages have fixed layouts, so only their own stage number counts.
const FILL = [...Array(TOTAL_LEVELS).keys()].filter((i) => !BOSS_STAGES.includes(i))
const tierCap = (index, level) => {
  let last = Math.min(index, TOTAL_LEVELS - 1)
  if (index && index < TOTAL_LEVELS && !level.boss) {
    const slot = campaignSlot(index)
    const tierEnd = slot <= 10 ? 10 : slot <= 20 ? 20 : slot <= 30 ? 30 : 42
    last = Math.max(...FILL.filter((i) => campaignSlot(i) <= tierEnd))
  }
  const base = 56 + Math.round(7 * Math.min(1, last / 40)) + 3
  const bonus = Math.round(calmGoalBonus(level) * calmBonusShare(last))
  return bonus > 0 ? Math.min(80, base + bonus) : base
}
for (const index of [...Array(TOTAL_LEVELS).keys(), 45, 63, 99, 128, 177, 233]) {
  test('reachable with bursts, stage ' + (index + 1), () => {
    const stage = levelAt(index)
    const g = solve(index, 0, 1, stage.boss ? tierCap(index, stage) : null)
    assert.ok(g.ended)
    assert.ok(
      g.rating >= 1,
      `Stage ${index + 1} failed: hits=${g.hits}/${TANK} (${g.accuracy}%), goal=${g.level.goals[0]}%, misses=${JSON.stringify(g.misses)}`,
    )
    const cap = tierCap(index, g.level)
    assert.ok(
      index >= TOTAL_LEVELS || g.accuracy >= cap,
      `Stage ${index + 1} only reaches ${g.accuracy}%, below the ${cap}% a shuffled slot of its tier may ask`,
    )
  })
}

for (const [index, seed, label] of [
  [2, 4, 'first office boss'], [0, 10, 'former expert layout'], [0, 21, 'dog on a tightrope'],
  [0, 23, 'heavy sway'], [2, 145, 'shuffled room 3'],
]) {
  test(`full shuffle is winnable at room ${index + 1}, seed ${seed} (${label})`, () => {
    const g = solve(index, seed, 2)
    assert.ok(g.ended && g.rating >= 1, `${g.level.name}: ${g.accuracy}% vs ${g.level.goals[0]}%`)
  })
}

// Boss layouts are fixed per boss number; seeds change the room and the goals.
for (const orderVersion of [1, FULL_CAMPAIGN_ORDER]) {
  BOSS_STAGES.forEach((index, ordinal) => {
    test(`boss ${ordinal + 1} (stage ${index + 1}, order ${orderVersion}) is winnable between glances`, () => {
      for (const seed of [1, 4, 23, 145]) {
        const stage = levelAt(index, seed, 'en', orderVersion)
        // Whatever goal a seed deals is within the cap, and the cap (with room to spare on the first
        // boss) is within reach before the 25 seconds are up.
        const ask = tierCap(index, stage) + (ordinal ? 0 : 15)
        assert.ok(stage.boss && stage.goals[0] <= tierCap(index, stage), `seed ${seed}: goal ${stage.goals[0]}`)
        const g = solve(index, seed, orderVersion, ask)
        assert.ok(g.ended && g.rating >= 1, `seed ${seed}: ${g.accuracy}% vs ${ask}%`)
      }
    })
  })
}

for (const orderVersion of [1, FULL_CAMPAIGN_ORDER]) {
  RESTROOM_STAGES.forEach((index, k) => {
    test(`men's-room visit ${k + 1} (stage ${index + 1}, order ${orderVersion}) is winnable between glances`, () => {
      for (const seed of [1, 4, 23, 145]) {
        const stage = levelAt(index, seed, 'en', orderVersion)
        const ask = tierCap(index, stage)
        assert.ok(stage.boss && stage.goals[0] <= ask, `seed ${seed}: goal ${stage.goals[0]}`)
        const g = solve(index, seed, orderVersion, ask)
        assert.ok(g.ended && g.rating >= 1, `seed ${seed}: ${g.accuracy}% vs ${ask}%`)
      }
    })
  })
}

// The same stages played as visits: a visitor stops the stream instead of the glances.
for (const index of [...BOSS_STAGES, ...RESTROOM_STAGES]) {
  test(`stage ${index + 1} is winnable around its visitors`, () => {
    for (const [seed, visit] of [[1, true], [23, 7], [145, 6], [1, 'devs'], [23, 'flatter'], [146, 'flatter']]) {
      const stage = levelAt(index, seed, 'en', FULL_CAMPAIGN_ORDER)
      const g = solve(index, seed, FULL_CAMPAIGN_ORDER, tierCap(index, stage), visit)
      assert.equal(g.level.boss.kind, 'visit')
      assert.ok(g.ended && g.rating >= 1, `seed ${seed}: ${g.accuracy}% vs ${tierCap(index, stage)}%`)
    }
  })
}

test('endless boss stages are winnable', () => {
  for (const seed of [0, 1, 4, 23, 145, 999]) {
    let met = 0
    for (let index = TOTAL_LEVELS; met < 8; index++) {
      if (!levelAt(index, seed).boss) continue
      met++
      const g = solve(index, seed)
      assert.ok(g.ended && g.rating >= 1, `seed ${seed} stage ${index + 1} (${g.level.weather}): ${g.accuracy}% vs ${g.level.goals[0]}%`)
    }
  }
})

for (const orderVersion of [1, FULL_CAMPAIGN_ORDER]) {
  test(`every warm-up layout before the first boss is winnable (order ${orderVersion})`, () => {
    for (const index of [0, 1]) {
      const seen = new Set()
      for (let seed = 1; seed <= 200; seed++) {
        const slot = campaignSlot(index, seed, orderVersion)
        if (seen.has(slot)) continue
        seen.add(slot)
        const g = solve(index, seed, orderVersion)
        assert.ok(g.ended && g.rating >= 1, `seed ${seed} stage ${index + 1}: ${g.accuracy}% vs ${g.level.goals[0]}%`)
      }
    }
  })
}
