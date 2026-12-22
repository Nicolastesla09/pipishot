import test from 'node:test'
import assert from 'node:assert/strict'
import { levelAt, TOTAL_LEVELS, BOSS_STAGES, RESTROOM_STAGES, HAUNTED_ROOM, campaignSlot, calmGoalBonus, FULL_CAMPAIGN_ORDER } from '../src/levels.js'
import { quakeState, quakeAccel, lidState, lidSchedule, ghostAlpha, gloomAlpha, GLOOM, QUAKE_WARN, LID_MAX_SHARE } from '../src/hazards.js'
import { predict, launch, fly, targetX, acceleration, STEP, TANK, RIM } from '../src/physics.js'
import { Game } from '../src/game.js'
import { bodyCollider } from '../src/rig.js'
import { DOG_ROOMS } from '../src/dog.js'
import { toiletForRoom, TOILETS } from '../src/toilets.js'

const NEW_ROOMS = [40, 41, 42]
const ORDERS = [1, FULL_CAMPAIGN_ORDER]
const campaign = (seed, order) => Array.from({ length: TOTAL_LEVELS }, (_, i) => levelAt(i, seed, 'en', order))
const stageWith = (match, seed = 0, order = 1) => campaign(seed, order).findIndex(match)

test('placement: new rooms once each, five quake and five lid stages, never early, on bosses or together', () => {
  for (const order of ORDERS) {
    // The curated slots with each feature; a men's-room visit hides the one that fell on its stage.
    const has = { quake: new Set(), lid: new Set(), ...Object.fromEntries(NEW_ROOMS.map((r) => [r, new Set()])) }
    for (let seed = 0; seed < 100; seed++)
      campaign(seed, order).forEach((l, i) => {
        const slot = campaignSlot(i, seed, order)
        if (l.boss) return
        if (l.quake) has.quake.add(slot)
        if (l.lid) has.lid.add(slot)
        has[l.room]?.add(slot)
      })
    assert.deepEqual([has.quake.size, has.lid.size, ...NEW_ROOMS.map((r) => has[r].size)], [5, 5, 1, 1, 1])
    for (let seed = 0; seed < 500; seed++) {
      const levels = campaign(seed, order)
      const hidden = RESTROOM_STAGES.map((i) => campaignSlot(i, seed, order))
      const left = (key) => [...has[key]].filter((slot) => !hidden.includes(slot)).length
      for (const room of NEW_ROOMS) assert.equal(levels.filter((l) => l.room === room).length, left(room), `room ${room} seed ${seed}`)
      assert.equal(levels.filter((l) => l.quake).length, left('quake'))
      assert.equal(levels.filter((l) => l.lid).length, left('lid'))
      levels.forEach((l, i) => {
        const at = `seed ${seed} order ${order} stage ${i + 1}`
        if (l.quake || l.lid) {
          assert.ok(i >= 6 && !BOSS_STAGES.includes(i) && !l.boss, at)
          assert.ok(!(l.quake && l.lid), at)
          assert.equal(calmGoalBonus(l), 0, at)
          if (l.quake) assert.ok(!l.space, `no quakes in orbit: ${at}`)
        }
        if (l.room === HAUNTED_ROOM) assert.ok(l.ghost && !l.dog, at)
        else assert.ok(!l.ghost, at)
        if (i) assert.ok(l.room !== levels[i - 1].room, at)
        if (i && !l.boss && !levels[i - 1].boss) assert.ok(l.weather !== levels[i - 1].weather, at)
      })
    }
  }
})

test('the homes can have a dog, the haunted restroom never does, and it keeps its own toilet', () => {
  assert.ok(DOG_ROOMS.has(40) && DOG_ROOMS.has(41) && !DOG_ROOMS.has(HAUNTED_ROOM))
  assert.equal(toiletForRoom(HAUNTED_ROOM, null), 'haunted')
  assert.equal(toiletForRoom(HAUNTED_ROOM, 'haunted'), 'haunted')
  assert.ok(!TOILETS.some((t) => t.id === 'haunted'))
})

