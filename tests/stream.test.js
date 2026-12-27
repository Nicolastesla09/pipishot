import test from 'node:test'
import assert from 'node:assert/strict'
import { stream } from '../src/water.js'
import { DuelView } from '../src/duelart.js'
import { Game } from '../src/game.js'
import { ERAS_ORDER } from '../src/levels.js'

// A lone drop uses ellipses. A ribbon adds straight segments along the sampled curve.
function segments(draw) {
  const points = []
  const original = globalThis.Path2D
  globalThis.Path2D = class {
    moveTo(x, y) { this.x = x; this.y = y }
    lineTo(x, y) {
      points.push({ x, y, length: Math.hypot(x - this.x, y - this.y) })
      this.moveTo(x, y)
    }
    ellipse() {}
    closePath() {}
  }
  try {
    draw()
    return points
  } finally {
    if (original === undefined) delete globalThis.Path2D
    else globalThis.Path2D = original
  }
}

const m = { X: x => 100 * x, Y: y => -100 * y, u: 100, sx: 100, sy: 100 }
function ribbon(drops, level = {}, firing = false) {
  return segments(() => stream({ fill() {} }, m, {
    drops, level, firing, motion: true, time: 1, impact: -1, spray: [], beads: [], fx: [],
  }))
}

const torn = { id: 1, x: 9, y: 1, vx: 6, vy: -6, age: 1, pressure: 90 }
const jet = { id: 2, x: 2, y: 1, vx: 6, vy: 2, age: 0.1, pressure: 90 }

test('a detached drop never draws a ribbon across the gap to a new jet', () => {
  assert.equal(ribbon([torn, jet]).length, 0)
  assert.equal(ribbon([torn, { ...jet, x: 9, y: 4, age: 0.984 }]).length, 0)
  const restarted = ribbon([torn, jet, { ...jet, id: 3, x: 1.9, age: 0.084 }])
  assert.ok(restarted.length && restarted.every(({ x }) => x < 220))
})

test('missing parcels and merged blobs interrupt the ribbon, adjacent drops still join', () => {
  const near = { ...jet, x: 8.9, age: 0.984 }
  assert.ok(ribbon([torn, near]).length)
  assert.equal(ribbon([torn, { ...near, id: 3 }]).length, 0)
  assert.equal(ribbon([torn, { ...near, vol: 3 }, { ...near, id: 3 }], { float: true }).length, 0)
  assert.ok(ribbon([{ ...jet, age: 0.01, ox: 1.94, oy: 0.98 }], {}, true).length)
})

test('duel does not bridge two bursts even with consecutive drop numbers', () => {
  const view = { ...m, c: { fill() {} } }
  const drop = { y: 1, vx: 6, vy: 2, age: 0.06 }
  const draw = x => segments(() => DuelView.prototype.stream.call(view, 0, { firing: false }, [
    { ...drop, n: 1, x: 0 }, { ...drop, n: 2, x },
  ], { g: 9.8 }, true))
  const ribbon = draw(0.1)
  assert.ok(ribbon.some(({ x }) => Math.abs(x) < 0.1))
  assert.ok(ribbon.some(({ x }) => Math.abs(x - 10) < 0.1))
  assert.deepEqual(draw(4), [])
})

test('restarting and snapping aim in the ice cave keeps the jet local to its drops', () => {
  const g = new Game(3, true, null, { seed: 11, orderVersion: ERAS_ORDER })
  let drawn = 0
  for (let frame = 0; frame < 440; frame++) {
    if (frame % 145 === 0) g.tap(true)
    if (frame % 145 === 30) g.tap(false)
    if (frame > 280) g.angle = frame % 40 < 20 ? 25 : 65
    g.step()
    const lines = ribbon(g.drops, g.level, g.firing)
    drawn += lines.length
    assert.ok(lines.every(line => line.length < 0.4 * m.sy), 'frame ' + frame)
  }
  assert.ok(drawn > 0)
})
