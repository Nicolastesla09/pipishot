// Timed pest-scare stages for enclosed WC rooms: flying cockroaches, a dangling spider, and
// drain flies swoop in and out on a deterministic schedule. Whenever bugs enter the room the
// stickman panics and refuses to pee (cutting any active stream); when they vanish the player
// can shoot again — all under a 15-second countdown timer.
import { prng } from './paint.js'
import { windAt, originOf, targetX } from './physics.js'
import { sheet, ready } from './restroomart.js'
import { inMensRoom } from './rig.js'

export const PEST_ROOMS = {
  9: 'cellar',
  12: 'subway',
  18: 'factory',
  23: 'bath',
  29: 'damp',
  35: 'storage',
  38: 'industrial',
}
// Order version 7: more enclosed/damp/storage/jungle/old pest rooms (never boss rooms 20/25/26, space, ice, haunted 42, or clubs 79-81).
export const CLUB_PEST_ROOMS = {
  ...PEST_ROOMS,
  0: 'jungle',
  1: 'damp',
  7: 'steam',
  9: 'cellar',
  10: 'storage',
  15: 'jungle',
  17: 'arcade',
  18: 'industrial',
  23: 'steam',
  27: 'storage',
  28: 'industrial',
  29: 'damp',
  31: 'storage',
  33: 'workshop',
  37: 'jungle',
  40: 'cellar',
  41: 'damp',
  45: 'damp',
  46: 'storage',
  47: 'cellar',
  48: 'storage',
  49: 'damp',
  50: 'cellar',
  52: 'damp',
  55: 'jungle',
  56: 'damp',
  57: 'cellar',
  58: 'damp',
  59: 'cellar',
  60: 'steam',
  61: 'damp',
  62: 'cellar',
  63: 'damp',
  64: 'damp',
  65: 'damp',
  66: 'jungle',
  68: 'damp',
}
export function hasClubPest(index, seed = 0, from = 3) {
  if (index < from) return false
  return roll(index + 73, seed + 29) < 0.46
}

export const PEST_TIME_LIMIT = 15
const RAMP = 0.3 // seconds for bugs to swoop in or flee off-screen
const WARN = 0.45 // seconds a roach peeks out before the others
const SLOW_WARN = 1.1
const MAX_SCARE_SHARE = 0.34
const MAX_BLOCKED = PEST_TIME_LIMIT * MAX_SCARE_SHARE
const SEEN = 0.17 // how much longer than its segment a scare blocks him

function makeRng(seed) {
  let s = seed | 0
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) | 0
    return (s >>> 0) / 4294967296
  }
}

function roll(index, seed) {
  let s = (Math.imul(index + 157, 2246822519) ^ Math.imul(seed | 0, 3266489917) ^ 0x6c8e9cf5) | 0
  s = Math.imul(s ^ (s >>> 15), 2246822519)
  s = Math.imul(s ^ (s >>> 13), 3266489917)
  return ((s ^ (s >>> 16)) >>> 0) / 4294967296
}

export const pestOf = (index, seed = 0) => ({
  seed: Math.floor(roll(index, seed + 19) * 0x7fffffff) + 1,
})

const scheduleCache = new WeakMap()
// Segments [{ start, end, active }] covering 0..90s, starting clear so the player can open cleanly.
function schedule(pest) {
  let list = scheduleCache.get(pest)
  if (list) return list
  const rand = makeRng((pest.seed | 0) ^ 0x3c6ef372)
  list = []
  let t = 0
  let active = false
  let blockedTotal = 0
  // The current order's scares are fewer and longer; archived runs keep their timing.
  const slow = !!pest.slow
  const first = slow ? 2.4 + rand() * 0.8 : 1.8 + rand() * 0.8
  list.push({ start: 0, end: first, active: false })
  t = first
  while (t < 90) {
    active = !active
    let len = !active
      ? (slow ? 3.6 + rand() : 2.1 + rand() * 0.8)
      : slow ? 2.2 + rand() * 0.6 : 1.2 + rand() * 0.5
    if (active && slow) {
      // Only the 15 s on the clock count; the first leaves room for a second.
      if (!blockedTotal) len = Math.min(len, 2.5)
      const cost = () => Math.max(0, Math.min(len + SEEN, PEST_TIME_LIMIT - t))
      if (blockedTotal + cost() > MAX_BLOCKED) {
        len = MAX_BLOCKED - blockedTotal - SEEN
        if (len < 2.2) {
          active = false
          len = 3.6 + rand()
        }
      }
      if (active) blockedTotal += cost()
    } else if (
      active &&
      ((blockedTotal + len + RAMP) / (t + len) > MAX_SCARE_SHARE ||
        (t < PEST_TIME_LIMIT && blockedTotal + len + RAMP > MAX_BLOCKED))
    ) {
      active = false
      len = 2.0 + rand() * 0.9
    } else if (active) blockedTotal += len + RAMP
    list.push({ start: t, end: t + len, active })
    t += len
  }
  scheduleCache.set(pest, list)
  return list
}

