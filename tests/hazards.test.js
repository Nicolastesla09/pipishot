import test from 'node:test'
import assert from 'node:assert/strict'
import { levelAt, TOTAL_LEVELS, BOSS_STAGES, RESTROOM_STAGES, HAUNTED_ROOM, campaignSlot, calmGoalBonus, FULL_CAMPAIGN_ORDER, GROUPS_ORDER } from '../src/levels.js'
import { quakeState, quakeAccel, lidState, lidSchedule, ghostAlpha, gloomAlpha, GLOOM, QUAKE_WARN, LID_MAX_SHARE, frightOf, FRIGHT, isHaunted } from '../src/hazards.js'
import { predict, launch, effectiveShot, fly, targetX, acceleration, STEP, TANK, RIM } from '../src/physics.js'
import { Game } from '../src/game.js'
import { bodyCollider, pose } from '../src/rig.js'
import { CHATTER } from '../src/character.js'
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

test('no haunted stage asks for the calm bonus, with or without a lid', () => {
  let open = 0
  for (let seed = 0; seed < 30; seed++)
    for (let i = 0; i < TOTAL_LEVELS + 40; i++) {
      const l = levelAt(i, seed, 'en', GROUPS_ORDER)
      if (!l.ghost) continue
      if (!l.lid) open++
      assert.equal(calmGoalBonus(l), 0)
    }
  assert.ok(open > 0, 'some have no lid')
})

test('the haunted room frightens him on a Reality Check too, and he can still clear it', () => {
  const day = '2026-12-25'
  let seen = 0
  for (let seed = 0; seed < 200 && seen < 2; seed++)
    for (let i = 0; i < TOTAL_LEVELS; i++) {
      const l = levelAt(i, seed, 'en', GROUPS_ORDER, day)
      assert.equal(isHaunted(l), l.room === HAUNTED_ROOM && !l.boss)
      if (!l.haunted || seen === 2) continue
      seen++
      const f = frightOf(l, 1.3)
      assert.ok(f.angle && f.speed)
      const g = solve(i, seed, GROUPS_ORDER, day, 84)
      assert.equal(pose(new Game(i, false, null, { seed, orderVersion: GROUPS_ORDER, day }), 1).mood, 'nervous')
      assert.ok(g.rating >= 1, `seed ${seed} stage ${i + 1}: ${g.accuracy}% vs ${g.level.goals[0]}%`)
    }
  assert.equal(seen, 2)
})

// The current order: the first career with a plain haunted toilet.
const [HAUNT_SEED, HAUNT_STAGE] = (() => {
  for (let seed = 0; ; seed++) {
    const index = stageWith((l) => l.ghost && !l.fixture && !l.pest, seed, GROUPS_ORDER)
    if (index >= 0) return [seed, index]
  }
})()
const hauntedLevel = () => levelAt(HAUNT_STAGE, HAUNT_SEED, 'en', GROUPS_ORDER)
const hauntedGame = (opts) => new Game(HAUNT_STAGE, false, 'haunted', { seed: HAUNT_SEED, orderVersion: GROUPS_ORDER, ...opts })
const TIMES = Array.from({ length: 3600 }, (_, i) => i / 50)

test('the fright is deterministic, bounded, worse while she shows and exactly what the shot feels', () => {
  const level = hauntedLevel(),
    calm = { ...level, fright: undefined }
  const peak = { shows: [0, 0], not: [0, 0] }
  for (const t of TIMES) {
    assert.deepEqual(frightOf(calm, t), { angle: 0, speed: 0 })
    const f = frightOf(level, t)
    assert.deepEqual(frightOf(level, t), f)
    assert.ok(Math.abs(f.angle) <= FRIGHT.angle[1] && Math.abs(f.speed) <= FRIGHT.speed[1])
    const a = ghostAlpha(level.ghost, t)
    if (a === 0) assert.ok(Math.abs(f.angle) <= FRIGHT.angle[0] && Math.abs(f.speed) <= FRIGHT.speed[0])
    const p = a === 1 ? peak.shows : a === 0 ? peak.not : null
    if (p) (p[0] = Math.max(p[0], Math.abs(f.angle))), (p[1] = Math.max(p[1], Math.abs(f.speed)))
    const shot = effectiveShot(48, 68, 100, level, t),
      plain = effectiveShot(48, 68, 100, calm, t)
    assert.ok(Math.abs(shot.angle - plain.angle - f.angle) < 1e-9)
    assert.ok(Math.abs(shot.speed / plain.speed - 1 - f.speed) < 1e-9)
  }
  assert.ok(peak.shows[0] > peak.not[0] && peak.shows[1] > peak.not[1], JSON.stringify(peak))
})

