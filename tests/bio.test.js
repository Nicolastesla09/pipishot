import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  CMH2O, RHO, CD, DP_MIN, DP_MAX, V_MAX,
  detrusorPressure, strainPressure, drivingPressure, exitVelocity, physiqueFactor, bandOf, speedColor,
} from '../src/bio.js'
import { launch, REAL_M } from '../src/physics.js'

const near = (a, b, tol = 0.05) => assert.ok(Math.abs(a - b) < tol, `${a} != ${b}`)

test('Bernoulli exit speeds at the reference pressures', () => {
  for (const p of [8, 50, 100, 150]) near(exitVelocity(p), CD * Math.sqrt((2 * p * CMH2O) / RHO), 1e-12)
  near(exitVelocity(8), 1.06)
  near(exitVelocity(50), 2.66)
  near(exitVelocity(150), 4.61)
})

test('pressure is bladder plus strain, clamped to [8, 150] cmH2O, and speed never passes 5 m/s', () => {
  near(detrusorPressure(104), 51.8, 1e-9)
  assert.equal(detrusorPressure(0), 5)
  assert.equal(strainPressure(100), 70)
  assert.equal(drivingPressure(0, 0, 0.1), DP_MIN)
  assert.equal(drivingPressure(104, 100, 10), DP_MAX)
  assert.ok(exitVelocity(1e6) <= V_MAX && V_MAX === 5)
  // Nothing in the game can exceed the cap: full bladder, full strain, biggest boost and physique.
  for (const weather of ['calm', 'heat', 'cold', 'lowgrav']) {
    for (const spread of [-1, 0, 1]) {
      const d = launch(45, 100, 104, spread, { reality: true, weather }, 0, 1, 3)
      assert.ok(Math.hypot(d.vx, d.vy) * REAL_M <= V_MAX + 1e-9)
    }
  }
  assert.ok(physiqueFactor(1.42) < 1.05 && physiqueFactor(0.86) > 0.98)
})

test('HUD colour follows the physiological band', () => {
  assert.deepEqual([0.9, 1.49, 1.5, 2.9, 3, 4, 4.01, 5].map(bandOf), ['weak', 'weak', 'normal', 'normal', 'strong', 'strong', 'max', 'max'])
  assert.equal(speedColor(0.5), 'rgb(110, 190, 255)')
  assert.equal(speedColor(2), 'rgb(104, 220, 140)')
  assert.equal(speedColor(3.5), 'rgb(255, 190, 60)')
  assert.equal(speedColor(4.8), 'rgb(255, 98, 82)')
})

