import assert from 'node:assert/strict'
import test from 'node:test'
import { Game } from '../src/game.js'
import { bodyCollider, pose } from '../src/rig.js'
import { ORIGIN, TANK, originOf, predict, standY, targetX } from '../src/physics.js'

function span(a, b, expected) {
  const d = Math.hypot(a[0] - b[0], a[1] - b[1])
  assert.ok(Math.abs(d - expected) < 0.001, 'Limb length in cm: ' + d + ' vs ' + expected)
}

test('increasing wet-ground skid shows in the front foot and lean only with motion on', () => {
  const g = new Game(0, true)
  g.level.wetGround = true
  const steady = pose(g, g.time)
  const reduced = pose(g, g.time, false)
  const hits = () => {
    const collide = bodyCollider(g)
    const origin = originOf(g.level, g.time)
    return [0.1, 0.7, 1.55].map(height => collide(origin.x + 0.4, standY(g.level) + height, -1.2, 0))
  }
  const steadyHits = hits()
  assert.deepEqual(steadyHits.map(hit => hit?.zone), ['leg', 'leg', 'head'])
  g.level.skid = 0.3
  const slight = pose(g, g.time)
  g.level.skid = 0.85
  const unsteady = pose(g, g.time)
  assert.ok(slight.frontFoot[0] > steady.frontFoot[0])
  assert.ok(unsteady.frontFoot[0] > slight.frontFoot[0])
  assert.ok(unsteady.shoulders[0] < slight.shoulders[0])
  assert.deepEqual(unsteady.backFoot, steady.backFoot)
  assert.deepEqual(unsteady.grip, steady.grip)
  assert.equal(unsteady.shotAngle, steady.shotAngle)
  assert.deepEqual(pose(g, g.time, false), reduced)
  assert.deepEqual(hits(), steadyHits)
})

test('feet stay planted, hands stay on target and the joints keep their lengths', () => {
  for (const angle of [0, 8, 33, 48, 65, 82])
    for (const power of [10, 70, 100]) {
      const g = new Game(0)
      g.angle = angle
      g.power = power
      for (let frame = 0; frame < 325; frame++) {
        if (frame === 70) g.tap(true)
        if (frame === 180) g.tap(false)
        g.step()
        const p = pose(g, g.time)
        assert.deepEqual(p.backFoot, [-41, -10])
        assert.deepEqual(p.frontFoot, [9, -10])
        assert.ok(Math.hypot(p.grip[0], p.grip[1] + ORIGIN.y * 100) < 7)
        span(p.hip, p.frontKnee, 40)
        span(p.hip, p.backKnee, 40)
        span(p.backFoot, p.backKnee, 39)
        span(p.frontFoot, p.frontKnee, 39.5)
        span(p.shoulders, p.elbow, 34)
        span(p.elbow, p.grip, 33)
        span(p.farShoulder, p.farElbow, 31)
        span(p.farElbow, p.farHand, 32)
      }
    }
})

test('increasing power increases recoil, and recoil decays after release', () => {
  function fire(power) {
    const g = new Game(0)
    g.power = power
    g.tap(true)
    for (let i = 0; i < 44; i++) g.step()
    const kick = g.kick
    g.tap(false)
    for (let i = 0; i < 120; i++) g.step()
    assert.ok(Math.abs(g.kick) < 0.001)
    return kick
  }
  assert.ok(fire(100) > 2 * fire(35))
})

test('droplets leave floor marks only on misses, and splashes cannot score extra hits', () => {
  for (const badAim of [true, false]) {
    const g = new Game(0)
    if (badAim) {
      g.angle = 18
      g.power = 10
    }
    if (!badAim) g.power = 71
    g.tap(true)
    let water = TANK // total water available: the full tank plus whatever drinks refilled
    for (let i = 0; i < 3000 && !g.ended; i++) {
      if (!badAim && i % 6 === 0 && g.spent < TANK) {
        if (g.stamina < 60 && g.bottles > 0) {
          const before = g.spent
          if (g.drink()) water += before - g.spent
        }
        let bestErr = Infinity
        let bestPower = g.power
        for (let p = 50; p <= 100; p++) {
          const f = predict(g.level, g.time, g.angle, p, g.stamina)
          if (f.type !== 'water') continue
          const err = Math.abs(f.path.at(-1).x - targetX(g.level, g.time + f.age))
          if (err < bestErr) {
            bestErr = err
            bestPower = p
          }
        }
        g.power = bestPower
        if (!g.firing) g.tap(true)
      }
      g.step()
    }
    assert.ok(g.ended)
    if (badAim) {
      assert.equal(g.hits, 0)
      assert.equal(
        g.wetSpots.reduce((n, f) => n + f.volume, 0),
        TANK,
      )
    } else {
      assert.ok(g.hits <= water)
      assert.ok(g.rating >= 1 && g.cleared)
      // Floor marks come only from drops that actually missed (a drink can briefly shift the range), never from hits.
      const missed = g.misses.short + g.misses.far + g.misses.wall
      assert.equal(g.wetSpots.length > 0, missed > 0)
      assert.ok(missed <= water * 0.05)
    }
  }
})
