import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, MAX_SHIFTS, MAX_LEAKS, MOP_PASSES, MOP_PASS_MAX, MIN_BURST } from '../src/game.js'
import { mopPlan, mopLimit } from '../src/mop.js'
import { puddleRadius } from '../src/liquid.js'
import { STEP, TANK, predict, targetX, effectiveShot, drunkSway, launch, fly, RIM } from '../src/physics.js'
import { bodyCollider, cleaningPose, pose } from '../src/rig.js'
import { career, canRevive, reviveRun, resetRun, REVIVE_COST } from '../src/ranking.js'
import { results } from '../src/dialogs.js'
import { RESTROOM_STAGES, levelAt, BOSS_TIME_LIMIT, TOTAL_LEVELS } from '../src/levels.js'
import { hasDog, dogPosition, dogBlocks, DOG_TIME_LIMIT, DOG_ROOMS, drunkOf, DOG_SHARE } from '../src/dog.js'
import { CHATTER, CHATTER_CATEGORIES, pickChatter } from '../src/character.js'
import { materialOfRoom } from '../src/bumpers.js'
import { UI } from '../src/i18n.js'

const advance = (g, n) => {
  for (let i = 0; i < n; i++) g.step()
}
const lostGame = (data) => {
  const g = new Game(3, false, 'smart', { bottles: data.run.bottles, supports: data.run.supports })
  g.ended = true
  return g
}

test('revive: needs 3 drinks, costs 3, keeps streak and score, once per run, saved immediately', () => {
  const data = career({})
  Object.assign(data.run, { round: 3, score: 900, streak: 4, bottles: 4,
    bottleTypes: ['classic', 'xl', 'zen', 'xl'] })
  const g = lostGame(data)
  assert.equal(canRevive(data, g), true)
  const res = reviveRun(data, g)
  assert.deepEqual(res, { ok: true, index: 3 })
  assert.equal(data.run.bottles, 4 - REVIVE_COST)
  assert.equal(data.run.streak, 4)
  assert.equal(data.run.score, 900)
  assert.equal(data.run.round, 3)
  assert.equal(data.run.revived, true)
  assert.equal(data.run.retried, true, 'the replay counts as a retried attempt for SR')
  // Persisted flag: a reload cannot refund the drinks or grant a second revive
  const reloaded = career(JSON.parse(JSON.stringify(data)))
  assert.equal(reloaded.run.revived, true)
  assert.equal(reloaded.run.bottles, 1)
  assert.deepEqual(reloaded.run.bottleTypes, ['xl'])
  data.run.bottles = 5
  assert.equal(canRevive(data, g), false, 'only one revive per run')
  assert.deepEqual(reviveRun(data, g), { ok: false })
  assert.equal(data.run.bottles, 5)
  // New run restores it
  resetRun(data)
  assert.equal(data.run.revived, false)
})

test('revive is refused with under 3 drinks, on a win, or while the stage is still running', () => {
  const data = career({})
  data.run.bottles = 2
  assert.equal(canRevive(data, lostGame(data)), false)
  data.run.bottles = 3
  const live = new Game(3, false)
  assert.equal(canRevive(data, live), false)
  const won = lostGame(data)
  won.hits = 150
  assert.equal(canRevive(data, won), false)
  assert.equal(career({ run: { revived: 'yes' } }).run.revived, false, 'old or invalid saves read as not revived')
  assert.equal(career({}).run.revived, false)
})

test('the Run Over dialog offers Revive only when it is allowed (en + es)', () => {
  const data = career({})
  data.run.bottles = 3
  const g = lostGame(data)
  g.score = undefined
  assert.match(results(g, data, 'en'), /data-action="revive"[^>]*>.*Scrub for \+1 life \(−3 drinks\)/)
  assert.match(results(g, data, 'es'), /Fregar por \+1 vida \(−3 bebidas\)/)
  data.run.bottles = 2
  assert.doesNotMatch(results(g, data, 'en'), /data-action="revive"/)
  data.run.bottles = 5
  data.run.revived = true
  assert.doesNotMatch(results(g, data, 'en'), /data-action="revive"/)
  assert.match(results(g, data, 'en'), /data-action="newrun"/)
})

test('result card: no New Run after a win, two-tap New Run beside Revive, one big one when the run is over', () => {
  const data = career({})
  data.run.bottles = 3
  const actions = (g, view) => results(g, data, 'en', view).split('class="result-actions">')[1]
  const won = lostGame(data)
  won.hits = 150
  won.score = { points: 100, time: 8, runScore: 100, streak: 1, bottles: 3, supports: 3 }
  assert.match(actions(won), /class="stepped big" data-action="next".*<div class="secondary"><button[^>]*data-action="ranking"/)
  assert.doesNotMatch(actions(won), /newrun/)
  const lost = lostGame(data)
  assert.match(actions(lost), /class="stepped big revive" data-action="revive".*<div class="secondary">.*data-action="ranking".*class="stepped newrun" data-action="newrun".*New Run/)
  assert.match(actions(lost, { confirmNew: true }), /newrun confirm[^>]*data-action="newrun">.*Tap again to confirm/)
  data.run.revived = true
  assert.match(actions(lost), /class="stepped big" data-action="newrun".*New Run.*<div class="secondary">.*data-action="ranking"/)
  assert.equal(actions(lost).match(/data-action="newrun"/g).length, 1)
})

