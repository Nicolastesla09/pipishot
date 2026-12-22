// When to mock the player's aim. Pure checks on the live game, reusing the flight model.
import { predict, targetX, dimsOf } from './physics.js'
import { bodyCollider } from './rig.js'

export const TAUNT_COOLDOWN = 6 // seconds between two taunts of any kind
export const BACKWARD_DEG = 100
const FAR = 3 // metres: a stream that never comes closer than this to the bowl is hopeless
const FAR_DOWN = 1.5 // ... or this, when pointed steeply at the floor
const DOWN_DEG = -55

// 'backward' | 'far' | null. The first two stages only mock truly backward aim.
export function absurdAim(g) {
  const backward = Math.abs(g.angle) > BACKWARD_DEG
  if (g.index < 2 && !backward) return null
  const shot = predict(g.level, g.time, g.angle, g.power, g.stamina, bodyCollider(g),
    g.activeSwayScale, g.activeSpeedBuff, g.activeWindShield)
  if (shot.type === 'water') return null
  const x = targetX(g.level, g.time),
    y = dimsOf(g.level).rim + (g.level.lift || 0)
  let near = Infinity
  for (const p of shot.path) near = Math.min(near, Math.hypot(p.x - x, p.y - y))
  if (near <= (g.angle < DOWN_DEG ? FAR_DOWN : FAR)) return null
  return backward ? 'backward' : 'far'
}