test('endless brings quakes, lids and the new rooms now and then, never on a boss', () => {
  const seen = { quake: 0, lid: 0, rooms: new Set(), total: 0 }
  for (let seed = 0; seed < 40; seed++) {
    for (let i = TOTAL_LEVELS; i < 160; i++) {
      const l = levelAt(i, seed)
      seen.total++
      if (l.quake) seen.quake++
      if (l.lid) seen.lid++
      if (NEW_ROOMS.includes(l.room)) seen.rooms.add(l.room)
      assert.ok(!(l.quake && l.lid))
      if (l.boss) assert.ok(!l.quake && !l.lid)
      if (l.room === HAUNTED_ROOM) assert.ok(!l.dog && l.ghost)
    }
  }
  for (const share of [seen.quake / seen.total, seen.lid / seen.total]) assert.ok(share > 0.04 && share < 0.12, String(share))
  assert.deepEqual([...seen.rooms].sort(), NEW_ROOMS)
})

test('quake bursts are announced, last 0.8-1.6 s every 4-7 s, and only shake the stream during a burst', () => {
  const quakes = []
  for (let i = 0; i < 400; i++) {
    const l = levelAt(i, 3)
    if (l.quake) quakes.push(l)
  }
  assert.ok(quakes.length > 10)
  for (const level of quakes) {
    const q = level.quake
    assert.ok(q.period >= 4 && q.period <= 7 && q.duration >= 0.8 && q.duration <= 1.6 && q.amp > 0)
    let prev = 'calm',
      warned = 0,
      bursts = 0
    for (let t = 0; t < 30; t += STEP) {
      const s = quakeState(level, t)
      if (s.phase !== 'burst') assert.equal(quakeAccel(level, t), 0)
      assert.ok(Math.abs(quakeAccel(level, t)) <= q.amp + 1e-9)
      if (s.phase === 'warn') warned += STEP
      if (s.phase === 'burst' && prev !== 'burst') {
        bursts++
        if (t > 0) assert.ok(warned >= Math.min(t, QUAKE_WARN) - 0.05, 'telegraphed')
        warned = 0
      }
      prev = s.phase
    }
    assert.ok(bursts >= 4)
  }
  const level = quakes[0]
  const t = Array.from({ length: 4000 }, (_, i) => i * STEP).find((t) => Math.abs(quakeAccel(level, t)) > 1)
  const d = { vx: 2, vy: 1 }
  assert.ok(Math.abs(acceleration(d, level, t).ax - acceleration(d, { ...level, quake: undefined }, t).ax - quakeAccel(level, t)) < 1e-9)
})

test('the lid is telegraphed, shut for 1-2.5 s at a time and never more than 35% of the time', () => {
  for (let seed = 0; seed < 200; seed++) {
    const level = { lid: { seed, ...(seed % 2 && { ghost: 13 }) } }
    // A copy: the schedule is extended in place when asked about later times.
    const list = [...lidSchedule(level.lid, 600)]
    let shut = 0
    for (const { start, end } of list) {
      assert.ok(end - start >= 1 - 1e-9 && end - start <= 2.5 + 1e-9)
      assert.ok(start >= 2)
      shut += end - start
      assert.ok(shut / end <= LID_MAX_SHARE + 1e-9, `seed ${seed}: ${shut / end}`)
      assert.ok(lidState(level, start - 0.2).warn && !lidState(level, start - 0.2).closed)
      assert.ok(lidState(level, start + 0.01).closed)
      assert.ok(!lidState(level, end + 0.01).closed)
    }
    assert.ok(list.length > 50)
    // Asking far ahead first gives the same schedule as asking step by step.
    assert.deepEqual(lidSchedule({ ...level.lid }, 100).slice(0, 3), list.slice(0, 3))
  }
})

test('a shut lid bounces the drop off and counts it as a miss', () => {
  const level = { x: 9.3, scale: 1, lift: 0, weather: 'calm', toilet: 'classic', lid: { seed: 7 } }
  const [{ start, end }] = lidSchedule(level.lid)
  const drop = () => ({ x: 9.3, y: RIM + 0.4, vx: 0, vy: -1, age: 0 })
  const land = (from) => {
    const d = drop()
    for (let i = 0, t = from; i < 240; i++, t += STEP) {
      const hit = fly(d, level, t)
      if (hit) return hit
    }
  }
  assert.equal(land(0).type, 'water')
  const hit = land(start)
  assert.equal(hit.type, 'lid')
  assert.ok(hit.shut)
  assert.equal(land(end + 0.1).type, 'water')

  const index = stageWith((l) => l.room === HAUNTED_ROOM)
  const g = new Game(index, false, 'haunted')
  const first = lidSchedule(g.level.lid)[0]
  while (g.time < first.start + 0.05) g.step()
  g.splash({ x: targetX(g.level, g.time), y: RIM + 0.045, vx: 0, vy: -3, id: 1, age: 1 }, hit)
  assert.equal(g.hits, 0)
})

