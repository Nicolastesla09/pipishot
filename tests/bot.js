// The test player shared by the reachability tests. It has access to the physical model (the HUD only
// renders a short arc), predicts with the stickman's own collision capsules, and every 100 ms may set
// angle and integer Power or rest; it drinks when pressure sags, and uses no other support.
import { Game } from '../src/game.js'
import { bodyCollider } from '../src/rig.js'
import { TANK, predict, targetX, catchShare } from '../src/physics.js'

// Play an already built game until it ends (or `seconds` of game time pass).
export function play(g, seconds = 110) {
  const l = g.level
  g.aspect = 1
  const player = bodyCollider(g)
  // Flatter angles under low gravity, a wider fan whenever a wire, wall or obstacle is in play.
  // A drain hole is a few centimetres wide: a boss stage takes a finer search.
  const angles = l.urinal
    ? [0, 8, 15, 22, 30, 38, 45, 50, 55, 65]
    : l.weather === 'lowgrav'
      ? [8, 16, 24, 32, 40, 48, 56, 64]
      : l.rope || l.wall || l.bumpers?.length
        ? [10, 20, 30, 36, 42, 48, 54, 60, 66, 72]
        : [15, 30, 45, 50, 55, 65]
  // A boss search is long, so the last aim is kept while it still finds the drain hole.
  let held = null
  // A fixture is often a wall, so "close to the middle" means nothing: take the aim that keeps most.
  const steady = () => 0.5
  const kept = ({ angle, power }) =>
    catchShare(l, g.time, angle, power, g.stamina, steady, player, g.activeSwayScale, g.activeSpeedBuff).share
  const searchFixture = () => {
    if (held && kept(held) >= 0.9) return held
    let best = 0.3,
      found = null
    for (let angle = 30; angle <= 60; angle += 3)
      for (let power = 45; power <= 95; power += 3) {
        // Nearer the middle of the range wins a tie, away from the edges of the window.
        const score = kept({ angle, power }) - Math.abs(angle - 45) / 2000 - Math.abs(power - 68) / 2000
        if (score > best) {
          best = score
          found = { angle, power }
        }
      }
    return (held = found)
  }
  const aim = () => {
    if (l.fixture) return searchFixture()
    if (held && predict(l, g.time, held.angle, held.power, g.stamina, player, g.activeSwayScale, g.activeSpeedBuff, g.activeWindShield).type === 'water') return held
    const found = search()
    if (l.urinal) held = found
    return found
  }
  const search = () => {
    let bestErr = 0.11,
      found = null
    for (const angle of angles) {
      for (let power = 10; power <= 100; power += l.urinal ? 1 : 3) {
        const f = predict(l, g.time, angle, power, g.stamina, player, g.activeSwayScale, g.activeSpeedBuff, g.activeWindShield)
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
  for (let frame = 0; frame < 120 * seconds && !g.ended; frame++) {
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

// With `target` the player keeps going until that percentage, not just the first star.
export function solve(index, seed = 0, orderVersion = 1, target = 0) {
  const g = new Game(index, false, null, { seed, orderVersion })
  if (target) g.level.goals = [target, target, target]
  return play(g)
}