const eased = (x) => {
  const k = Math.max(0, Math.min(1, x))
  return k * k * (3 - 2 * k)
}

export function pestState(pest, time) {
  if (!pest) return null
  const list = schedule(pest)
  const t = Math.max(0, time)
  let i = list.findIndex((s) => t < s.end)
  if (i < 0) i = list.length - 1
  const s = list[i]
  const intoActive = s.active ? Math.min(1, (t - s.start) / RAMP) : 0
  const outOfActive = !s.active && i > 0 && list[i - 1].active ? Math.max(0, 1 - (t - s.start) / RAMP) : 0
  const level = eased(Math.max(intoActive, outOfActive))
  const next = list[i + 1]
  const warning = !s.active && !!next?.active && next.start - t <= (pest.slow ? SLOW_WARN : WARN)
  const phase =
    s.active && t - s.start < RAMP
      ? 'entering'
      : s.active
        ? 'swarm'
        : outOfActive > 0
          ? 'exiting'
          : 'clear'
  return { level, active: level > 0.15, warning, phase }
}

export const scareWindows = (pest) => schedule(pest).filter((s) => s.active)
// Frame a real scare rather than the calm opening or the empty room at time-out.
export function pestPreviewTime(pest) {
  const scare = scareWindows(pest)[0]
  return scare ? (scare.start + scare.end) / 2 : 0
}


// Roaches walk stop-and-go. Each walk is worked out in advance, 60 samples a second, from its own seed:
// the same seed, field and time always give the same place. Speeds are in body lengths (field.unit).
export const PACE = { dart: 3, crawl: [1, 1.6], turn: 8 }
export const MAX_PESTS = 12
const DT = 1 / 60
const HURRY = 2.8 // leaving
const GLIDE = 2.4 // flying

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const towards = (from, to, rate) => from + Math.max(-rate * DT, Math.min(rate * DT, wrap(to - from)))
const aimAt = (p, q) => Math.atan2(q.y - p.y, q.x - p.x)
const inBox = (field, x, y, pad = 0) =>
  field.boxes.some(([x0, y0, x1, y1]) => x > x0 - pad && x < x1 + pad && y > y0 - pad && y < y1 + pad)
// A spot just outside every box, as near the wanted one as can be.
function clearSpot(field, x, y) {
  const pad = field.unit * 0.5
  for (let r = 0; r < 40; r++)
    for (let k = 0; k < 8; k++) {
      const px = x + Math.cos((k * Math.PI) / 4) * r * pad,
        py = y + Math.sin((k * Math.PI) / 4) * r * pad
      if (!inBox(field, px, py, pad)) return { x: px, y: py }
    }
  return { x, y }
}
// The way off the screen: the nearest edge he can reach without crossing a box.
function wayOut(field, p) {
  const m = field.unit * 1.8
  const ways = [
    { x: -m, y: p.y },
    { x: field.w + m, y: p.y },
    { x: p.x, y: -m },
    { x: p.x, y: field.h + m },
  ].sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))
  return ways.find((q) => {
    for (let i = 1; i <= 40; i++) if (inBox(field, p.x + ((q.x - p.x) * i) / 40, p.y + ((q.y - p.y) * i) / 40)) return false
    return true
  }) || ways[0]
}
const offScreen = (field, p) => {
  const m = field.unit * 1.3
  return p.x < -m || p.x > field.w + m || p.y < -m || p.y > field.h + m
}

/**
 * One walk from t0. `goal` is where he is heading, `roam` picks the next one once there. `hold` keeps
 * him frozen until then; at `leave` he turns round and makes for the edge.
 */
