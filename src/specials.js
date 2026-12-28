// Rules of the special stages. Everything the physics asks is a function of (level, time). What a stage
// collects while it is played (seconds held, devices struck, the puddle) is kept on the game's own copy of
// the level, so that the guide, the stream and a replay always read the same thing.
//   level.stagger = { period, duration, amp, seed }  drunk: a lurch to one side at the end of each period
//   level.shake   = true, level.hold                 the urge: seconds since water last flowed
//   level.devices = [{ kind, x, y, r | beam, act, delay, lasts, cap }], level.events   chain reactions
//   level.slick   = { need, from, cap }, level.puddle  his own puddle, and the slip it ends in
//   level.bidet   = { first, period, warn, lasts, need }  a nozzle that comes up and squirts back
//   level.float   = { drag, drift, fall, pull, reach, life, merge, cap }  weightless drops
//   a bumper { kind: 'bag', x, y, w, h, period, phase }  luggage that falls out of its locker
import { encounterSign } from './encounters.js'
import { ashAt } from './wild.js'
import { hashUnit } from './hazards.js'
import { brewAngle, brewSign } from './bar.js'
import { targetX } from './physics.js'

const clamp01 = (x) => Math.max(0, Math.min(1, x))
// A window that opens and closes over `ramp` seconds, from exactly zero.
const window01 = (time, from, to, ramp) => clamp01(Math.min(time - from, to - time) / ramp)

// ---- The lurch -------------------------------------------------------------------------------------
export const STAGGER_WARN = 0.9
const STEADY = { phase: 'calm', side: 1, env: 0, k: 0 }
export function staggerState(level, time = 0) {
  const s = level?.stagger
  if (!s) return STEADY
  const n = Math.floor(time / s.period),
    k = time - n * s.period,
    start = s.period - s.duration
  const side = hashUnit(s.seed, n) < 0.5 ? -1 : 1
  if (k >= start) return { phase: 'on', side, env: window01(k, start, s.period, 0.25), k: 1 }
  if (k >= start - STAGGER_WARN) return { phase: 'warn', side, env: 0, k: (k - start + STAGGER_WARN) / STAGGER_WARN }
  return STEADY
}

// ---- Bladder shake ---------------------------------------------------------------------------------
export const SHAKE = { hop: 3, wild: 6, burst: 10, spurt: 1.2, relief: 8 }
// 0 at ease, 1 hopping, 2 shaking, 3 it has gone off by itself.
export const urge = (level) =>
  !level?.shake ? 0 : level.spurt ? 3 : (level.hold || 0) >= SHAKE.wild ? 2 : (level.hold || 0) >= SHAKE.hop ? 1 : 0
const SHAKES = [[0, 0], [1.5, 8], [4, 21], [13, 12]] // degrees, rad/s

// What the special rules add to the launch angle, in degrees.
export function specialAngle(level, time = 0, aim = 0) {
  let angle = brewAngle(level, time, aim)
  if (level?.stagger) {
    const s = staggerState(level, time)
    angle += s.side * level.stagger.amp * s.env
  }
  if (level?.shake) {
    const [amp, rate] = SHAKES[urge(level)]
    if (amp) angle += amp * Math.sin(rate * time)
  }
  if (level?.slick || level?.wetGround) angle += 34 * acting(level, 'slip', time)
  return angle
}

// ---- Chain reactions -------------------------------------------------------------------------------
// Water on a device sets one thing off after a pause everybody can see. A device that is busy ignores
// more water and works `cap` times a stage, and what it sets off touches no device: no chain can loop.
export const REST = 0.6
const RAMP = 0.2
export function setOff(level, i, time) {
  const device = level.devices[i],
    mine = level.events.filter((e) => e.device === i),
    last = mine.at(-1)
  if (mine.length >= device.cap || (last && time < last.to + REST)) return null
  return note(level, device.act, i, time, device.delay, device.lasts)
}
function note(level, act, device, time, delay, lasts) {
  const event = { act, device, hit: time, from: time + delay, to: time + delay + lasts }
  level.events.push(event)
  return event
}
export function acting(level, act, time) {
  let env = 0
  for (const e of level?.events || []) if (e.act === act && time > e.from && time < e.to) env = Math.max(env, window01(time, e.from, e.to, RAMP))
  return env
}
// The event under way: struck and about to happen, or happening.
export const eventAt = (level, time) => level?.events?.findLast((e) => time >= e.hit && time < e.to) || null

// How hard the fan pushes back, and how hard the tap in the ceiling pushes down, in m/s^2.
export const BLOW = 20
export const SPRAY = 26
export const SPRAY_HALF = 0.42
export function pushX(level, d, time) {
  return d.x > 2.75 ? -BLOW * acting(level, 'blow', time) : 0
}
export function pushY(level, d, time) {
  const tap = level.devices?.find((it) => it.act === 'spray')
  return tap && Math.abs(d.x - tap.tap) < SPRAY_HALF ? -SPRAY * acting(level, 'spray', time) : 0
}