// Synthetic landings: where drops of a lost attempt came to rest.
const LANDINGS = [{ x: 3.4, volume: 9 }, { x: 4.6, volume: 30 }, { x: 5.6, volume: 4 }]

test('cleaning phase: Scrub three times, each pass is short, then the stage restarts fresh', () => {
  const g = new Game(3, false, 'smart', { mop: { puddles: LANDINGS } })
  assert.ok(g.mop && g.wetSpots.length === LANDINGS.length)
  const spots = g.wetSpots.length
  // Cannot shoot while mopping
  g.tap(true)
  advance(g, 30)
  assert.equal(g.spent, 0)
  for (let pass = 1; pass <= MOP_PASSES; pass++) {
    assert.equal(g.mopPress(), true)
    assert.equal(g.mopPress(), false, 'a pass in progress cannot be restarted')
    let frames = 0
    while (g.mop.cleaning && frames < 400) {
      g.step()
      frames++
    }
    assert.ok(frames * STEP > 1.05 && frames * STEP <= MOP_PASS_MAX + STEP, `pass ${pass} took ${frames * STEP}s`)
    assert.equal(g.mop.done, pass)
    assert.ok(g.wetSpots.length <= spots - pass)
  }
  assert.equal(g.mopPress(), false)
  assert.equal(g.mop.complete, false)
  advance(g, 80)
  assert.equal(g.mop.complete, true)
  g.endMop()
  assert.equal(g.mop, null)
  assert.equal(g.time, 0)
  assert.equal(g.wetSpots.length, 0)
  g.tap(true)
  advance(g, 20)
  assert.ok(g.spent > 0, 'play resumes')
})

test('revive lowers the actor once and the brush contacts each puddle with planted feet', () => {
  const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
  for (const motion of [true, false]) {
    for (const seed of [9, 58, 21, 10, 145, 4]) {
      const g = new Game(0, motion, 'smart', { seed, orderVersion: 2, mop: { puddles: LANDINGS } })
      g.aspect = 1.7
      const before = cleaningPose(g, g.time)
      assert.equal(before.mop.y, motion ? g.level.rope?.y || 0 : 0)
      if (motion) {
        assert.equal(g.mopPress(), false)
        while (!g.mopReady) g.step()
      }
      assert.equal(g.wetSpots.length, 3)
      for (let pass = 0; pass < MOP_PASSES; pass++) {
        assert.equal(g.mopPress(), true)
        const spot = g.mop.spots[pass]
        const visited = new Set()
        let planted
        while (g.mop.cleaning) {
          const p = cleaningPose(g, g.time)
          assert.equal(p.mood, 'sad')
          assert.equal(p.mop.y, 0)
          if (p.mop.contact) {
            const feet = [p.backFoot, p.frontFoot].map(([x, y]) => [p.mop.x + x * g.aspect / 100, y])
            if (planted) assert.deepEqual(feet, planted)
            planted = feet
            assert.equal(p.mop.brush[1] + 4, 0, 'bristles are at the floor')
            assert.ok(Math.abs(distance(p.grip, p.mop.brush) - 105) < 1e-8)
            assert.ok(Math.abs(distance(p.farHand, p.mop.brush) - 85) < 1e-8)
            assert.ok(Math.abs(distance(p.mop.handle, p.mop.brush) - 122) < 1e-8)
            if (Math.abs(p.mop.tipX - spot.x) < 0.02) visited.add(spot)
          }
          g.step()
        }
        assert.equal(visited.size, 1)
        assert.equal(g.wetSpots.length, 2 - pass)
      }
      assert.equal(g.mopPress(), false)
    }
  }
})

test('mop targets are the real landings, merged within a mop head and walked in order', () => {
  const near = [{ x: 6.0, volume: 4 }, { x: 4.0, volume: 4 }, { x: 4.3, volume: 4 }, { x: 8.0, volume: 4 }]
  const g = new Game(0, false, 'smart', { mop: { puddles: near } })
  assert.deepEqual(g.wetSpots.map((f) => [f.x, f.volume]), near.map((f) => [f.x, f.volume]))
  for (const f of g.wetSpots) assert.equal(f.radius, puddleRadius(f.volume))
  const r = puddleRadius(4)
  const spans = g.mop.order.map((t) => [t.from, t.to])
  assert.equal(spans.length, 3, 'the two neighbouring landings share a stroke')
  for (const [[from, to], x, y] of [[spans[0], 4.0, 4.3], [spans[1], 6, 6], [spans[2], 8, 8]]) {
    assert.ok(Math.abs(from - (x - r)) < 1e-9 && Math.abs(to - (y + r)) < 1e-9)
  }
  for (let pass = 0; pass < MOP_PASSES; pass++) {
    assert.equal(g.mopPress(), true)
    advance(g, 300)
  }
  assert.equal(g.wetSpots.length, 0)
  // Behind and ahead of the stickman: the nearer side first, then one walk the other way.
  const both = mopPlan(g.level, [8, 1.4, 4].map((x) => ({ x, volume: 4, radius: r })))
  assert.deepEqual(both.order.map((t) => Math.round((t.from + t.to) / 2)), [1, 4, 8])
})