function walk(rand, field, { x, y, goal, roam, t0, facing, first = 1, hold = 0, leave = Infinity, until = 40 }) {
  const L = field.unit
  const data = []
  const p = { x, y }
  let target = clearSpot(field, goal.x, goal.y)
  let heading = facing ?? aimAt(p, target),
    distance = 0,
    state = facing === undefined ? 'run' : 'freeze',
    left = first,
    pace = 1.1 + rand() * 0.4,
    bend = 0,
    out = null,
    dart = rand() < 0.5
  const phase = rand() * 6
  for (let i = 0; ; i++) {
    const t = t0 + i * DT
    if (t > until) break
    if (!out && t >= leave) {
      out = wayOut(field, p)
      state = 'pivot'
    }
    if (out && offScreen(field, p)) break
    let speed = 0
    if (out) target = out
    else if (state !== 'freeze' && Math.hypot(target.x - p.x, target.y - p.y) < L * 0.5) {
      state = 'freeze'
      left = 0.5 + rand() * 0.9
      const next = roam()
      target = clearSpot(field, next.x, next.y)
    }
    const want = aimAt(p, target) + (out ? 0 : bend)
    left -= DT
    if (state === 'freeze') {
      if (left <= 0 && t >= hold) {
        state = 'pivot'
        bend = (rand() - 0.5) * 0.9
      }
    } else if (state === 'pivot') {
      heading = towards(heading, want, out ? PACE.turn : 4)
      if (Math.abs(wrap(want - heading)) < 0.3) {
        const quick = !out && dart && rand() < 0.35
        state = quick ? 'dart' : 'run'
        left = quick ? 0.2 : 0.4 + rand() * 1.1
        if (quick) dart = false
        pace = 1.1 + rand() * 0.4
      }
    } else {
      // Steer round the bowl and the man.
      let way = want
      for (const off of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4]) {
        way = want + off
        if (!inBox(field, p.x + Math.cos(way) * L * 1.2, p.y + Math.sin(way) * L * 1.2, L * 0.2)) break
      }
      heading = towards(heading, way, out ? PACE.turn : 3)
      speed = L * (out ? HURRY : state === 'dart' ? PACE.dart : pace * (1 + 0.07 * Math.sin(t * 5 + phase)))
      const nx = p.x + Math.cos(heading) * speed * DT,
        ny = p.y + Math.sin(heading) * speed * DT
      if (inBox(field, nx, ny)) {
        speed = 0
        heading = towards(heading, heading + 2, out ? PACE.turn : 4)
      } else {
        p.x = nx
        p.y = ny
        distance += speed * DT
      }
      if (!out && left <= 0) {
        state = 'freeze'
        left = 0.3 + rand() * (i * DT < 2 ? 0.3 : 1.1)
      }
    }
    data.push(p.x, p.y, heading, distance, speed, 0)
  }
  return { t0, data }
}

// The one that takes off: it sits, glides slowly across, lands, freezes, and later crawls away.
function glide(rand, field, t0, leave) {
  const L = field.unit
  const a = { x: field.w - L * 0.6, y: field.ground * (0.3 + rand() * 0.08) }
  const reach = Math.min(field.w * 0.45, L * 5.5)
  const b = { x: a.x - reach, y: a.y + field.ground * (rand() * 0.06) }
  const c = { x: (a.x + b.x) / 2, y: a.y - L * (1.5 + rand()) }
  const at = (u) => ({
    x: (1 - u) * (1 - u) * a.x + 2 * u * (1 - u) * c.x + u * u * b.x,
    y: (1 - u) * (1 - u) * a.y + 2 * u * (1 - u) * c.y + u * u * b.y,
  })
  const data = []
  let p = a,
    heading = aimAt(a, c),
    distance = 0,
    u = 0
  for (let i = 0; i < 12; i++) data.push(a.x, a.y, heading, 0, 0, 0)
  while (u < 1) {
    // Even speed along the curve.
    const slope = Math.hypot(2 * (1 - u) * (c.x - a.x) + 2 * u * (b.x - c.x), 2 * (1 - u) * (c.y - a.y) + 2 * u * (b.y - c.y))
    u = Math.min(1, u + (L * GLIDE * DT) / slope)
    const q = at(u)
    const step = Math.hypot(q.x - p.x, q.y - p.y)
    heading = towards(heading, aimAt(p, q), PACE.turn)
    distance += step
    data.push(q.x, q.y, heading, distance, step / DT, u < 1 ? 1 : 0)
    p = q
  }
  const landed = t0 + (data.length / 6) * DT
  const rest = walk(rand, field, {
    x: b.x,
    y: b.y,
    goal: { x: b.x - L, y: b.y },
    roam: () => b,
    t0: landed,
    facing: heading,
    first: 0,
    hold: Infinity,
    leave: Math.max(leave, landed + 0.4),
  })
  // It stays frozen as it landed until it leaves.
  for (let i = 3; i < rest.data.length; i += 6) rest.data[i] += distance
  return { t0, data: data.concat(rest.data), spot: b }
}

const seeded = (seed, ...parts) => prng(parts.reduce((h, k) => (Math.imul(h ^ k, 2654435761) ^ (h >>> 13)) | 0, seed | 0) >>> 0)