// Where a drop's path first meets a round device: solid ones only, a beam lets it through.
export function strike(level, time, x, y, dx, dy, add) {
  for (let i = 0; i < (level.devices?.length || 0); i++) {
    const it = level.devices[i]
    if (!it.beam) disc(x, y, dx, dy, it.x, it.y, it.r, (hit) => add({ ...hit, type: 'wall', device: i }))
  }
  if (level.bidet && bidetState(level, time).solid)
    disc(x, y, dx, dy, targetX(level, time) + NOZZLE.dx, NOZZLE.y, NOZZLE.r, (hit) => add({ ...hit, type: 'wall', nozzle: true }))
}
function disc(x, y, dx, dy, cx, cy, r, add) {
  const fx = x - cx,
    fy = y - cy
  const a = dx * dx + dy * dy,
    b = fx * dx + fy * dy,
    c = fx * fx + fy * fy - r * r
  if (b >= 0 || !a) return
  const root = b * b - a * c
  if (root < 0) return
  const t = Math.max(0, (-b - Math.sqrt(root)) / a)
  if (t > 1) return
  const nx = fx + dx * t,
    ny = fy + dy * t,
    n = Math.hypot(nx, ny) || 1
  add({ t, nx: nx / n, ny: ny / n })
}
// Whether the step from (x0, y0) to (x1, y1) crosses a beam: an upright line from beam[0] up to beam[1].
export const crosses = (it, x0, y0, x1, y1) => {
  if ((x0 - it.x) * (x1 - it.x) > 0 || x0 === x1) return false
  const y = y0 + ((it.x - x0) / (x1 - x0)) * (y1 - y0)
  return y >= it.beam[0] && y <= it.beam[1]
}

// A lid kept shut by nothing but its spring: the flush button throws it open for a while.
export function flapState(level, time) {
  const open = acting(level, 'lid', time)
  return { closed: open < 0.5, warn: false, shut: 1 - open }
}

// Use the same lean the pose follows. Release or straighten during the warning to regain grip.
export const aimLean = angle => Math.max(-1, Math.min(1, (angle - 44) / 38)) - Math.max(0, Math.min(1, (angle - 92) / 82))
export function wetFooting(level, time, dt, firing, tilt) {
  if (eventAt(level, time)) return
  const lean = aimLean(tilt)
  // A sustained shot at 48° skids after ~2.2 s. A steep lean needs under
  // a second. Brief bursts or staying low let him keep his balance.
  const legacy = level.trialVersion < 4
  const risk = legacy ? (lean > 0.46 ? 0.68 + (lean - 0.46) * 1.8 : 0)
    : lean > -0.16 ? 0.33 + lean * 1.12 : 0
  level.skid = Math.max(0, (level.skid || 0) + dt * (firing && risk ? risk : -3))
  if (level.skid >= 1) {
    note(level, 'slip', -1, time, 0.1, 0.86)
    level.skid = 0
  }
}

// ---- The puddle ------------------------------------------------------------------------------------
export const SLIP_WARN = 0.8
const SLIP_TIME = 1.1
export function wet(level, x, volume, time) {
  const s = level.slick
  if (!s || x > s.from || eventAt(level, time)) return null
  level.puddle = Math.min(s.need, (level.puddle || 0) + volume)
  if (level.puddle < s.need || level.events.length >= s.cap) return null
  return note(level, 'slip', -1, time, SLIP_WARN, SLIP_TIME)
}

// ---- Toilet Revenge --------------------------------------------------------------------------------
export const NOZZLE = { dx: 0.05, y: 1.07, r: 0.14 }
const RISE = 0.3
const DOWN = { phase: 'calm', n: -1, up: 0, k: 0, solid: false }
export function bidetState(level, time = 0) {
  const b = level?.bidet
  if (!b || time < b.first) return DOWN
  const n = Math.floor((time - b.first) / b.period),
    k = time - b.first - n * b.period
  const beaten = level.beaten?.n === n ? level.beaten.at : Infinity
  const end = b.warn + b.lasts
  if (k >= end || time >= beaten + RISE) return { ...DOWN, n }
  const up = Math.min(clamp01(k / RISE), clamp01((end - k) / RISE), clamp01((beaten + RISE - time) / RISE))
  if (time >= beaten) return { phase: 'beaten', n, up, k: 1, solid: false }
  return { phase: k < b.warn ? 'warn' : 'spray', n, up, k: k < b.warn ? k / b.warn : 1, solid: up > 0.6 }
}

// ---- Luggage ---------------------------------------------------------------------------------------
export const BAG = { warn: 0.9, lie: 1.1, g: 9.81 }
export function bagState(bag, time = 0) {
  const fall = Math.sqrt((2 * (bag.y - bag.h / 2)) / BAG.g)
  const k = (((time + bag.phase) % bag.period) + bag.period) % bag.period
  const start = bag.period - BAG.warn - fall - BAG.lie
  if (k < start) return { phase: 'bin', y: bag.y, k: 0 }
  if (k < start + BAG.warn) return { phase: 'warn', y: bag.y, k: (k - start) / BAG.warn }
  const t = k - start - BAG.warn
  if (t < fall) return { phase: 'fall', y: bag.y - (BAG.g * t * t) / 2, k: t / fall }
  return { phase: 'lie', y: bag.h / 2, k: (t - fall) / BAG.lie }
}

