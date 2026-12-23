import { WIDTH, ORIGIN, clamp, standY } from './physics.js'
import { levelFixture } from './fixtures.js'

export const MOP_PASSES = 3
export const MOP_PASS_TIME = 1.1
export const MOP_PASS_MAX = 2.2 // a crowded pass scrubs faster instead of taking longer
export const MOP_RETURN_TIME = 0.49
export const MOP_MERGE = 0.3 // landings closer than a mop head are scrubbed together
export const MOP_STROKE = 0.85 // longest floor span one planted stance can scrub
const HEAD = 0.09
const DROP_TIME = 0.52
const APPROACH_TIME = 1.24

const ease = (t) => t * t * (3 - 2 * t)
const mix = (a, b, t) => a + (b - a) * t
export const mopEntranceTime = (level) => APPROACH_TIME + (standY(level) ? DROP_TIME : 0)

// Furthest floor point the mop can touch: the face of a wall, the raised toilet's
// platform, or the pedestal under the bowl (at the near end of a moving bowl's travel).
export function mopLimit(level) {
  const fixture = levelFixture(level)
  // A fixture reaches the floor with its whole foot.
  const front = level.lift ? 0.75 : fixture ? -fixture.minX : 0.2
  const toilet = level.x - (level.move || 0) - front * (level.scale || 1)
  return Math.min(toilet, level.wall ? level.wall[0] - 0.26 : Infinity, WIDTH - 0.1)
}

// The puddles that really landed, each with the part of it the mop can reach.
function reachable(level, puddles) {
  const lo = 0.15, hi = mopLimit(level)
  return puddles.map(({ x, volume, radius }) => {
    const spot = { x, volume, radius, last: -9, cleaned: 0, left: null, right: null }
    let left = Math.max(x - radius, lo), right = Math.min(x + radius, hi)
    if (right - left < 0.1) {
      // Just past an obstacle: stretch from the nearest floor. Further away: leave it.
      if (x - radius >= hi + 0.3 || x + radius <= lo - 0.3) return spot
      left = x > hi - 0.1 ? hi - 0.1 : lo
      right = left + 0.1
    }
    return Object.assign(spot, { left, right })
  })
}

// Merge neighbouring landings, then cut anything wider than one stance can scrub.
// At least MOP_PASSES strokes come out, so every tap removes part of the mess.
function strokes(level, spots) {
  const clusters = []
  for (const s of spots.filter((s) => s.left !== null).sort((a, b) => a.left - b.left)) {
    const last = clusters.at(-1)
    if (last && s.left - last.to <= MOP_MERGE) last.to = Math.max(last.to, s.right)
    else clusters.push({ from: s.left, to: s.right })
  }
  const list = clusters.flatMap(({ from, to }) => {
    const n = Math.max(1, Math.ceil((to - from) / MOP_STROKE))
    return Array.from({ length: n }, (_, i) => ({ from: mix(from, to, i / n), to: mix(from, to, (i + 1) / n) }))
  })
  while (list.length && list.length < MOP_PASSES) {
    let i = 0
    for (let j = 1; j < list.length; j++) if (list[j].to - list[j].from > list[i].to - list[i].from) i = j
    const { from, to } = list[i]
    list.splice(i, 1, { from, to: (from + to) / 2 }, { from: (from + to) / 2, to })
  }
  const max = mopLimit(level) - 0.6
  return list.map((s) => ({ ...s, edge: s.from, station: clamp(s.from - 0.55, 0.45, max) }))
}

// Shortest walk on a line: clear the nearer side of the stickman first, then the other.
function walkOrder(list, start) {
  const ahead = list.filter((s) => s.station >= start).sort((a, b) => a.from - b.from)
  const behind = list.filter((s) => s.station < start).sort((a, b) => b.from - a.from)
  if (!ahead.length || !behind.length) return [...behind, ...ahead]
  return start - behind.at(-1).station <= ahead.at(-1).station - start
    ? [...behind, ...ahead]
    : [...ahead, ...behind]
}

export function mopPlan(level, puddles = []) {
  const spots = reachable(level, puddles)
  const order = walkOrder(strokes(level, spots), ORIGIN.x)
  const n = order.length
  let from = order[0]?.station
  const passes = !n ? [] : Array.from({ length: MOP_PASSES }, (_, i) => {
    const targets = order.slice(Math.floor((i * n) / MOP_PASSES), Math.floor(((i + 1) * n) / MOP_PASSES))
    const weights = targets.map((t) => {
      const walk = Math.abs(t.station - from)
      from = t.station
      return 1 + Math.max(0, walk - 1) / 2
    })
    const total = weights.reduce((a, b) => a + b, 0)
    const duration = Math.min(MOP_PASS_MAX, MOP_PASS_TIME * (1 + (total - 1) / 2))
    let start = 0
    const slots = weights.map((w) => {
      const slot = { start, time: (duration * w) / total }
      start += slot.time
      return slot
    })
    return { targets, slots, duration }
  })
  return { spots, order, passes }
}