// Loners that are about from the start: high on the wall and along the skirting, far from him and the bowl.
function loners(pest, field) {
  const L = field.unit
  const n = 2 + (seeded(pest.seed, 11)() < 0.5 ? 0 : 1)
  return Array.from({ length: n }, (_, k) => {
    const rand = seeded(pest.seed, 101, k)
    const skirting = k === 1
    const spot = () => ({
      x: field.w * (0.36 + rand() * 0.28),
      y: skirting ? field.ground - L * 0.3 + rand() * L * 0.6 : field.ground * (0.3 + 0.2 * rand()),
    })
    const start = clearSpot(field, ...Object.values(spot()))
    let goal = spot()
    const w = walk(rand, field, { ...start, goal, roam: spot, t0: 0, first: 0.4 + rand(), until: 30 })
    return { ...w, id: 'lone' + k, role: 'lone', size: 0.8 + rand() * 0.3, spot: start }
  })
}

// The crowd of one scare: they creep out of the edges, the drain and the corner toward him.
function scare(pest, field, k) {
  const { start: s, end: e } = scareWindows(pest)[k]
  const L = field.unit
  const { w, ground, head, stand } = field
  const warn = pest.slow ? SLOW_WARN : WARN
  const roster = [
    { role: 'warner', from: [-L * 0.75, head.y - L * 3.5], to: [head.x + L, head.y - L * 3], t0: s - warn, first: 0.6, hold: s },
    { role: 'head', from: [-L * 0.3, head.y + L * 0.4], to: [stand - L * 1.2, head.y], first: 1.8,
      // Off early enough to be at his ear while he stands there.
      t0: s - Math.min(3.2, Math.max(0.3, (stand - L * 2) / (L * 1.2))) },
    { role: 'flyer' },
    { role: 'drain', from: field.drain ? [field.drain.x, field.drain.y] : [w * 0.45, ground + L * 0.4], to: [stand + L * 2, ground + L * 0.3] },
    { role: 'corner', from: [-L * 0.2, head.y - L * 7], to: [stand + L * 0.5, head.y - L * 1.8] },
    { role: 'skirting', from: [-L * 0.6, ground - L * 0.6], to: [stand - L * 1.4, ground - L * 0.2] },
    { role: 'right', from: [w + L * 0.6, ground * 0.55], to: [w * 0.5, ground * 0.55] },
    { role: 'floor', from: [w + L * 0.6, ground + L * 0.4], to: [w * 0.55, ground + L * 0.3] },
  ]
  const count = (field.big ? 6 : 4) + Math.floor(seeded(pest.seed, 7, k)() * 3)
  return roster.slice(0, count).map((r, i) => {
    const rand = seeded(pest.seed, 211, k, i)
    const size = 0.8 + rand() * 0.4
    const id = `${k}:${r.role}`
    if (r.role === 'flyer') return { ...glide(rand, field, s - 0.1, e), id, role: r.role, size }
    const from = { x: r.from[0], y: r.from[1] + (rand() - 0.5) * L }
    const goal = clearSpot(field, r.to[0], r.to[1] + (rand() - 0.5) * L)
    const roam = () => ({ x: goal.x + (rand() - 0.5) * L * 2.4, y: goal.y + (rand() - 0.5) * L * 1.6 })
    const t0 = r.t0 ?? s - 0.15 + rand() * 0.3
    const w_ = walk(rand, field, { ...from, goal, roam, t0, first: r.first ?? 0.8 + rand() * 0.7, hold: r.hold, leave: e, until: e + 12 })
    return { ...w_, id, role: r.role, size, spot: goal }
  })
}

const walks = new WeakMap()
function cast(pest, field) {
  const key = JSON.stringify(field)
  let known = walks.get(pest)
  if (known?.key !== key) walks.set(pest, (known = { key, lone: loners(pest, field), scares: [] }))
  return known
}

/**
 * Every roach about at time t: { id, role, x, y, heading, distance, speed, flying, size }. With `still`
 * (reduced motion) they sit at their places.
 */
export function roachesAt(pest, field, t, still = false) {
  const known = cast(pest, field)
  const out = []
  const add = (r, i) => {
    const d = r.data
    out.push({ id: r.id, role: r.role, size: r.size, x: d[i], y: d[i + 1], heading: d[i + 2], distance: d[i + 3], speed: d[i + 4], flying: !!d[i + 5] })
  }
  const sit = (r) =>
    out.push({ id: r.id, role: r.role, size: r.size, x: r.spot.x, y: r.spot.y, heading: aimAt(r.spot, field.head), distance: 0, speed: 0, flying: false })
  const sample = (r) => {
    if (t < r.t0) return
    let i = Math.floor((t - r.t0) / DT + 1e-6) * 6
    // A loner that has walked its whole walk stays where it is.
    if (i >= r.data.length) {
      if (r.role !== 'lone') return
      i = r.data.length - 6
      add(r, i)
      out.at(-1).speed = 0
    } else add(r, i)
  }
  for (const r of known.lone) still ? sit(r) : sample(r)
  const windows = scareWindows(pest)
  for (let k = 0; k < windows.length && windows[k].start - SLOW_WARN <= t; k++) {
    const { start, end } = windows[k]
    if (still ? t < start || t >= end : t > end + 12) continue
    const crowd = (known.scares[k] ||= scare(pest, field, k))
    for (const r of crowd) still ? sit(r) : sample(r)
  }
  return out
}

