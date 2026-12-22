import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { G, STEP, WEATHER, launch, effectiveShot } from '../src/physics.js'
import {
  M_PER_UNIT, SECONDS_PER_GAME_SECOND, STICKMAN_HEIGHT_M, STICKMAN_HEIGHT_UNITS,
  toMps, fromMps, toMps2, gravityMps2, exitSpeedMps,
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