// The stroke in progress, and how far through it the actor is (0..1).
export function mopStroke(m) {
  const pass = m.passes[m.done]
  if (!m.cleaning || !pass) return null
  let i = pass.slots.length - 1
  while (i && m.t < pass.slots[i].start) i--
  const target = pass.targets[i]
  const before = i ? pass.targets[i - 1] : m.passes[m.done - 1]?.targets.at(-1)
  return { target, previous: (before || target).station, p: clamp((m.t - pass.slots[i].start) / pass.slots[i].time, 0, 1) }
}

export function mopSweep(m) {
  const stroke = mopStroke(m)
  if (!stroke || stroke.p < 0.32 || stroke.p > 0.82) return null
  const { from, to } = stroke.target
  const forward = ease(clamp((stroke.p - 0.32) / 0.36, 0, 1))
  const back = ease(clamp((stroke.p - 0.68) / 0.14, 0, 1))
  return mix(from, to, forward) - back * Math.min(0.2, to - from)
}

// Shrink each puddle by the share of its reachable width the bristles have crossed.
export function mopWipe(m, target, edge) {
  target.edge = Math.max(target.edge, Math.min(target.to, edge + HEAD))
  for (const s of m.spots) {
    if (s.left === null) continue
    let covered = 0
    for (const t of m.order) covered += Math.max(0, Math.min(s.right, t.edge) - Math.max(s.left, t.from))
    const share = covered / (s.right - s.left)
    s.cleaned = share > 0.999 ? 1 : Math.max(s.cleaned, share)
  }
}

// All positions here are in metres. Joints are converted to sprite coordinates
// by the rig after the render aspect ratio is known.
export function mopPose(g) {
  const m = g.mop
  const stand = standY(g.level)
  const begin = ORIGIN.x + (stand ? 0.54 : 0)
  const first = m.order[0]?.station ?? begin
  const rest = m.passes[Math.min(m.done, MOP_PASSES) - 1]?.targets.at(-1).station ?? first
  const frame = { x: m.done ? rest : first, y: 0, stride: 0, distance: 0, crouch: 0,
    tipX: 0, tipY: 0.30, contact: false, lift: 0, lean: 0 }
  if (m.entrance < mopEntranceTime(g.level)) {
    if (stand && m.entrance < DROP_TIME) {
      const s = m.entrance / DROP_TIME
      frame.x = ORIGIN.x + 0.54 * ease(s)
      frame.y = stand * (1 - s ** 2) + 0.20 * Math.sin(Math.PI * s)
      frame.lift = 11 * Math.sin(Math.PI * s)
      frame.crouch = 0.65 * Math.sin(Math.PI * s)
    } else {
      const s = clamp((m.entrance - (stand ? DROP_TIME : 0)) / APPROACH_TIME, 0, 1)
      const movement = ease(clamp((s - 0.12) / 0.88, 0, 1))
      frame.x = mix(begin, first, movement)
      frame.stride = frame.x - begin
      frame.distance = first - begin
      frame.lean = Math.sin(Math.PI * movement)
      frame.crouch = stand ? Math.sin(Math.PI * clamp(s / 0.18, 0, 1)) * 0.9 : 0
    }
  }
  const stroke = m.entrance >= mopEntranceTime(g.level) ? mopStroke(m) : null
  if (stroke) {
    const { target, previous, p } = stroke
    const next = target.station
    const approach = ease(clamp(p / 0.25, 0, 1))
    frame.x = g.motion ? mix(previous, next, approach) : next
    frame.stride = g.motion ? frame.x - previous : 0
    frame.distance = g.motion ? next - previous : 0
    frame.lean = Math.sin(Math.PI * approach)
    frame.crouch = ease(clamp((p - 0.20) / 0.12, 0, 1)) * (1 - ease(clamp((p - 0.82) / 0.18, 0, 1)))
    const sweep = mopSweep(m)
    frame.contact = sweep !== null
    frame.tipX = frame.contact ? sweep : mix(frame.x + 0.78,
      p < 0.32 ? target.from : target.to - Math.min(0.2, target.to - target.from), frame.crouch)
    frame.tipY = 0.30 * (1 - frame.crouch)
  } else frame.tipX = frame.x + 0.78
  return frame
}