// A roach seen from above (tools/critters.py): four frames of crawling, then four in flight. The sprite's
// stiff feelers are cropped off and drawn here instead, so that they can sweep.
const ROACH = { w: 180, h: 161, x: 1.3, y: 1.3, perUnit: 62, cut: 124 }
const FLAP = [4, 5, 6, 7, 6, 5]
const sizeAt = (scale) => 23 * 0.9 * scale // pixels per sprite unit
function drawRoach(c, r, k, t, floor, sway) {
  const img = sheet('roach')
  if (!ready(img)) return
  // The legs follow the ground covered, so the feet do not slide.
  const i = r.flying ? FLAP[Math.floor(t * 24) % FLAP.length] : Math.floor(r.distance / (k * 0.2)) % 4
  c.save()
  c.translate(r.x, r.y)
  // Tight under him on the wall, thrown far below while he is in the air.
  c.fillStyle = r.flying ? 'rgba(0, 0, 0, 0.14)' : 'rgba(0, 0, 0, 0.32)'
  c.beginPath()
  c.ellipse(0, r.flying ? k * 1.5 : k * (floor ? 0.08 : 0.2), k * 0.78, k * 0.3, r.heading, 0, Math.PI * 2)
  c.fill()
  c.rotate(r.heading)
  const size = k / ROACH.perUnit
  c.drawImage(img, i * ROACH.w, 0, ROACH.cut, ROACH.h, -ROACH.x * k, -ROACH.y * k, ROACH.cut * size, ROACH.h * size)
  c.strokeStyle = '#3d1a0c'
  c.lineWidth = Math.max(0.7, k * 0.045)
  for (const side of [-1, 1]) {
    const turn = side * 0.5 + Math.sin(sway * (side < 0 ? 1.7 : 2.3) + r.size * 20 + side) * 0.3
    c.beginPath()
    c.moveTo(k * 0.66, side * k * 0.09)
    c.quadraticCurveTo(
      k * (0.66 + 0.6 * Math.cos(turn * 0.5)), side * k * 0.09 + k * 0.6 * Math.sin(turn * 0.5),
      k * (0.66 + 1.15 * Math.cos(turn)), side * k * 0.09 + k * 1.15 * Math.sin(turn),
    )
    c.stroke()
  }
  c.restore()
}

function drawCobweb(c, anchorX, topY, scale) {
  c.save()
  c.strokeStyle = 'rgba(235, 245, 248, 0.18)'
  c.lineWidth = 0.9
  const webR = 44 * scale
  const dir = anchorX < 250 ? 1 : -1
  for (let i = 0; i <= 5; i++) {
    const a = (i / 5) * (Math.PI * 0.5)
    c.beginPath()
    c.moveTo(anchorX, topY)
    c.lineTo(anchorX + dir * Math.cos(a) * webR, topY + Math.sin(a) * webR)
    c.stroke()
  }
  for (let r = 14; r <= 40; r += 12) {
    const rr = r * scale
    c.beginPath()
    for (let i = 0; i <= 5; i++) {
      const a = (i / 5) * (Math.PI * 0.5)
      const px = anchorX + dir * Math.cos(a) * rr
      const py = topY + Math.sin(a) * rr
      if (!i) c.moveTo(px, py)
      else c.lineTo(px, py)
    }
    c.stroke()
  }
  c.restore()
}

