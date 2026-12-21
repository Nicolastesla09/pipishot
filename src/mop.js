import { WIDTH, ORIGIN, clamp, standY } from './physics.js'

export const MOP_PASSES = 3
export const MOP_PASS_TIME = 1.1
export const MOP_RETURN_TIME = 0.49
const DROP_TIME = 0.52
const APPROACH_TIME = 1.24

const ease = (t) => t * t * (3 - 2 * t)
const mix = (a, b, t) => a + (b - a) * t
export const mopEntranceTime = (level) => APPROACH_TIME + (standY(level) ? DROP_TIME : 0)

export function mopSpots(level) {
  // Keep the last puddle clear of the toilet and its platform, even at the
  // left end of a moving bowl's travel. Leave room for the actor on the left.
  const end = clamp(level.x - (level.move || 0) - (level.lift ? 1.8 : 1.18), 4.5, WIDTH - 2)
  return Array.from({ length: MOP_PASSES * 2 }, (_, i) => ({
    x: end - (5 - i) * 0.46,
    radius: i % 2 ? 0.18 : 0.15,
    volume: 2,
    last: -9,
    cleaned: 0,
  }))
}

function station(spots, pass) {
  return spots[pass * 2].x - 0.70
}

export function mopSweep(m) {
  if (!m.cleaning) return null
  const p = m.t / MOP_PASS_TIME
  if (p < 0.32 || p > 0.82) return null
  const left = m.spots[m.done * 2]
  const right = m.spots[m.done * 2 + 1]
  const forward = ease(clamp((p - 0.32) / 0.36, 0, 1))
  const back = ease(clamp((p - 0.68) / 0.14, 0, 1))
  return mix(left.x - left.radius, right.x + right.radius, forward) - back * 0.20
}

// All positions here are in metres. Joints are converted to sprite coordinates
// by the rig after the render aspect ratio is known.
export function mopPose(g) {
  const m = g.mop
  const stand = standY(g.level)
  const pass = Math.min(m.done, MOP_PASSES - 1)
  const previous = station(m.spots, Math.max(0, pass - 1))
  const next = station(m.spots, pass)
  const frame = { x: m.done ? previous : next, y: 0, stride: 0, distance: 0, crouch: 0,
    tipX: 0, tipY: 0.30, contact: false, lift: 0, lean: 0 }
  if (m.entrance < mopEntranceTime(g.level)) {
    if (stand && m.entrance < DROP_TIME) {
      const s = m.entrance / DROP_TIME
      frame.x = ORIGIN.x + 0.54 * ease(s)
      frame.y = stand * (1 - s ** 2) + 0.20 * Math.sin(Math.PI * s)
      frame.lift = 11 * Math.sin(Math.PI * s)
      frame.crouch = 0.65 * Math.sin(Math.PI * s)
    } else {
      const start = ORIGIN.x + (stand ? 0.54 : 0)
      const s = clamp((m.entrance - (stand ? DROP_TIME : 0)) / APPROACH_TIME, 0, 1)
      const movement = ease(clamp((s - 0.12) / 0.88, 0, 1))
      frame.x = mix(start, next, movement)
      frame.stride = frame.x - start
      frame.distance = next - start
      frame.lean = Math.sin(Math.PI * movement)
      frame.crouch = stand ? Math.sin(Math.PI * clamp(s / 0.18, 0, 1)) * 0.9 : 0
    }
  } else if (m.cleaning) {
    const p = clamp(m.t / MOP_PASS_TIME, 0, 1)
    const approach = ease(clamp(p / 0.25, 0, 1))
    frame.x = g.motion ? mix(previous, next, approach) : next
    frame.stride = g.motion ? frame.x - previous : 0
    frame.distance = g.motion ? next - previous : 0
    frame.lean = Math.sin(Math.PI * approach)
    frame.crouch = ease(clamp((p - 0.20) / 0.12, 0, 1)) * (1 - ease(clamp((p - 0.82) / 0.18, 0, 1)))
    const sweep = mopSweep(m)
    frame.contact = sweep !== null
    if (frame.contact) frame.tipX = sweep
    else {
      const left = m.spots[pass * 2]
      const right = m.spots[pass * 2 + 1]
      frame.tipX = p < 0.32
        ? mix(frame.x + 0.78, left.x - left.radius, frame.crouch)
        : mix(frame.x + 0.78, right.x + right.radius - 0.20, frame.crouch)
    }
    frame.tipY = 0.30 * (1 - frame.crouch)
  } else if (m.done === MOP_PASSES) {
    frame.x = station(m.spots, pass)
  }
  if (!m.cleaning) frame.tipX = frame.x + 0.78
  return frame
}