// ---- Weightless ------------------------------------------------------------------------------------
// The toilet is a vacuum: it takes what comes near its mouth. The rest slows down and drifts back.
export function floatPull(level, d, time = 0) {
  const f = level.float
  const dx = targetX(level, time) - d.x,
    dy = 0.72 - d.y,
    r = Math.hypot(dx, dy) || 1
  const pull = r < f.reach ? f.pull * (1 - r / f.reach) : 0
  return { ax: -d.vx * f.drag + f.drift + (pull * dx) / r, ay: -d.vy * f.drag - f.fall + (pull * dy) / r }
}
// Drops that touch become one, with the momentum and the water of both, up to `cap`. A grid finds the
// neighbours, so the cost grows with the drops and not with the pairs of them.
export function gather(drops, { merge, cap }) {
  const grid = new Map(),
    out = []
  for (const d of drops) {
    if (d.age < 0.55) {
      out.push(d)
      continue
    }
    const ix = Math.floor(d.x / merge),
      iy = Math.floor(d.y / merge)
    let into = null
    for (let i = -1; i <= 1 && !into; i++)
      for (let j = -1; j <= 1 && !into; j++) {
        const o = grid.get((ix + i) * 4096 + iy + j)
        if (o && (o.vol ?? 1) + (d.vol ?? 1) <= cap && Math.hypot(o.x - d.x, o.y - d.y) < merge) into = o
      }
    if (!into) {
      grid.set(ix * 4096 + iy, d)
      out.push(d)
      continue
    }
    const a = into.vol ?? 1,
      b = d.vol ?? 1
    for (const key of ['x', 'y', 'vx', 'vy']) into[key] = (into[key] * a + d[key] * b) / (a + b)
    into.vol = a + b
  }
  return out
}

// ---- What to warn him of ---------------------------------------------------------------------------
// The one sign at the top: { key, icon, state: 'calm' | 'warn' | 'on', fill }, or null.
export function signOf(level, time) {
  if (!level) return null
  if (level.brew) return brewSign(level, time)
  const event = eventAt(level, time)
  if (event) {
    const on = time >= event.from
    return { key: event.act + (on ? 'On' : 'Soon'), icon: { blow: 'wind', spray: 'rain' }[event.act] || event.act, state: on ? 'on' : 'warn', fill: on ? 1 : (time - event.hit) / (event.from - event.hit) }
  }
  if (level.wetGround && level.skid > 0.2)
    return { key: 'footing', icon: 'slip', state: 'warn', fill: level.skid }
  if (level.ash) {
    const { warning, cough, plume } = ashAt(time)
    if (warning || plume > 0.65) return { key: warning ? 'ash' : 'cough', icon: 'heat', state: warning ? 'warn' : 'on', fill: Math.abs(cough) || plume }
  }
  if (level.submerged) return { key: 'depth', icon: 'drop', state: 'calm', fill: 0 }
  if (level.bidet) {
    const { phase, k } = bidetState(level, time)
    return phase === 'calm' ? { key: 'bidetCalm', icon: 'spray', state: 'calm', fill: 0 }
      : { key: { warn: 'bidetSoon', spray: 'bidetOn', beaten: 'bidetBeaten' }[phase], icon: 'spray', state: phase === 'warn' ? 'warn' : phase === 'spray' ? 'on' : 'calm', fill: k }
  }
  if (level.stagger) {
    const s = staggerState(level, time)
    if (s.phase === 'calm') return { key: 'staggerCalm', icon: 'stagger', state: 'calm', fill: 0 }
    return { key: (s.phase === 'on' ? 'staggerOn' : 'staggerSoon') + (s.side > 0 ? 'Up' : 'Down'), icon: s.side > 0 ? 'up' : 'downward', state: s.phase, fill: s.k }
  }
  if (level.shake) {
    const n = urge(level)
    return { key: 'urge' + n, icon: 'drop', state: ['calm', 'warn', 'on', 'on'][n], fill: n === 3 ? 1 : Math.min(1, (level.hold || 0) / SHAKE.burst) }
  }
  const encounter = encounterSign(level, time)
  if (encounter) return encounter
  if (level.slick) return { key: 'puddle', icon: 'slip', state: level.puddle > level.slick.need * 0.6 ? 'warn' : 'calm', fill: (level.puddle || 0) / level.slick.need }
  const bag = level.bumpers?.filter((b) => b.kind === 'bag').map((b) => bagState(b, time)).find((s) => s.phase === 'warn' || s.phase === 'fall')
  if (bag) return { key: 'bag' + (bag.phase === 'fall' ? 'On' : 'Soon'), icon: 'bag', state: bag.phase === 'fall' ? 'on' : 'warn', fill: bag.k }
  return null
}