test('the fright really throws the stream off the target', () => {
  // The room bare and the man sober, so that nothing else moves the stream.
  const level = { ...hauntedLevel(), lid: undefined, wall: undefined, bumpers: undefined, drunk: undefined, wind: 0, gust: 0 },
    calm = { ...level, fright: undefined }
  let aim
  for (const angle of [42, 48, 54, 60])
    for (let power = 40; power <= 100 && !aim; power++) {
      const f = predict(calm, 0, angle, power)
      if (f.type === 'water' && Math.abs(f.path.at(-1).x - targetX(calm, f.age)) < 0.15) aim = [angle, power]
    }
  assert.ok(aim)
  const range = (l) => {
    const xs = TIMES.filter((_, i) => i % 9 === 0).map((t) => predict(l, t, ...aim).path.at(-1).x)
    return Math.max(...xs) - Math.min(...xs)
  }
  const spread = [range(calm), range(level)]
  assert.ok(spread[1] > 0.5 && spread[1] > spread[0] * 3, spread.join(' vs '))
})

test('archived runs keep their steady stream in the haunted room, though he looks as scared', () => {
  for (const order of ORDERS) {
    const g = new Game(stageWith((l) => l.ghost, 0, order), false, 'haunted', { orderVersion: order })
    assert.ok(g.level.ghost)
    for (const t of TIMES) assert.deepEqual(frightOf(g.level, t), { angle: 0, speed: 0 })
    assert.equal(pose(g, 1).mood, 'nervous')
  }
})

test('with the fright, predict() still matches the live stream and the solver still clears', () => {
  for (const wait of [0, 310, 470, 620, 1130])
    for (const [angle, power] of [[48, 68], [55, 80]]) {
      const g = hauntedGame()
      g.aspect = 1
      for (let i = 0; i < wait; i++) g.step()
      const forecast = predict(g.level, g.time, angle, power, 100, bodyCollider(g))
      g.drops.push({ ...launch(angle, power, 100, 0, g.level, g.time), id: 0, launchAngle: angle })
      let landed
      g.splash = (drop, hit) => (landed = { x: drop.x, y: drop.y, type: hit.type })
      g.ricochet = () => {}
      for (let i = 0; i < 600 && g.drops.length; i++) g.step()
      const end = forecast.path.at(-1)
      assert.equal(landed.type, forecast.type, `wait ${wait} ${angle}/${power}`)
      assert.ok(Math.hypot(landed.x - end.x, landed.y - end.y) < 1e-6)
    }
  let left = 4
  for (let seed = 0; left; seed++) {
    const index = stageWith((l) => l.ghost && !l.fixture, seed, GROUPS_ORDER)
    if (index < 0) continue
    left--
    const g = solve(index, seed, GROUPS_ORDER)
    assert.ok(g.rating >= 1, `seed ${seed} stage ${index + 1}: ${g.accuracy}% vs ${g.level.goals[0]}%`)
  }
})

test('he looks nervous in the haunted room, shocked while she shows, and shakes unless motion is off', () => {
  const g = hauntedGame()
  const calm = TIMES.find((t) => t > 1 && ghostAlpha(g.level.ghost, t) === 0),
    shows = TIMES.find((t) => ghostAlpha(g.level.ghost, t) === 1)
  const at = (t, motion) => ((g.time = t), pose(g, t, motion))
  g.emote = 'side_eye'
  g.emoteUntil = 1e9
  assert.equal(at(calm, true).mood, 'nervous')
  assert.equal(at(shows, true).mood, 'shocked')
  g.endMood = 'perfect'
  assert.equal(at(calm, true).mood, 'perfect')
  assert.equal(at(shows, true).mood, 'perfect')
  g.endMood = ''
  for (const t of [calm, shows]) {
    const a = at(t, true),
      b = at(t + 0.04, true)
    assert.ok(Math.hypot(a.head[0] - b.head[0], a.head[1] - b.head[1]) > 0.2)
    assert.deepEqual(a.backFoot, b.backFoot)
    assert.deepEqual(a.frontFoot, b.frontFoot)
  }
  // The shaking is the fright's own, not just the drink: without her the knees are elsewhere.
  const ghost = g.level.ghost
  const knee = (haunt, t) => ((g.level.ghost = haunt), at(t, true).frontKnee[0])
  assert.ok(Math.max(...[0, 1, 2, 3, 4].map((i) => Math.abs(knee(ghost, calm + i * 0.04) - knee(undefined, calm + i * 0.04)))) > 0.3)
  g.level.ghost = ghost
  const still = at(calm, false)
  for (const t of [calm + 0.04, shows, shows + 0.04]) {
    const p = at(t, false)
    assert.deepEqual([p.head, p.backKnee, p.frontKnee], [still.head, still.backKnee, still.frontKnee])
  }
})

test('in the haunted room his idle remarks are the horror ones, whatever the mood of the stage', () => {
  const g = hauntedGame({ lang: 'es' })
  g.level.mood = 'comic'
  let heard = ''
  while (g.time < 40 && !heard) {
    g.step()
    heard = [CHATTER.es.moodHorror, CHATTER.es.moodComic].some((pool) => pool.includes(g.speech.text)) ? g.speech.text : ''
  }
  assert.ok(CHATTER.es.moodHorror.includes(heard), heard)
})

// A test player that sees the physical model, like the bot in physics.test.js.
function solve(index, seed, order, day, every = 12) {
  const g = new Game(index, false, null, { seed, orderVersion: order, day }),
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
    if (g.spent < TANK && frame % every === 0) {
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
