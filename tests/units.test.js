import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { G, STEP, WEATHER, launch, effectiveShot, acceleration } from '../src/physics.js'
import {
  M_PER_UNIT, SECONDS_PER_GAME_SECOND, STICKMAN_HEIGHT_M, STICKMAN_HEIGHT_UNITS,
  toMps, fromMps, toMps2, gravityMps2, exitSpeedMps, physicsReadout,
} from '../src/units.js'

const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg || ''} ${a} != ${b}`)

test('units: the scale comes from a 1.75 m stickman and conversions round-trip', () => {
  near(M_PER_UNIT, STICKMAN_HEIGHT_M / STICKMAN_HEIGHT_UNITS)
  near(SECONDS_PER_GAME_SECOND, Math.sqrt(M_PER_UNIT))
  for (const v of [0, 0.7, 3.34, 11.2, -4]) near(fromMps(toMps(v)), v)
})

test('units: calm gravity is exactly 9.81 m/s^2 and low gravity follows its multiplier', () => {
  near(gravityMps2({ weather: 'calm' }), 9.81)
  near(gravityMps2({}), 9.81)
  near(toMps2(G), 9.81)
  near(gravityMps2({ weather: 'lowgrav' }), 9.81 * WEATHER.lowgrav.gravity)
  // The displayed value is what the simulation really does to a drop.
  const drop = launch(48, 60, 100, 0, { weather: 'lowgrav' }, 0)
  near(toMps2(-drop.ay), gravityMps2({ weather: 'lowgrav' }))
})

test('units: the displayed exit speed is the speed of the launched drop', () => {
  for (const power of [10, 35, 68, 100])
    for (const spent of [0, 100, 180]) {
      const g = new Game(0, false)
      g.spent = spent
      g.power = power
      for (let i = 0; i < 40; i++) g.time += STEP
      const d = launch(g.angle, g.power, g.stamina, 0, g.level, g.time, g.activeSwayScale, g.activeSpeedBuff)
      near(exitSpeedMps(g), toMps(Math.hypot(d.vx, d.vy)), `power ${power} spent ${spent}`)
      near(exitSpeedMps(g), toMps(effectiveShot(g.angle, power, g.stamina, g.level, g.time).speed))
    }
})

test('read-out: idle it is the launch the current aim would give, and follows the sliders', () => {
  const g = new Game(0, false)
  for (const [angle, power] of [[48, 40], [20, 90]]) {
    g.angle = angle
    g.power = power
    const r = physicsReadout(g)
    const d = launch(angle, power, g.stamina, 0, g.level, g.time, g.activeSwayScale, g.activeSpeedBuff)
    assert.equal(r.live, false)
    near(r.v, exitSpeedMps(g))
    near(r.v0, exitSpeedMps(g))
    near(r.vx, toMps(d.vx))
    near(r.vy, toMps(d.vy))
    assert.ok(r.vy > 0 && r.ay < 0, 'up is positive')
    const a = acceleration(d, g.level, g.time)
    near(r.ax, toMps2(a.ax))
    near(r.ay, toMps2(a.ay))
  }
})

test('read-out: follows one airborne drop until it lands, then the newest, and keeps sweeping', () => {
  const g = new Game(0, false)
  g.tap(true)
  let followed = null
  let switches = 0
  const late = new Set()
  for (let i = 0; i < 360; i++) {
    g.step()
    if (!g.drops.length) continue
    const r = physicsReadout(g)
    const d = g.followed
    if (d !== followed) {
      if (followed) {
        assert.ok(!g.drops.includes(followed), 'switches only once the old one has left')
        assert.equal(d, g.drops.at(-1), 'to the newest')
        assert.ok(d.age < 0.1, 'just launched')
        switches++
      } else assert.equal(d, g.drops[0])
      followed = d
    }
    assert.ok(g.drops.includes(d) && d.y > 0, 'still in the air')
    assert.equal(r.live, true)
    assert.equal(r.vx, toMps(d.vx))
    assert.equal(r.vy, toMps(d.vy))
    near(r.v, toMps(Math.hypot(d.vx, d.vy)))
    near(r.a, Math.hypot(r.ax, r.ay))
    if (i >= 240) late.add(r.v.toFixed(1))
  }
  assert.ok(switches >= 1)
  assert.ok(late.size > 5, 'still moving in the third second')
})

test('read-out: a drop at rest in calm air is in free fall at 9.81 m/s^2; drag shows once it moves', () => {
  const g = new Game(0, false)
  g.drops = [{ x: 3, y: 2, vx: 0, vy: 0 }]
  assert.equal(g.level.weather || 'calm', 'calm')
  assert.ok(!g.level.wind && !g.level.gust && !g.level.windShift && !g.level.quake)
  const still = physicsReadout(g)
  near(still.a, 9.81)
  near(still.ax, 0)
  g.drops = [{ x: 3, y: 2, vx: 4, vy: 0 }]
  near(physicsReadout(g).ax, toMps2(-4 * WEATHER.calm.drag))
})
