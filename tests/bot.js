// The test player shared by the reachability tests. It has access to the physical model (the HUD only
// renders a short arc), predicts with the stickman's own collision capsules, and every 100 ms may set
// angle and integer Power or rest; it drinks when pressure sags, and uses no other support.
import { Game } from '../src/game.js'
import { bodyCollider } from '../src/rig.js'
import { TANK, predict, targetX } from '../src/physics.js'

// Play an already built game until it ends (or `seconds` of game time pass).
export function play(g, seconds = 110) {
  const l = g.level
  g.aspect = 1
  const player = bodyCollider(g)
  // Flatter angles under low gravity, a wider fan whenever a wire, wall or obstacle is in play.
  const angles =
    l.weather === 'lowgrav'
      ? [8, 16, 24, 32, 40, 48, 56, 64]
      : l.rope || l.wall || l.bumpers?.length
        ? [10, 20, 30, 36, 42, 48, 54, 60, 66, 72]
        : [15, 30, 45, 50, 55, 65]
  const aim = () => {
    let bestErr = 0.11,
      found = null
    for (const angle of angles) {
      for (let power = 10; power <= 100; power += 3) {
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