function drawSpider(c, anchorX, topY, drop, scale, t, seed, wind = 0) {
  if (drop < 2) return
  const windPush = Math.max(-42, Math.min(42, wind * 7.5))
  const flutter = Math.sin(t * (2.2 + Math.abs(wind) * 0.6) + seed * 4) * (3.5 + Math.abs(wind) * 1.1)
  const drift = (windPush + flutter) * Math.min(1, drop / 100)
  const sy = topY + drop - Math.abs(drift) * 0.08
  const sx = anchorX + drift
  const tilt = Math.max(-0.38, Math.min(0.38, -drift / Math.max(85, drop)))

  c.save()
  // Wind-curved shimmering silk thread
  c.strokeStyle = 'rgba(235, 248, 255, 0.42)'
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(anchorX, topY)
  c.quadraticCurveTo(anchorX + drift * 0.32, topY + drop * 0.52, sx, sy)
  c.stroke()

  // Spider body & 8 articulated legs
  c.translate(sx, sy)
  c.rotate(tilt)
  c.scale(scale, scale)
  const wiggle = Math.sin(t * 9 + seed * 6) * 1.4
  c.strokeStyle = '#120e14'
  c.lineWidth = 1.6
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const spread = (i - 1.5) * 4.5
      const kneeX = side * (8 + (i % 2) * 2)
      const kneeY = spread - 3 + wiggle * (i % 2 ? 0.5 : -0.5)
      const footX = side * (14 - Math.abs(i - 1.5) * 1.2)
      const footY = spread + 5 + wiggle * (i % 2 ? -0.4 : 0.4)
      c.beginPath()
      c.moveTo(side * 2.5, spread * 0.35)
      c.lineTo(kneeX, kneeY)
      c.lineTo(footX, footY)
      c.stroke()
    }
  }
  c.fillStyle = '#1f1622'
  c.strokeStyle = '#09060b'
  c.lineWidth = 1.1
  c.beginPath()
  c.ellipse(0, -5, 5.5, 6.8, 0, 0, Math.PI * 2)
  c.fill()
  c.stroke()
  c.fillStyle = 'rgba(255,255,255,0.22)'
  c.beginPath()
  c.ellipse(-1.8, -7, 2.2, 1.5, -0.5, 0, Math.PI * 2)
  c.fill()
  c.fillStyle = '#151018'
  c.beginPath()
  c.arc(0, 3, 3.6, 0, Math.PI * 2)
  c.fill()
  c.fillStyle = '#e8e8f0'
  c.beginPath()
  c.arc(-1.2, 5.2, 0.8, 0, Math.PI * 2)
  c.arc(1.2, 5.2, 0.8, 0, Math.PI * 2)
  c.fill()
  c.restore()
}