test('predict() matches the live simulation on every quake and lid stage', () => {
  const seen = new Set()
  let shots = 0
  // A second career shows the hazard stage that a men's-room visit hides in the first.
  for (const [seed, index] of [0, 1].flatMap((seed) => Array.from({ length: TOTAL_LEVELS }, (_, i) => [seed, i]))) {
    const l = levelAt(index, seed)
    if ((!l.quake && !l.lid) || seen.has(campaignSlot(index, seed))) continue
    seen.add(campaignSlot(index, seed))
    for (const wait of [0, 310, 470, 620, 1130]) {
      for (const [angle, power] of [[48, 68], [55, 80], [62, 90]]) {
        const g = new Game(index, false, 'classic', { seed })
        g.aspect = 1
        for (let i = 0; i < wait; i++) g.step()
        const forecast = predict(g.level, g.time, angle, power, 100, bodyCollider(g))
        const d = launch(angle, power, 100, 0, g.level, g.time)
        g.drops.push({ ...d, id: 0, launchAngle: angle })
        let landed
        g.splash = (drop, hit) => (landed = { x: drop.x, y: drop.y, type: hit.type })
        g.ricochet = () => {}
        for (let i = 0; i < 600 && g.drops.length; i++) g.step()
        const end = forecast.path.at(-1)
        assert.equal(landed.type, forecast.type, `stage ${index + 1} wait ${wait} ${angle}/${power}`)
        assert.ok(Math.hypot(landed.x - end.x, landed.y - end.y) < 1e-6, `stage ${index + 1}`)
        shots++
      }
    }
  }
  assert.equal(seen.size, 10)
  assert.equal(shots, 150)
})

test('the eye shows 25-35% of the time, fades in and out, and the lid never hides it', () => {
  const level = levelAt(stageWith((l) => l.room === HAUNTED_ROOM))
  let visible = 0,
    prev = 0
  for (let t = 0; t < 720; t += STEP) {
    const a = ghostAlpha(level.ghost, t)
    assert.ok(Math.abs(a - prev) <= STEP / 0.4 + 1e-6, 'fades, never pops')
    if (a > 0) {
      visible += STEP
      assert.ok(!lidState(level, t).closed, `lid shut over her at ${t}`)
    }
    prev = a
  }
  assert.ok(visible / 720 > 0.25 && visible / 720 < 0.35, String(visible / 720))
  // Reduced motion: a steady dim light.
  for (let t = 0; t < 20; t += 0.05) assert.equal(gloomAlpha(t, true), GLOOM)
})

// A test player that sees the physical model, like the bot in physics.test.js.
function solve(index, seed, order) {
  const g = new Game(index, false, null, { seed, orderVersion: order }),
    l = g.level
  g.aspect = 1
  const player = bodyCollider(g)
  const aim = () => {
    let bestErr = 0.22,
      found = null
    for (const angle of l.weather === 'lowgrav' ? [16, 24, 32, 40, 48, 56, 64] : [30, 36, 42, 48, 54, 60, 66, 72])
      for (let power = 40; power <= 100; power += 2) {
        const f = predict(l, g.time, angle, power, g.stamina, player)
        if (f.type !== 'water') continue
        const err = Math.abs(f.path.at(-1).x - targetX(l, g.time + f.age))
        if (err < bestErr) {
          bestErr = err
          found = { angle, power }
        }
      }
    return found
  }
  for (let frame = 0; frame < 120 * 60 && !g.ended; frame++) {
    if (g.spent < TANK && frame % 12 === 0) {
      if (g.stamina < 60 && g.bottles > 0) g.drink()
      const shot = aim()
      if (!shot) g.tap(false)
      else {
        g.angle = shot.angle
        g.power = shot.power
        if (!g.firing) g.tap(true)
      }
    }
    g.step()
  }
  return g
}

test('the solver clears every new-room and hazard stage, in both shuffle orders', () => {
  for (const order of ORDERS) {
    for (const seed of [2, 19, 77]) {
      campaign(seed, order).forEach((l, index) => {
        if (!(l.quake || l.lid || NEW_ROOMS.includes(l.room))) return
        const g = solve(index, seed, order)
        assert.ok(g.ended && g.rating >= 1, `seed ${seed} order ${order} stage ${index + 1}: ${g.accuracy}% vs ${g.level.goals[0]}%`)
      })
    }
  }
})