test('a lone puddle shrinks on every tap; crowded floors keep the scrub short', () => {
  const g = new Game(0, false, 'smart', { mop: { puddles: [{ x: 5, volume: 200 }] } })
  let left = 0
  for (let pass = 1; pass <= MOP_PASSES; pass++) {
    g.mopPress()
    advance(g, 140)
    const cleaned = g.mop.spots[0].cleaned
    assert.ok(cleaned > left)
    left = cleaned
  }
  assert.equal(left, 1)
  const many = Array.from({ length: 14 }, (_, i) => ({ x: 0.6 + i * 0.75, volume: 3 }))
  const crowded = new Game(0, false, 'smart', { mop: { puddles: many } })
  for (const p of crowded.mop.passes) assert.ok(p.duration <= MOP_PASS_MAX)
  for (let pass = 0; pass < MOP_PASSES; pass++) {
    assert.equal(crowded.mopPress(), true)
    let frames = 0
    while (crowded.mop.cleaning) { crowded.step(); frames++ }
    assert.ok(frames * STEP <= MOP_PASS_MAX + STEP)
  }
})

test('the mop never goes through a wall or the toilet', () => {
  const level = { x: 9.3, wall: [6, 2.3] }
  const plan = mopPlan(level, [4, 5.8, 7.5, 11].map((x) => ({ x, volume: 4, radius: puddleRadius(4) })))
  for (const t of plan.order) assert.ok(t.to <= mopLimit(level) + 1e-9 && t.station <= mopLimit(level) - 0.6)
  assert.deepEqual(plan.spots.map((s) => s.left !== null), [true, true, false, false])
})

test('no floor misses: no invented puddles and no scrubbing', () => {
  const g = new Game(0, true, 'smart', { mop: { puddles: [] } })
  assert.equal(g.wetSpots.length, 0)
  assert.equal(g.mopPress(), false)
  advance(g, 80)
  assert.equal(g.mop.complete, true)
  g.endMop()
  assert.equal(g.mop, null)
})

test('revive saves where the stream really landed, including drops still on the way down', () => {
  const data = career({ seed: 1 })
  const lost = new Game(0, false, 'classic', { seed: 1 })
  lost.angle = 18
  lost.power = 30
  lost.tap(true)
  for (let i = 0; i < 6000 && !lost.ended; i++) lost.step()
  assert.ok(lost.ended && !lost.rating)
  assert.equal(reviveRun(data, lost).ok, true)
  const saved = data.run.cleaning.puddles
  assert.ok(saved.length)
  const volume = (list) => list.reduce((n, f) => n + f.volume, 0)
  assert.ok(volume(saved) >= volume(lost.wetSpots) - 0.1)
  const next = new Game(0, false, 'classic', { seed: 1, mop: data.run.cleaning })
  assert.deepEqual(next.wetSpots.map((f) => f.x), saved.map((f) => f.x))
})

test('anti-probe: the bowl/wind jump at most twice per stage, on bursts 3 and 6 only', () => {
  const g = new Game(5, false)
  g.angle = 12
  const jumps = []
  let lastX = 0,
    lastW = 0
  for (let burst = 1; burst <= 10; burst++) {
    g.tap(true)
    advance(g, MIN_BURST * 3)
    g.tap(false)
    advance(g, MIN_BURST * 3)
    const moved = g.level.xShift !== lastX || g.level.windShift !== lastW
    if (moved) jumps.push(burst)
    lastX = g.level.xShift
    lastW = g.level.windShift
    if (g.spent >= TANK) break
  }
  assert.ok(jumps.length <= MAX_SHIFTS)
  assert.ok(jumps.every((b) => b === 3 || b === 6), 'jumps at bursts ' + jumps)
  assert.ok(g.shifts <= MAX_SHIFTS)
  // The jump itself is gentler than before
  const h = new Game(0, false)
  h.bursts = 2
  h.level.xShift = 0
  h.level.windShift = 0
  for (let i = 0; i < 40; i++) {
    const f = new Game(0, false)
    f.bursts = 3
    f.triggerAntiProbe()
    assert.ok(Math.abs(f.level.xShift) <= 0.4 + 1e-9 && Math.abs(f.level.windShift) <= 2 + 1e-9)
  }
})