function drawFlies(c, w, ground, t, seed, count, wind = 0, alpha = 1) {
  if (alpha < 0.04) return
  c.save()
  c.globalAlpha = alpha
  const drift = Math.abs(wind) > 1.5 ? wind * 3.5 : 0
  for (let i = 0; i < count; i++) {
    const ph = seed * 13 + i * 2.17
    const cx = w * (0.24 + ((i * 0.21 + seed * 0.37) % 0.52))
    const cy = ground * (0.16 + ((i * 0.17 + seed * 0.29) % 0.38))
    const windShift = drift ? Math.sin(t * 0.9 + ph) * 8 + Math.max(-28, Math.min(28, drift)) : 0
    const x = cx + windShift + Math.sin(t * (1.1 + (i % 3) * 0.3) + ph) * (24 + (i % 3) * 14)
    const y = cy + Math.sin(t * (2.1 + (i % 2) * 0.5) + ph * 1.7) * (10 + (i % 2) * 7)
    const flap = Math.sin(t * 70 + i) > 0 ? 1 : 0.4
    c.fillStyle = 'rgba(230, 244, 255, 0.48)'
    c.beginPath()
    c.ellipse(x - 2.6, y - 2, 3.4, 1.5 * flap, -0.5, 0, Math.PI * 2)
    c.ellipse(x + 2.6, y - 2, 3.4, 1.5 * flap, 0.5, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#181418'
    c.beginPath()
    c.ellipse(x, y, 2.2, 1.5, 0, 0, Math.PI * 2)
    c.fill()
  }
  c.restore()
}

// The one on the glass (art/scenes/roach-close.webp, tools/critters.py close): six frames of a tripod walk.
// `span` is its length in model units, legs and all; `x`, `y` the body's middle in a frame.
const CLOSE = { w: 449, h: 323, x: 226.6, y: 161, perUnit: 192, span: 2.3, cols: 3 }
const closeWalks = new WeakMap()
// How long it can be drawn in the band under the HUD and above the man's head and the bowl's rim.
function closeBand(field) {
  const top = field.top ?? 140
  const bottom = Math.min(...field.boxes.map((b) => b[1]))
  return { top, bottom, length: Math.min(field.w * 0.36, 170, (bottom - top) / 0.95) }
}

function closeWalk(pest, field, k) {
  const { start, end } = scareWindows(pest)[k]
  const { top, bottom, length: L } = closeBand(field)
  const rand = seeded(pest.seed, 307, k)
  const dir = rand() < 0.5 ? 1 : -1 // 1: in from the left
  const out = L * 0.62
  // It stays near the edge it came from, so that it can be gone again in a moment.
  const reach = out + Math.min(field.w * 0.5, L * 1.5)
  const low = top + L * 0.45,
    high = bottom - L * 0.45
  const inward = dir > 0 ? 0 : Math.PI
  const pace = 0.85 + rand() * 0.2,
    phase = rand() * 6
  let x = dir > 0 ? -out : field.w + out,
    y = low + (high - low) * rand(),
    heading = inward,
    distance = 0,
    depth = 0,
    walking = true,
    left = 0.7 + rand() * 0.3
  const data = []
  for (let i = 0; ; i++) {
    const t = start + i * DT
    let speed = 0
    if (t >= end) {
      const away = dir > 0 ? Math.PI : 0
      heading = towards(heading, away, PACE.turn)
      if (Math.abs(wrap(away - heading)) < 0.5) speed = HURRY * L
      if (x < -out || x > field.w + out) break
    } else {
      left -= DT
      if (left <= 0) {
        walking = !walking
        left = walking ? 0.5 + rand() * 0.4 : 0.4
      }
      if (walking && depth < reach) {
        speed = pace * L
        heading = towards(heading, inward + 0.22 * Math.sin((depth / L) * 2.5 + phase), 2)
        depth += speed * DT
      }
    }
    x += Math.cos(heading) * speed * DT
    y = Math.max(low, Math.min(high, y + Math.sin(heading) * speed * DT))
    distance += speed * DT
    data.push(x, y, heading, distance, speed)
  }
  return { start, dir, data, length: L, y: (low + high) / 2 }
}

/**
 * The close-up roach at time t, or null: one for each scare of a slow stage, and none where the band is
 * too low for it. { x, y, heading, distance, speed, length }, the length without its feelers.
 */
export function closeRoach(pest, field, t, still = false) {
  if (!pest.slow || closeBand(field).length < 70) return null
  const windows = scareWindows(pest)
  const k = windows.findLastIndex((w) => w.start <= t)
  if (k < 0 || (still && t >= windows[k].end)) return null
  const key = JSON.stringify(field)
  let known = closeWalks.get(pest)
  if (known?.key !== key) closeWalks.set(pest, (known = { key, walks: [] }))
  const w = (known.walks[k] ||= closeWalk(pest, field, k))
  // Reduced motion: it sits at the edge, half in view.
  if (still) return { x: w.dir > 0 ? 0 : field.w, y: w.y, heading: w.dir > 0 ? 0 : Math.PI, distance: 0, speed: 0, length: w.length }
  const i = Math.floor((t - w.start) / DT + 1e-6) * 5
  if (i >= w.data.length) return null
  const [x, y, heading, distance, speed] = w.data.slice(i, i + 5)
  return { x, y, heading, distance, speed, length: w.length }
}

function drawCloseRoach(c, r, t, img) {
  if (!img) return
  const L = r.length
  const k = L / CLOSE.span // pixels per model unit
  const size = k / CLOSE.perUnit
  // It is on the glass, well off the wall: its shadow is wide, soft and below it.
  c.save()
  c.translate(r.x, r.y + L * 0.24)
  c.rotate(r.heading)
  c.scale(1, 0.62)
  const shade = c.createRadialGradient(0, 0, 0, 0, 0, L * 0.6)
  shade.addColorStop(0, 'rgba(0, 0, 0, 0.55)')
  shade.addColorStop(0.55, 'rgba(0, 0, 0, 0.32)')
  shade.addColorStop(1, 'rgba(0, 0, 0, 0)')
  c.fillStyle = shade
  c.beginPath()
  c.arc(0, 0, L * 0.6, 0, Math.PI * 2)
  c.fill()
  c.restore()
  c.save()
  c.translate(r.x, r.y)
  c.rotate(r.heading)
  // A foot on the ground goes back 0.147 units a frame.
  const i = Math.floor(r.distance / (k * 0.147)) % 6
  c.drawImage(img, (i % CLOSE.cols) * CLOSE.w, Math.floor(i / CLOSE.cols) * CLOSE.h, CLOSE.w, CLOSE.h,
    -CLOSE.x * size, -CLOSE.y * size, CLOSE.w * size, CLOSE.h * size)
  // Its long feelers, thinning to the tip, sweeping slowly; wider while it stands.
  c.lineCap = 'round'
  for (const side of [-1, 1]) {
    const sweep = (r.speed ? 0.16 : 0.34) * Math.sin(t * (side < 0 ? 2.1 : 2.9) + side)
    const turn = side * 0.55 + sweep
    const from = [k * 0.83, side * k * 0.11]
    const mid = [from[0] + k * 0.75 * Math.cos(turn * 0.45), from[1] + k * 0.75 * Math.sin(turn * 0.45)]
    const tip = [from[0] + k * 1.45 * Math.cos(turn * 1.25), from[1] + k * 1.45 * Math.sin(turn * 1.25)]
    const at = (u) => [0, 1].map((a) => (1 - u) * (1 - u) * from[a] + 2 * u * (1 - u) * mid[a] + u * u * tip[a])
    c.strokeStyle = '#2a0f07'
    for (let s = 0; s < 8; s++) {
      c.lineWidth = Math.max(0.6, k * 0.028 * (1 - s / 10))
      c.beginPath()
      c.moveTo(...at(s / 8))
      c.lineTo(...at((s + 1) / 8))
      c.stroke()
    }
  }
  c.restore()
}

// Where the roaches' room lies, in the pixels of the first frame seen at this size. A camera that moves
// later carries them with the room.
const rooms = new WeakMap()
function roomOf(level, m, scale) {
  const key = `${m.w}|${m.h}`
  let room = rooms.get(level)
  if (room?.key === key) return room
  const { w, h, ground, sx, sy, X, Y } = m
  const unit = 1.8 * sizeAt(scale)
  const o = originOf(level, 0),
    tx = targetX(level, 0),
    k = level.scale || 1
  const headY = o.y + (inMensRoom(level) ? 0.66 : 0.82)
  const wide = 0.62 * k + (level.move || 0)
  const boxes = [
    // The bowl, from the floor to above its rim.
    [X(tx - wide), Y((level.lift || 0) + o.y + 0.5), X(tx + wide), ground + unit * 0.1],
    // The man, and the start of the aim dots by his hands.
    [X(o.x - 0.5), Y(headY + 0.2), X(o.x + 1), Y(o.y - 0.78 - (level.rope?.y || 0)) + unit * 0.1],
  ]
  const field = {
    w,
    h,
    ground,
    unit,
    stand: X(o.x),
    head: { x: X(o.x - 0.15), y: Y(headY) },
    boxes: boxes.map((b) => b.map(Math.round)),
    drain: { x: w * 0.44, y: ground + unit * 0.4 },
    big: level.room === 12 || level.room === 29 || level.room === 38,
  }
  rooms.set(level, (room = { key, field, sx, sy, x0: X(0), ground }))
  return room
}

// The floor drain they come up through.
function drawDrain(c, { x, y }, unit) {
  c.save()
  c.translate(x, y)
  c.fillStyle = 'rgba(12, 14, 16, 0.75)'
  c.strokeStyle = 'rgba(190, 200, 205, 0.6)'
  c.lineWidth = 1.4
  c.beginPath()
  c.ellipse(0, 0, unit * 0.65, unit * 0.24, 0, 0, Math.PI * 2)
  c.fill()
  c.stroke()
  for (const dx of [-0.3, 0, 0.3]) {
    c.beginPath()
    c.moveTo(dx * unit, -unit * 0.18)
    c.lineTo(dx * unit, unit * 0.18)
    c.stroke()
  }
  c.restore()
}

// How far down the spider is, 0..1: it lets itself down slowly and climbs back up.
function spiderDrop(pest, t) {
  const w = scareWindows(pest).findLast((s) => s.start <= t)
  if (!w) return 0
  const down = eased((Math.min(t, w.end) - w.start) / 2.4)
  return t < w.end ? down : down * (1 - eased((t - w.end) / 1.2))
}

// The stage supplies the sprite loader. Level generation also runs on Pages without the browser's art imports.
export function drawPests(b, m, g, t, picture) {
  // Never draw blocking bugs on guard-dog rooms or while mopping.
  if (g.mop || !g.level.pest) return
  const { c } = b
  const { w, ground, u } = m
  const pest = g.level.pest
  const rnd = prng((g.level.room + 1) * 7919 + (g.seed || 1))
  const scale = Math.max(0.75, Math.min(1.25, u / 115))
  const st = pestState(pest, t)
  const spSeed = rnd() * 10
  const leftCorner = (g.level.room + (g.seed || 0)) % 2 === 0
  const spX = leftCorner ? w * 0.16 : w * 0.84
  const wind = windAt(g.level, t)
  const still = !g.motion

  // Always keep the creepy empty cobweb in the corner.
  drawCobweb(c, spX, 0, scale * 1.05)

  const room = roomOf(g.level, m, scale)
  const k = sizeAt(scale)
  c.save()
  c.translate(m.X(0), m.Y(0))
  c.scale(m.sx / room.sx, m.sy / room.sy)
  c.translate(-room.x0, -room.ground)
  drawDrain(c, room.field.drain, room.field.unit)
  for (const r of roachesAt(pest, room.field, t, still))
    drawRoach(c, r, k * r.size, t, r.y > room.ground, still ? 0 : t)
  c.restore()

  // The spider lowers itself on its silk and sways.
  const maxDrop = Math.min(ground * 0.42, 200)
  drawSpider(c, spX, 0, maxDrop * (still ? st.level : spiderDrop(pest, t)), scale * 1.05, still ? 0 : t * 0.5, spSeed, wind)

  // A couple of drain flies while the room is taken.
  if (st.level > 0.01) drawFlies(c, w, ground, still ? 0 : t, rnd(), 2, wind, st.level)

  // Last, the one on the glass, over the whole scene.
  const near = closeRoach(pest, room.field, t, still)
  if (near) drawCloseRoach(c, near, still ? 0 : t, picture('roach-close'))
}
