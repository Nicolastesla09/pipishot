// A patient player for trials: tries steady aims, lets go whenever the guide would miss, and keeps the
// first that clears it. `play` runs any script of { step: (game) => {} }.
import { Game } from '../src/game.js'
import { predict, TANK } from '../src/physics.js'
import { bodyCollider } from '../src/rig.js'

export const turn = (code, opts = {}) => new Game(0, false, null, { trial: code, lang: 'en', ...opts })
export function play(code, script = {}, { steps = 9000, prepare, each } = {}) {
  const g = turn(code)
  prepare?.(g)
  for (let i = 0; i < steps && !g.ended; i++) {
    script[i]?.(g)
    each?.(g, i)
    g.step()
  }
  return g
}
const lands = (g, angle, power) => {
  const shot = predict(g.level, g.time, angle, power, g.stamina, bodyCollider(g), g.activeSwayScale, g.activeSpeedBuff, g.activeWindShield)
  return shot.type === 'water' && (shot.bounces || 0) >= (g.level.bank || 0)
}
// Hold one aim, firing only while it would land.
export function steady(code, angle, power, each) {
  return play(code, {}, { prepare: (g) => ([g.angle, g.power] = [angle, power]), each: (g, i) => {
    each?.(g, i)
    if (i % 3) return
    if (g.spent >= TANK && g.bottles) g.drink()
    const on = !g.cleared && g.spent < TANK && !g.shotBlock && lands(g, angle, power)
    if (on !== g.firing) g.tap(on)
  } })
}
// The flush stage takes two aims: one drop burst on the button, then the bowl while the lid is up.
export function flush(code) {
  const g = turn(code)
  const find = (good) => {
    for (let a = 20; a <= 76; a += 2)
      for (let p = 20; p <= 90; p += 2) {
        const s = predict(g.level, 0, a, p, 100)
        if (good(s)) return [a, p]
      }
  }
  const button = find((s) => s.device === 0)
  g.level.events.push({ act: 'lid', from: -1, to: 99 })
  // Leave room for changes in pressure instead of grazing the near edge of the opening.
  const bowl = find((s) => s.type === 'water' && Math.abs(s.path.at(-1).x - g.level.x) < 0.1)
  return button && bowl && play(code, {}, { each: (g) => {
    const shut = !g.level.events.some((e) => e.to > g.time + 0.9)
    ;[g.angle, g.power] = shut ? button : bowl
    const on = !g.cleared && g.spent < TANK && (shut ? !g.drops.length : lands(g, ...bowl))
    if (on !== g.firing) g.tap(on)
  } })
}
export function solve(code, { angles = [20, 80, 4], powers = [8, 92, 4], tries = 14, each } = {}) {
  const g = turn(code),
    found = []
  for (let a = angles[0]; a <= angles[1]; a += angles[2])
    for (let p = powers[0]; p <= powers[1]; p += powers[2]) {
      let n = 0
      for (let k = 0; k < 6; k++) {
        g.time = 0.4 + k * 0.9
        if (lands(g, a, p)) n++
      }
      if (n) found.push([n, a, p])
    }
  // The middle of a run of good aims is safer than its edge.
  const near = ([, a, p]) => found.filter(([, b, q]) => Math.abs(a - b) <= angles[2] && Math.abs(p - q) <= powers[2]).length
  found.sort((x, y) => y[0] - x[0] || near(y) - near(x))
  for (const [, a, p] of found.slice(0, tries)) {
    const g = steady(code, a, p, each)
    if (g.rating) return { angle: a, power: p, game: g }
  }
  return null
}