test('rim splash-back: some drops on the inner lip fall in, by chance, capped at 8% of the tank', () => {
  const lipDrop = (g) => ({
    x: targetX(g.level, g.time) - 0.45 * (g.level.scale || 1),
    y: RIM + 0.03,
    vx: 0.5,
    vy: -4,
    id: 3,
    age: 0.7,
  })
  const hit = { type: 'rim', nx: 0, ny: 1, t: 0 }
  const yes = new Game(9, false, 'classic', { rand: () => 0 })
  yes.splash(lipDrop(yes), hit)
  assert.equal(yes.hits, 1)
  assert.equal(yes.leaks, 1)
  const no = new Game(9, false, 'classic', { rand: () => 0.999 })
  no.splash(lipDrop(no), hit)
  assert.equal(no.hits, 0)
  // Far from the lip, on the lid or at the base: never
  const far = new Game(9, false, 'classic', { rand: () => 0 })
  far.splash({ ...lipDrop(far), x: targetX(far.level, 0) + 0.9 }, hit)
  assert.equal(far.hits, 0)
  // Cap
  const capped = new Game(9, false, 'classic', { rand: () => 0 })
  for (let i = 0; i < MAX_LEAKS + 10; i++) capped.splash(lipDrop(capped), hit)
  assert.equal(capped.hits, MAX_LEAKS)
  assert.ok(MAX_LEAKS / TANK <= 0.08)
  // Sample the full probability interval deterministically.
  let wins = 0
  for (let i = 0; i < 400; i++) {
    const g = new Game(9, false, 'classic', { rand: () => i / 400 })
    g.splash(lipDrop(g), hit)
    wins += g.hits
  }
  assert.ok(wins >= 12 && wins <= 60, 'leak rate ' + wins / 400)
})

test('guard dog: stages 15+ only, never back to back, blocks the stream, 25 s clock ends the stage', () => {
  for (const seed of [0, 1, 7, 99, 20240607]) {
    let dogs = 0
    for (let i = 0; i < 300; i++) {
      const l = levelAt(i, seed)
      if (i < 14) assert.equal(l.dog, undefined, 'no dog before stage 15')
      if (l.dog) {
        dogs++
        assert.ok(DOG_ROOMS.has(l.room), `dog in room ${l.room}: only at home or in a public restroom`)
        assert.equal(l.timeLimit, DOG_TIME_LIMIT)
        assert.equal(DOG_TIME_LIMIT, 25)
        assert.ok(!levelAt(i - 1, seed).dog, 'never two dog stages in a row')
      } else if (!l.boss && !l.pest) assert.equal(l.timeLimit, undefined)
    }
    // Measured over seeds 0..29: 3..17 dog stages in 300 now that only 7 rooms qualify.
    assert.ok(dogs >= 1 && dogs <= 40, `seed ${seed}: ${dogs} dog stages in 300`)
  }
  assert.deepEqual(levelAt(40, 5), levelAt(40, 5), 'deterministic per seed')
  // Schedule: indoors at first, comes and goes, and is outside well under half of the 25 s
  const dog = { seed: 4242 }
  assert.equal(dogBlocks(dog, 0), false)
  let blocked = 0,
    flips = 0,
    prev = false
  for (let t = 0; t < 25; t += 0.01) {
    const b = dogBlocks(dog, t)
    if (b) blocked += 0.01
    if (b !== prev) flips++
    prev = b
  }
  assert.ok(blocked > 2 && blocked < 10, 'dog blocks ' + blocked.toFixed(1) + ' s of 25')
  assert.ok(flips >= 4, 'it runs out and in several times')
  for (const p of [0, 3, 7, 11]) assert.ok(dogPosition(dog, p) >= 0 && dogPosition(dog, p) <= 1)
  assert.equal(dogPosition(null, 3), 0)

  // Find a dog stage and check the gameplay rules
  let index = 14
  while (!levelAt(index, 0).dog) index++
  const g = new Game(index, false, null, { seed: 0 })
  assert.ok(g.level.dog)
  assert.equal(g.timeLeft, 25)
  // find a moment when the dog is out and press: nothing is fired
  while (!g.dogBlocked) g.step()
  g.tap(true)
  advance(g, 30)
  assert.equal(g.spent, 0, 'cannot pee while the dog is out')
  assert.equal(g.firing, false)
  // once it is back indoors firing works, and the dog interrupts a held stream
  while (g.dogBlocked) g.step()
  g.tap(true)
  advance(g, 6)
  assert.ok(g.spent > 0)
  for (let n = 0; n < 1000 && !g.dogBlocked && !g.ended; n++) g.step()
  assert.ok(g.dogBlocked)
  g.step()
  assert.equal(g.firing, false, 'a running stream is cut when the dog appears')
  // clock: at 25 s without reaching the goal the stage is lost
  const timed = new Game(index, false, null, { seed: 0 })
  advance(timed, 120 * 26)
  assert.equal(timed.timeUp, true)
  assert.ok(timed.ended && timed.rating === 0, 'timed out')
  assert.ok(timed.endQuote.length > 0)
  assert.equal(timed.spent, 0, 'idle player never fired')
})

test('guard-dog stages can be cleared inside 25 seconds by a patient player', () => {
  const found = []
  for (const seed of [0, 1, 2, 3]) {
    for (let i = 14; i < 160 && found.length < 6; i++) if (levelAt(i, seed).dog) found.push([i, seed])
  }
  assert.ok(found.length >= 4)
  for (const [index, seed] of found) {
    const g = new Game(index, false, null, { seed })
    g.aspect = 1
    const l = g.level
    const player = bodyCollider(g)
    const angles = l.weather === 'lowgrav' ? [16, 24, 32, 40, 48, 56, 64] : [30, 36, 42, 48, 54, 60, 66, 72]
    const aim = () => {
      let bestErr = 0.22,
        best = null
      for (const angle of angles)
        for (let power = 40; power <= 100; power += 2) {
          const f = predict(l, g.time, angle, power, g.stamina, player)
          if (f.type !== 'water') continue
          const err = Math.abs(f.path.at(-1).x - targetX(l, g.time + f.age))
          if (err < bestErr) {
            bestErr = err
            best = { angle, power }
          }
        }
      return best
    }
    for (let frame = 0; frame < 120 * 30 && !g.ended; frame++) {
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
    assert.ok(g.ended)
    assert.ok(g.rating >= 1, `dog stage ${index + 1} (seed ${seed}) lost: ${g.accuracy}% / ${g.level.goals[0]}% at ${g.time.toFixed(1)}s`)
    assert.ok(g.time <= 25.3, `cleared after ${g.time.toFixed(1)}s`)
  }
})

test('drunk stickman: from stage 7, 0.3..1, sways the stream and the preview identically', () => {
  let drunk = 0,
    total = 0
  for (const seed of [0, 3, 11, 77]) {
    for (let i = 0; i < 200; i++) {
      const l = levelAt(i, seed)
      if (i < 6) assert.equal(l.drunk, undefined, 'sober before stage 7')
      // Men's-room stages are never drunk: the share is counted over the others.
      if (i >= 6 && !l.boss) {
        total++
        if (l.drunk) {
          drunk++
          assert.ok(l.drunk >= 0.3 && l.drunk <= 1)
        }
      }
    }
  }
  assert.ok(drunk / total > 0.25 && drunk / total < 0.45, 'about a third of stages: ' + drunk / total)
  assert.ok(drunkOf(7, 1) === drunkOf(7, 1))
  const sober = { weather: 'calm' }
  const light = { weather: 'calm', drunk: 0.3 },
    heavy = { weather: 'calm', drunk: 1 }
  assert.equal(drunkSway(sober, 3), 0)
  let maxL = 0,
    maxH = 0
  for (let t = 0; t < 30; t += 0.05) {
    maxL = Math.max(maxL, Math.abs(drunkSway(light, t)))
    maxH = Math.max(maxH, Math.abs(drunkSway(heavy, t)))
  }
  assert.ok(maxH > 2 * maxL && maxH <= 4.21, `light ${maxL.toFixed(2)} heavy ${maxH.toFixed(2)}`)
  assert.notEqual(effectiveShot(48, 68, 100, heavy, 1.3).angle, effectiveShot(48, 68, 100, sober, 1.3).angle)
  // Visual: heavier drunk = bigger body reel, mood is "drunk" when idle
  const g = new Game(8, true)
  g.level.drunk = 1
  assert.equal(pose(g, 1).mood, 'drunk')
  assert.equal(pose(g, 1).drunk, 1)
  assert.notEqual(pose(g, 0.5).shotAngle, pose(g, 2).shotAngle)
  const h = new Game(8, true)
  h.level.drunk = 0
  assert.equal(pose(h, 1).drunk, 0)
  // Preview and live stream share one function, so the launch angle of a drop is the swayed angle
  const live = new Game(8, false)
  live.level.drunk = 0.8
  advance(live, 77)
  live.angle = 50
  live.power = 70
  const deg = (d) => Math.atan2(d.vy, d.vx) * (180 / Math.PI)
  const visual = pose(live, live.time).shotAngle
  const center = launch(50, 70, 100, 0, live.level, live.time, live.activeSwayScale, 1)
  assert.ok(Math.abs(visual - deg(center)) < 1e-9)
  const preview = predict(live.level, live.time, 50, 70, 100)
  assert.deepEqual(preview.path[0], { x: center.x, y: center.y })
  for (let i = 0, time = live.time; i < 3; i++, time += STEP) {
    assert.equal(fly(center, live.level, time), undefined)
  }
  assert.deepEqual(preview.path[1], { x: center.x, y: center.y })
  const drunkDrop = launch(50, 70, 100, 0.35, live.level, live.time, 1, 1)
  const soberDrop = launch(50, 70, 100, 0.35, { ...live.level, drunk: 0 }, live.time, 1, 1)
  assert.ok(Math.abs(deg(drunkDrop) - deg(soberDrop) - drunkSway(live.level, live.time)) < 1e-9)
  assert.notEqual(drunkSway(live.level, live.time), 0)
  // and the live game emits exactly that drop
  live.tap(true)
  const d = live.drops[0]
  assert.ok(Math.abs(deg(d) - deg(drunkDrop)) < 1e-9)
})
test('dogs never appear in space rooms or any non home/restroom room, across seeds and both campaign orders', () => {
  assert.deepEqual([...DOG_ROOMS].sort((a, b) => a - b), [0, 1, 2, 9, 12, 17, 23, 40, 41])
  const SPACE = [13, 19, 34, 36]
  for (const orderVersion of [1, 2])
    for (let seed = 0; seed <= 1000; seed++)
      for (let i = 0; i < 120; i++) {
        const l = levelAt(i, seed, 'en', orderVersion)
        if (SPACE.includes(l.room)) assert.ok(!l.dog, `space room ${l.room} got a dog (seed ${seed}, stage ${i}, order ${orderVersion})`)
        if (l.dog) assert.ok(DOG_ROOMS.has(l.room), `room ${l.room} got a dog (seed ${seed}, stage ${i})`)
      }
})

test('a guard-dog stage is never also a drunk stage', () => {
  for (const seed of [0, 1, 2, 3, 4, 5]) {
    for (let i = 0; i < 300; i++) {
      const l = levelAt(i, seed)
      assert.ok(!(l.dog && l.drunk), `stage ${i} seed ${seed}`)
    }
  }
})

test('drunk stickman can still clear the stage with a patient aim', () => {
  const g = new Game(8, false, null, { seed: 0 })
  g.level.drunk = 1
  g.aspect = 1
  const l = g.level
  const player = bodyCollider(g)
  const aim = () => {
    let bestErr = 0.22,
      best = null
    for (const angle of [30, 36, 42, 48, 54, 60, 66, 72])
      for (let power = 40; power <= 100; power += 2) {
        const f = predict(l, g.time, angle, power, g.stamina, player)
        if (f.type !== 'water') continue
        const err = Math.abs(f.path.at(-1).x - targetX(l, g.time + f.age))
        if (err < bestErr) {
          bestErr = err
          best = { angle, power }
        }
      }
    return best
  }
  for (let frame = 0; frame < 120 * 110 && !g.ended; frame++) {
    if (g.spent < TANK && frame % 12 === 0) {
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
  assert.ok(g.ended && g.rating >= 1, `drunk stage lost with ${g.accuracy}%`)
})

test('chatter: every category exists in EN and ES with several lines; self-hits get a telling-off', () => {
  for (const lang of ['en', 'es']) {
    assert.deepEqual(Object.keys(CHATTER[lang]).sort(), [...CHATTER_CATEGORIES].sort())
    for (const cat of CHATTER_CATEGORIES) {
      assert.ok(CHATTER[lang][cat].length >= 2, `${lang}.${cat}`)
      assert.ok(pickChatter(cat, lang).length > 0)
    }
    for (const cat of ['tauntAim', 'tauntSelf', 'hard', 'drunk', 'dog']) assert.ok(CHATTER[lang][cat].length >= 4)
  }
  // never the same line twice in a row
  for (let i = 0; i < 60; i++) {
    const a = pickChatter('tauntSelf', 'en')
    assert.notEqual(pickChatter('tauntSelf', 'en'), a)
  }
  for (const zone of ['head', 'body', 'leg']) {
    const g = new Game(0, false, null, { lang: 'en' })
    g.splash({ x: 2.7, y: 1, vx: 0, vy: -2, id: 1, age: 0.3 }, { type: 'self', zone, nx: 0, ny: 1 })
    assert.ok(CHATTER.en.tauntSelf.includes(g.speech.text), `${zone}: ${g.speech.text}`)
    assert.equal(g.selfHits, 1)
  }
  // Rate-limited: a second self hit right away stays quiet; a win quote is never replaced by chatter
  const g = new Game(0, false)
  g.splash({ x: 2.7, y: 1, vx: 0, vy: -2, id: 1, age: 0.3 }, { type: 'self', zone: 'leg', nx: 0, ny: 1 })
  const first = g.speech.text
  g.splash({ x: 2.7, y: 1, vx: 0, vy: -2, id: 2, age: 0.3 }, { type: 'self', zone: 'leg', nx: 0, ny: 1 })
  assert.equal(g.speech.text, first)
  g.endSpeech('win')
  const quote = g.speech.text
  g.say('hurry', { priority: 4 })
  assert.equal(g.speech.text, quote)
  // Intro line on a hard stage / a drunk stage / a dog stage
  const hard = new Game(30, false, null, { seed: 0 })
  hard.level.drunk = 0.9
  advance(hard, 100)
  assert.ok(CHATTER.en.drunkHeavy.includes(hard.speech.text), hard.speech.text)
})

test('every room has a surface material; the campaign visits each room exactly once', () => {
  const kinds = new Set()
  for (let room = 0; room < TOTAL_LEVELS; room++) kinds.add(materialOfRoom(room))
  for (const k of ['tile', 'metal', 'ice', 'wood', 'neon', 'circus'])
    assert.ok(kinds.has(k), 'material ' + k + ' is used')
  assert.equal(materialOfRoom(13), 'metal', 'spaceship lab')
  assert.equal(materialOfRoom(14), 'ice', 'ice cave')
  assert.equal(materialOfRoom(16), 'wood', 'ship deck')
  const counts = new Array(TOTAL_LEVELS).fill(0)
  const own = Array.from({ length: TOTAL_LEVELS }, (_, i) => i).filter((i) => !RESTROOM_STAGES.includes(i))
  for (const i of own) counts[levelAt(i).room]++
  assert.ok(counts.every((n) => n <= 1))
  assert.equal(counts.reduce((a, b) => a + b), own.length)
})

test('new UI strings exist in EN and ES', () => {
  for (const key of [
    'reviveBtn', 'reviveNote', 'revivedNote', 'mopBtn', 'mopBusy', 'mopHint', 'mopReady', 'clockLabel', 'dogNote',
    'dogWait', 'timeUpNote', 'drunk_light', 'drunk_medium', 'drunk_heavy', 'drunkNote',
  ]) {
    assert.ok(UI.en[key] && UI.es[key], key)
  }
  assert.equal(DOG_SHARE > 0.1 && DOG_SHARE < 0.3, true)
})

test('every campaign has distinct rooms outside the men\'s-room visits, fourteen boss stages, and a dog from room 15', () => {
  for (let seed = 0; seed <= 1000; seed++) {
    const levels = Array.from({ length: TOTAL_LEVELS }, (_, index) => levelAt(index, seed))
    const own = levels.filter((_, i) => !RESTROOM_STAGES.includes(i))
    assert.equal(new Set(own.map(l => l.room)).size, own.length)
    assert.equal(levels.filter(l => l.boss).length, 14)
    // A few legacy orders have every late dog room under a men's-room visit: one earlier dog stands in.
    const late = levels.slice(14).some(l => l.dog)
    assert.ok(late || levels.filter(l => l.dog).length === 1)
    levels.forEach((level, index) => {
      if (index < 6) assert.ok(!level.drunk)
      if (index < 14 && late) assert.ok(!level.dog)
      if (level.dog) assert.equal(level.timeLimit, 25)
      if (level.boss) assert.equal(level.timeLimit, BOSS_TIME_LIMIT)
      if (level.boss) assert.ok(!level.dog && !level.drunk)
    })
  }
})

test('a paid scrub survives save/load and rejects other actions', () => {
  const data = career({ seed: 1 })
  const lost = new Game(0, false, 'classic')
  lost.ended = true
  assert.equal(reviveRun(data, lost).ok, true)
  assert.deepEqual(data.run.cleaning.puddles, [], 'no misses, no puddles')
  data.run.cleaning.puddles = LANDINGS
  data.run.cleaning.done = 2
  const loaded = career(JSON.parse(JSON.stringify(data)))
  const attempt = new Game(0, false, loaded.run.cleaning.toilet, {
    mop: loaded.run.cleaning, bottles: loaded.run.bottles,
  })
  assert.equal(attempt.mop.done, 2)
  assert.equal(attempt.useSupport(), false)
  assert.equal(attempt.drink(), false)
  attempt.endMop()
  assert.ok(attempt.mop)
  assert.equal(attempt.mopPress(), true)
  assert.equal(attempt.mopPress(), false)
  advance(attempt, 340)
  assert.equal(attempt.mop.done, 3)
  attempt.endMop()
  assert.equal(attempt.mop, null)
  assert.equal(loaded.run.bottles, 0)
  assert.equal(reviveRun(loaded, lost).ok, false)
})

test('a boss cuts a held stream and the deadline is exactly 3000 ticks', () => {
  const index = Array.from({length: TOTAL_LEVELS}, (_, i) => i).find(i => levelAt(i).boss)
  const game = new Game(index, false)
  while (!game.bossState.looking) game.step()
  game.tap(true)
  assert.equal(game.spent, 0)
  while (game.bossState.looking) game.step()
  game.tap(true)
  assert.ok(game.firing)
  for (let i = 0; i < 600 && !game.bossState.looking && !game.ended; i++) game.step()
  assert.ok(game.bossState.looking)
  game.step()
  assert.equal(game.firing, false)
  const idle = new Game(index, false)
  advance(idle, BOSS_TIME_LIMIT * 120 - 1)
  assert.equal(idle.timeUp, false)
  idle.step()
  assert.equal(idle.timeUp, true)
  idle.tap(true)
  assert.equal(idle.spent, 0)
})

test('legacy and fully shuffled runs retain their stage across retry, scrub and reload', async () => {
  const { resetRun, retryRun, reloadPenalty } = await import('../src/ranking.js')
  const data = career({ seed: 23, run: { round: 0, score: 200 } })
  assert.equal(data.run.orderVersion, 1)
  assert.equal(levelAt(0, data.seed, 'en', data.run.orderVersion).room, 0)
  const priorSeed = data.seed
  resetRun(data)
  assert.equal(data.run.orderVersion, 3)
  assert.notEqual(data.seed, priorSeed)
  data.seed = 23
  const stage = (save) => new Game(save.run.round, false, null, {
    seed: save.seed, orderVersion: save.run.orderVersion,
  })
  const g = stage(data)
  assert.notEqual(g.level.room, 0)
  assert.ok(retryRun(data, g).ok)
  data.run.active = true
  const loaded = career(JSON.parse(JSON.stringify(data)))
  assert.equal(reloadPenalty(loaded), 'retry')
  assert.deepEqual(stage(loaded).level, g.level)
  g.ended = true
  assert.ok(reviveRun(loaded, g).ok)
  const cleaning = career(JSON.parse(JSON.stringify(loaded)))
  assert.equal(cleaning.run.cleaning.done, 0)
  assert.equal(reloadPenalty(cleaning), null)
  assert.deepEqual(stage(cleaning).level, g.level)
})

test('tankless and low toilets do not shatter drops in mid-air above their rear', async () => {
  const { ceramicFor, STEP } = await import('../src/physics.js')
  const { TOILETS, TOILET_MATERIALS, toiletForRoom } = await import('../src/toilets.js')
  const { TOILET_NAMES, MATERIAL_NAMES } = await import('../src/i18n.js')

  for (const tl of TOILETS) {
    assert.ok(TOILET_NAMES.en[tl.id] && TOILET_NAMES.es[tl.id], tl.id + ' name')
    assert.ok(MATERIAL_NAMES.en[tl.id] && MATERIAL_NAMES.es[tl.id], tl.id + ' material name')
    assert.equal(TOILET_MATERIALS[tl.id].fxColors.length, 3, tl.id + ' fx colors')
    assert.ok(ceramicFor(tl.id).pts.length >= 8, tl.id + ' collider')
  }
  for (let room = 0; room < TOTAL_LEVELS; room++) {
    const id = toiletForRoom(room, null)
    assert.ok(TOILETS.some((t) => t.id === id) || (room === 42 && id === 'haunted'), `room ${room} -> ${id}`)
  }

  // A drop flying straight across y = 1.45 m behind the bowl (x = 9.3 + 0.65 = 9.95)
  // must clear tankless/low toilets (hover, smart, squat) without shattering,
  // while hitting classic's tall cistern.
  const hitAt145 = (toilet) => {
    const level = { x: 9.3, scale: 1, lift: 0, weather: 'calm', toilet }
    const d = { x: 9.65, y: 1.45, vx: 6, vy: 0, age: 0 }
    for (let i = 0; i < 30; i++) {
      const hit = fly(d, level, i * STEP)
      if (hit) return hit.type
    }
    return null
  }
  assert.equal(hitAt145('hover'), null)
  assert.equal(hitAt145('smart'), null)
  assert.equal(hitAt145('squat'), null)
  assert.equal(hitAt145('classic'), 'lid')
})

test('flying pests scare the stickman (blocking stream), run on a 15s timer, and stay winnable', async () => {
  const { PEST_ROOMS, pestState, PEST_TIME_LIMIT } = await import('../src/pests.js')
  assert.equal(PEST_TIME_LIMIT, 15)
  assert.ok(!PEST_ROOMS[26], 'office boss room 26 should not double as a pest room')
  assert.ok(UI.en.pestWait && UI.es.pestWait && UI.en.pestNote && UI.es.pestNote)

  // Schedule caps blocked time inside 15s and toggles clear/swarm states
  const pest = { seed: 42 }
  let blocked = 0, flips = 0, prev = false
  for (let i = 0; i < 120 * 15; i++) {
    const st = pestState(pest, i / 120)
    if (st.active) blocked += 1 / 120
    if (st.active !== prev) flips++
    prev = st.active
  }
  assert.ok(blocked > 1.2 && blocked < 6.0, `pest blocks ${blocked.toFixed(1)}s of 15s`)
  assert.ok(flips >= 2, 'bugs enter and leave several times')

  // Gameplay rule: the subway (room 12) has pest + 15s timer, blocks shooting during swarm, cuts held stream
  const subway = Array.from({ length: TOTAL_LEVELS }, (_, i) => i).find((i) => levelAt(i, 0).room === 12)
  const g = new Game(subway, false, null, { seed: 0 })
  assert.ok(g.level.pest && g.timeLeft === 15 && !g.level.drunk)
  while (!g.pestBlocked) g.step()
  g.tap(true)
  advance(g, 30)
  assert.equal(g.spent, 0, 'scared stickman refuses to pee while bugs are present')
  assert.equal(g.shotBlock, 'pestWait')
  while (g.pestBlocked) g.step()
  g.tap(true)
  advance(g, 6)
  assert.ok(g.spent > 0)
  for (let n = 0; n < 1000 && !g.pestBlocked && !g.ended; n++) g.step()
  assert.ok(g.pestBlocked)
  g.step()
  assert.equal(g.firing, false, 'active stream cuts immediately when bugs fly in')

  // Timer expires cleanly at 1800 ticks (15.0 s)
  const idle = new Game(subway, false, null, { seed: 0 })
  advance(idle, 1799)
  assert.equal(idle.timeUp, false)
  idle.step()
  assert.equal(idle.timeUp, true)

  // Winnability check on representative pest rooms (room 12, room 9, room 23)
  for (const room of [12, 9, 23]) {
    const index = Array.from({ length: TOTAL_LEVELS }, (_, i) => i).find((i) => levelAt(i, 0).room === room)
    const run = new Game(index, false, null, { seed: 0 })
    run.aspect = 1
    const l = run.level
    const player = bodyCollider(run)
    const angles = [30, 36, 42, 48, 54, 60, 66, 72]
    const aim = () => {
      let bestErr = 0.22, best = null
      for (const angle of angles)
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
    assert.ok(run.ended && run.rating >= 1, `pest room ${room} failed: ${run.accuracy}% / ${run.level.goals[0]}% at ${run.time.toFixed(1)}s`)
  }
})

test('back inner-lip rim splash-back deflects inward while respecting MAX_LEAKS', () => {
  const g = new Game(9, false, 'classic', { rand: () => 0 })
  const backLipDrop = {
    x: targetX(g.level, g.time) + 0.45 * (g.level.scale || 1),
    y: RIM + 0.03,
    vx: -0.5,
    vy: -4,
    id: 4,
    age: 0.7,
  }
  const hit = { type: 'rim', nx: 0, ny: 1, t: 0 }
  g.splash(backLipDrop, hit)
  assert.equal(g.hits, 1)
  assert.equal(g.leaks, 1)
  assert.ok(MAX_LEAKS <= 16)
})
