// World coordinates in metres, with positive Y pointing up from the floor.
import { pulseAt, liftAt, hasBeam } from './encounters.js'
import { cabinG, RING_RADIUS, RING_RATE } from './inertia.js'
import { ashAt } from './wild.js'
import { quakeAccel, quakeJiggle, lidClosed, frightOf } from './hazards.js'
import { drivingPressure, exitVelocity, V_MAX } from './bio.js'
import { bossTremble, nerveShot, CONFIDENT_SWAY, CONFIDENT_WIND } from './boss.js'
import { officeSway } from './office.js'
import { clubDizzy } from './club.js'
import { urinalOf, porcelain } from './urinal.js'
import { MATERIALS, impact, levelFixture } from './fixtures.js'
import { BOWL } from './silent.js'
import { specialAngle, pushX, pushY, strike, floatPull, bagState } from './specials.js'
export const STEP = 1 / 120
export const G = 9.81
export const TANK = 200
export const ORIGIN = { x: 2.56, y: 0.78 }
export const WIDTH = 12
export const RIM = 0.81
export const HALF = 0.43
export const MIN_BURST = 10
export const MAX_LEAKS = 16 // rim splash-back can add at most 8% of the tank
export const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi))

// Reality Check stages (level.reality) are life size in the same world units: the stickman's 2 units
// are 1.75 m, a game second is a second, and the stream follows bio.js. Arcade stages are untouched.
export const REAL_M = 0.875 // metres per world unit
export const REAL_RELEASE_M = 0.9
// The campaign's men's room: he is only 1.57 m there, so he holds it lower.
export const ROOM_RELEASE_M = 0.79
export const REAL_RIM_M = 0.4
export const REAL_G = G / REAL_M
const REAL_DRAG = 0.35 // 1/s, linear drag of the drop train in still or fan-driven air
const ARCADE_DIMS = { oy: ORIGIN.y, rim: RIM, kx: 1, ky: 1, drain: HALF }
const realDims = new Map()
// level.opening is the bowl opening and level.drain the part of it that counts, both in metres.
export function dimsOf(level) {
  if (!level?.reality) {
    const f = levelFixture(level)
    return f ? fixtureDims(f) : ARCADE_DIMS
  }
  if (level.urinal) return urinalDims(level.urinal, level.drain, !!level.fixed && level.trialVersion < 3)
  const opening = level.opening || 0.36,
    drain = level.drain || opening
  const key = opening + '|' + drain
  let d = realDims.get(key)
  if (!d) {
    const rim = REAL_RIM_M / REAL_M
    d = { oy: REAL_RELEASE_M / REAL_M, rim, kx: opening / 2 / REAL_M / HALF, ky: rim / RIM, drain: drain / 2 / REAL_M }
    realDims.set(key, d)
  }
  return d
}
// A fixture: `rim` is the height of its mouth, `floor` where the water collects in it.
const fixtureDimsCache = new Map()
function fixtureDims(f) {
  let d = fixtureDimsCache.get(f.id)
  if (!d) {
    d = { ...ARCADE_DIMS, rim: f.aim[1], floor: f.sump[1], aim: f.aim, top: f.top }
    fixtureDimsCache.set(f.id, d)
  }
  return d
}
// A urinal: `rim` is its front lip, `floor` the height of the drain hole, where the water counts.
function urinalDims(id, drain, fixed) {
  const key = id + '|' + drain + '|' + !!fixed
  let d = realDims.get(key)
  if (!d) {
    const u = urinalOf(id),
      half = drain / 2 / REAL_M
    d = { oy: (fixed ? REAL_RELEASE_M : ROOM_RELEASE_M) / REAL_M, rim: u.lip / REAL_M, floor: u.drainY / REAL_M, wall: u.wall / REAL_M,
      front: u.under.at(-1)[0] / REAL_M, kx: half / HALF, ky: u.lip / REAL_M / RIM, drain: half,
      porcelain: porcelain(id, drain / 2).map((run) => run.map(([x, y]) => [x / REAL_M, y / REAL_M])) }
    realDims.set(key, d)
  }
  return d
}
// Cancel the camera's horizontal compression in both the drawing and the collider.
// Life-size toilet openings also have their own conversion from sprite to world units.
export const MAX_TARGET_SCALE = 1.58
export function bowlScale(aspect, level) {
  if (level?.reality && !level.urinal) {
    const { kx, ky } = dimsOf(level)
    return aspect * ky / kx
  }
  return Math.min(MAX_TARGET_SCALE, aspect) * (level?.widen || 1)
}
export function targetX(level, time) {
  return (
    level.x +
    (level.xShift || 0) +
    quakeJiggle(level, time) +
    (level.move || 0) * Math.sin(time * (level.rate || 0) + (level.phase || 0))
  )
}
export function stars(hits, goals) {
  return goals.filter((percent) => hits * 100 >= percent * TANK - 1e-6).length
}

// Human bladder voiding biomechanics (detrusor elasticity & uroflowmetry vs remaining fill):
// - Full elastic stretch (fill >= 60%): peak pressure 100..104 (strongest, farthest arc)
// - Detrusor plateau (18% <= fill < 60%): steady gentle decline 100 -> 90
// - Terminal collapse (fill < 18%): sharp pressure drop 90 -> 0 (droops, slows, sputters)
export function bladderPressure(spent = 0, tank = TANK) {
  const fill = clamp((tank - spent) / tank, 0, 1)
  if (fill >= 0.6) return 100 + ((fill - 0.6) / 0.4) * 4
  if (fill >= 0.18) return 90 + ((fill - 0.18) / 0.42) * 10
  return 90 * Math.pow(fill / 0.18, 1.38)
}

// Per-climate physics. Optional fields (default in brackets): gravity [1] scales g, push [0] is an
// extra downward acceleration (m/s^2), windMul [1] scales the steady wind, gustMul [1] scales
// the level's gust and gustAdd [0] adds a built-in gust (m/s) that is independent of level.gust,
// spread [1] scales the per-drop stream scatter (humid air breaks the jet up).
export const WEATHER = {
  calm: { drag: 0.115, speedScale: 1, swayAmp: 0, swayFreq: 0, thermal: 0, staminaRate: 1 },
  wind: { drag: 0.118, speedScale: 1, swayAmp: 1.5, swayFreq: 2.6, thermal: 0, staminaRate: 1.05 },
  sandstorm: {
    drag: 0.145,
    speedScale: 0.93,
    swayAmp: 2.3,
    swayFreq: 4.1,
    thermal: 0,
    staminaRate: 1.12,
  },
  fog: { drag: 0.135, speedScale: 0.95, swayAmp: 1.1, swayFreq: 1.8, thermal: 0, staminaRate: 1.04 },
  cold: { drag: 0.122, speedScale: 0.89, swayAmp: 2.8, swayFreq: 16.0, thermal: 0, staminaRate: 1.15 },
  heat: { drag: 0.108, speedScale: 1.07, swayAmp: 1.8, swayFreq: 2.3, thermal: 0.72, staminaRate: 1.32 },
  rain: {
    drag: 0.128,
    speedScale: 0.985,
    swayAmp: 0.7,
    swayFreq: 2.2,
    thermal: 0,
    staminaRate: 1.06,
    push: 0.9,
  },
  snow: { drag: 0.124, speedScale: 0.92, swayAmp: 2.2, swayFreq: 13.0, thermal: 0, staminaRate: 1.12 },
  storm: {
    drag: 0.138,
    speedScale: 0.955,
    swayAmp: 1.9,
    swayFreq: 3.4,
    thermal: 0,
    staminaRate: 1.14,
    push: 1.3,
    windMul: 1.25,
    gustMul: 1.6,
    gustAdd: 1.3,
  },
  lowgrav: {
    drag: 0.104,
    speedScale: 1,
    swayAmp: 0,
    swayFreq: 0,
    thermal: 0,
    staminaRate: 0.96,
    gravity: 0.55,
  },
  humid: {
    drag: 0.124,
    speedScale: 0.965,
    swayAmp: 0.9,
    swayFreq: 2.0,
    thermal: 0,
    staminaRate: 1.18,
    spread: 3.2,
  },
}

export function weatherOf(level) {
  return WEATHER[level?.weather || 'calm'] || WEATHER.calm
}

export function windAt(level, time = 0, windScale = 1) {
  const w = weatherOf(level)
  const phase = level?.phase || 0
  let base =
    (level?.wind || 0) * (w.windMul || 1) +
    (level?.windShift || 0) +
    (level?.gust || 0) *
      (w.gustMul || 1) *
      Math.sin(time * (level?.gustRate || 1.7) + phase)
  // Thunderstorm squalls: a second, faster gust train that exists on every storm stage.
  if (w.gustAdd) base += w.gustAdd * Math.sin(time * 2.9 + phase * 1.7 + 0.8)
  // Snow squalls are part of the same wind used for drag, the guide and the HUD.
  if (level?.encounter === 'snowman') base -= 5.2 * pulseAt(time) * (level.reality ? 0.3 : 1)
  return base * windScale
}

// ---------------------------------------------------------------------------------------------
// Tightrope (level.rope = { y, sway, rate, phase? }). The stickman stands `y` metres above the
// floor on a wire and constantly rebalances: the launch angle oscillates by up to `sway` degrees
// and the launch point slides a few centimetres. Pure function of (level, time).
export function standY(level) {
  return level?.rope?.y || 0
}
export function ropeBalance(level, time = 0) {
  const r = level?.rope
  if (!r) return { angle: 0, dx: 0, osc: 0 }
  const ph = r.phase || 0
  const k = (r.rate || 1) * time + ph
  const osc = 0.8 * Math.sin(k) + 0.2 * Math.sin(1.73 * k + 1.1 + ph)
  const sway = r.sway || 0
  return { angle: sway * osc, dx: 0.009 * sway * Math.sin(k - 0.9), osc }
}
export function originOf(level, time = 0) {
  const r = ropeBalance(level, time)
  return { x: ORIGIN.x + r.dx - (level?.brew?.back || 0), y: dimsOf(level).oy + standY(level) }
}

// A readable, centered sway cycle shared by the rig, the guide and the stream.
// On a rope, the existing balance already contributes most of the movement.
export function drunkSway(level, time = 0) {
  const d = level?.drunk || 0
  if (!d) return 0
  const amplitude = (0.9 + 3.3 * d) * (level.rope ? 0.55 : 1)
  const period = 3.4 - 0.5 * d
  return amplitude * Math.sin(time * (2 * Math.PI / period) + (level.phase || 0))
}

export function effectiveShot(
  angle,
  power,
  stamina = 100,
  level = null,
  time = 0,
  spread = 0,
  swayScale = 1,
  speedScaleBonus = 1,
) {
  const w = weatherOf(level)
  const sway = w.swayAmp
    ? (Math.sin(time * w.swayFreq) * w.swayAmp + Math.cos(time * w.swayFreq * 0.63) * w.swayAmp * 0.35) *
      swayScale
    : 0
  const rope = level?.rope ? ropeBalance(level, time).angle : 0
  const nerves = bossTremble(level, time)
  const office = officeSway(level, time) * swayScale
  const fright = frightOf(level, time)
  const flutter = nerveShot(level, time)
  const dizzy = clubDizzy(level, time)
  const cough = level?.ash ? ashAt(time).cough : 0
  const effAngle = angle + 23 * cough + sway + rope + nerves + drunkSway(level, time) + specialAngle(level, time, angle) + fright.angle + flutter.angle + office + dizzy.angle + spread * (w.spread || 1) * 0.53
  let speed
  if (level?.reality) {
    // Climate, drink and physique act on the driving pressure; speed goes with its square root.
    const pressure = drivingPressure(stamina, power, (w.speedScale * speedScaleBonus) ** 2)
    speed = Math.min(V_MAX, exitVelocity(pressure) * (1 + 0.006 * spread * (w.spread || 1))) / REAL_M
  } else {
    const pFactor = stamina >= 20 ? 0.61 + 0.0039 * stamina : 0.34 + 0.0174 * stamina
    speed =
      (3.34 + power * 0.079) *
      (pFactor + 0.006 * spread * (w.spread || 1)) *
      w.speedScale *
      speedScaleBonus
  }
  speed *= 1 + fright.speed
  speed *= 1 + flutter.speed
  speed *= 1 + dizzy.speed
  if (cough) speed *= 1 - 0.27 * Math.abs(cough)
  // Counterpressure consumes part of the available head. Low power only dribbles.
  if (level?.submerged) speed = Math.sqrt(Math.max(0.36, speed * speed - 5.9 ** 2))
  // Tremor and startle modifiers also have to respect the life-size speed limit.
  if (level?.reality && !(level.trialVersion < 4)) speed = Math.min(V_MAX / REAL_M, speed)
  return { angle: effAngle, speed, sway }
}

export function launch(
  angle,
  power,
  stamina = 100,
  spread = 0,
  level = null,
  time = 0,
  swayScale = 1,
  speedScaleBonus = 1,
) {
  const { angle: effAngle, speed } = effectiveShot(
    angle,
    power,
    stamina,
    level,
    time,
    spread,
    swayScale,
    speedScaleBonus,
  )
  const a = (effAngle * Math.PI) / 180
  const origin = originOf(level, time)
  return {
    ...origin,
    ox: origin.x,
    oy: origin.y,
    vx: Math.cos(a) * speed,
    vy: Math.sin(a) * speed,
    age: 0,
    bounces: 0,
    ax: 0,
    ay: level?.reality ? -REAL_G : -G * (weatherOf(level).gravity || 1),
  }
}

export function acceleration(d, windOrLevel, time = 0, dragOverride, windScale = 1) {
  let wind, drag, thermal, down,
    shake = 0
  if (typeof windOrLevel === 'number') {
    wind = windOrLevel * windScale
    drag = dragOverride ?? 0.115
    thermal = 0
    down = G
  } else if (windOrLevel.reality) {
    // level.wind is an indoor air speed in m/s here.
    wind = windAt(windOrLevel, time, windScale) / REAL_M
    drag = dragOverride ?? REAL_DRAG
    thermal = 0
    down = REAL_G
  } else if (windOrLevel.float) return floatPull(windOrLevel, d, time)
  else {
    const w = weatherOf(windOrLevel)
    wind = windAt(windOrLevel, time, windScale)
    drag = dragOverride ?? (windOrLevel.submerged ? 0.63 : w.drag)
    thermal = w.thermal
    down = G * (w.gravity || 1) + (w.push || 0)
    shake = quakeAccel(windOrLevel, time)
    const kind = windOrLevel.inertia
    if (kind === 'train') shake -= G * cabinG(kind, time)
    else if (kind === 'lift') down += G * cabinG(kind, time)
    else if (kind === 'ring') {
      // Rotating deck in orbit. Centrifugal acceleration is radial and the
      // Coriolis term acts perpendicular to velocity relative to the deck.
      shake += RING_RATE ** 2 * (d.x - WIDTH / 2) + 2 * RING_RATE * d.vy
      down = RING_RATE ** 2 * (RING_RADIUS - d.y) + 2 * RING_RATE * d.vx
    }
    if (windOrLevel.events?.length) {
      shake += pushX(windOrLevel, d, time)
      down -= pushY(windOrLevel, d, time)
    }
  }
  if (hasBeam(windOrLevel)) down -= liftAt(d.x, time)
  return {
    ax: (wind - d.vx) * drag + shake,
    ay: -down + thermal - d.vy * drag,
  }
}

// Midpoint velocity keeps the zero-drag case exact for a constant gravity field.
export function integrate(d, windOrLevel, dt = STEP, drag, time = 0, windScale = 1) {
  const { ax, ay } = acceleration(d, windOrLevel, time, drag, windScale)
  d.x += dt * (d.vx + (ax * dt) / 2)
  d.y += dt * (d.vy + (ay * dt) / 2)
  d.vx += dt * ax
  d.vy += dt * ay
  d.ax = ax
  d.ay = ay
  d.age += dt
}

// Sweep the relative trajectory through each solid, including the moving bowl.
// Return the point of contact and normal, not just the end-of-step position.
function box(x, y, dx, dy, left, right, top, type) {
  const u1 = (left - x) / (dx || 1e-10),
    u2 = (right - x) / (dx || 1e-10)
  const v = (top - y) / (dy || 1e-10)
  const entry = Math.max(0, Math.min(u1, u2), dy < 0 ? v : 0)
  if (entry > Math.min(1, Math.max(u1, u2), dy >= 0 ? v : 1)) return null
  return { t: entry, type, nx: entry === v ? 0 : -Math.sign(dx), ny: entry === v ? 1 : 0 }
}

// A shut lid: a flat cover just above the rim, from its front edge to the hinge.
export const LID_Y = RIM + 0.045
export const LID_FRONT = -0.57
export const LID_BACK = 0.5

// Outer porcelain in metres relative to the water centre. The sides slope
// inward below the rim, leaving free space under the front of the bowl.
// Opening sits strictly at [-HALF, RIM] .. [HALF, RIM] for every toilet.
const CERAMIC_CLASSIC = [
  [-HALF, RIM],
  [-HALF, RIM + 0.034],
  [-0.54, RIM + 0.025],
  [-0.565, 0.72],
  [-0.524, 0.59],
  [-0.441, 0.49],
  [-0.27, 0.415],
  [-0.032, 0.35],
  [-0.16, 0.19],
  [-0.168, 0.08],
  [-0.085, 0],
  [0.71, 0],
  [0.836, 0.095],
  [0.74, 0.39],
  [0.74, 0.6],
  [1.028, 0.64],
  [1.063, 0.76],
  [1.063, 1.55],
  [1.095, 1.56],
  [1.095, 1.606],
  [0.834, 1.813],
  [0.428, 1.774],
  [0.352, 1.683],
  [0.354, 1.445],
  [HALF, 1.116],
  [HALF, RIM],
]

// Per-toilet accurate silhouettes calibrated to the 640x640 renders (opening (260,342), base y=590).
const BOWL_FRONT = [
  [-HALF, RIM],
  [-HALF, RIM + 0.03],
  [-0.548, RIM + 0.02],
  [-0.565, 0.72],
  [-0.51, 0.58],
  [-0.36, 0.46],
]
const CERAMIC_PROFILES = {
  classic: { pts: CERAMIC_CLASSIC, lidFrom: 16, maxAboveRim: 1.02 },
  gold: { pts: CERAMIC_CLASSIC, lidFrom: 16, maxAboveRim: 1.02 },
  hover: {
    // Floating pod: open space beneath & low angled stabilizer fin only (no invisible rear tank!).
    pts: [
      ...BOWL_FRONT,
      [-0.17, 0.38],
      [0.54, 0.41],
      [0.76, 0.67],
      [1.05, 1.12],
      [0.94, 1.2],
      [0.52, 0.83],
      [HALF, RIM],
    ],
    lidFrom: 9,
    maxAboveRim: 0.42,
  },
  smart: {
    // Tankless Japanese smart bidet: smooth low monoblock rear.
    pts: [
      ...BOWL_FRONT,
      [-0.16, 0.18],
      [-0.12, 0],
      [0.74, 0],
      [0.83, 0.35],
      [0.84, 0.72],
      [0.79, 0.94],
      [0.64, 1.05],
      [HALF, 0.88],
      [HALF, RIM],
    ],
    lidFrom: 10,
    maxAboveRim: 0.28,
  },
  squat: {
    // Traditional Asian ceramic basin: stepped platform + low curved splash hood.
    pts: [
      [-HALF, RIM],
      [-HALF, RIM + 0.025],
      [-0.55, RIM + 0.02],
      [-0.6, 0.74],
      [-0.6, 0.0],
      [0.82, 0.0],
      [0.82, 0.74],
      [0.76, 0.94],
      [0.62, 1.03],
      [HALF, 0.87],
      [HALF, RIM],
    ],
    lidFrom: 7,
    maxAboveRim: 0.26,
  },
  outhouse: {
    // Rustic timber privy box with low backrest.
    pts: [
      [-HALF, RIM],
      [-HALF, RIM + 0.025],
      [-0.56, RIM + 0.02],
      [-0.58, 0.72],
      [-0.56, 0],
      [0.84, 0],
      [0.88, 0.86],
      [0.92, 1.18],
      [0.76, 1.18],
      [0.68, 0.9],
      [HALF, RIM],
    ],
    lidFrom: 7,
    maxAboveRim: 0.4,
  },
  medieval: {
    // Castle stone garderobe bench with carved back corbel.
    pts: [
      [-HALF, RIM],
      [-HALF, RIM + 0.025],
      [-0.56, RIM + 0.02],
      [-0.56, 0.7],
      [-0.48, 0],
      [0.9, 0],
      [0.95, 0.86],
      [0.95, 1.32],
      [0.76, 1.32],
      [0.68, 0.9],
      [HALF, RIM],
    ],
    lidFrom: 7,
    maxAboveRim: 0.54,
  },
  victorian: {
    // Raised mahogany lid + high cistern.
    pts: [
      ...BOWL_FRONT,
      [-0.22, 0.4],
      [-0.18, 0],
      [0.52, 0],
      [0.62, 0.46],
      [0.76, 0.6],
      [0.84, 1.44],
      [1.1, 1.44],
      [1.1, 1.85],
      [0.49, 1.85],
      [0.49, 1.48],
      [0.55, 1.25],
      [0.5, 1.56],
      [0.4, 1.52],
      [HALF, RIM],
    ],
    lidFrom: 12,
    maxAboveRim: 1.05,
  },
  roman: {
    // Sculpted marble bench + arched rear backdrop.
    pts: [
      [-HALF, RIM],
      [-HALF, RIM + 0.025],
      [-0.55, RIM + 0.02],
      [-0.57, 0.58],
      [-0.4, 0.56],
      [-0.4, 0],
      [0.98, 0],
      [1.05, 0.62],
      [1.05, 1.5],
      [0.82, 1.77],
      [0.56, 1.72],
      [0.52, 1.46],
      [0.52, 0.83],
      [HALF, RIM],
    ],
    lidFrom: 8,
    maxAboveRim: 0.98,
  },
  stone: {
    // Prehistoric boulder basin + standing monolith.
    pts: [
      ...BOWL_FRONT,
      [-0.28, 0.34],
      [-0.33, 0],
      [1.0, 0],
      [1.05, 1.54],
      [0.86, 1.77],
      [0.58, 1.72],
      [0.46, 1.45],
      [0.5, 0.85],
      [HALF, RIM],
    ],
    lidFrom: 9,
    maxAboveRim: 0.98,
  },
  portal: {
    // Floating containment bowl + rear gyro-ring.
    pts: [
      ...BOWL_FRONT,
      [-0.26, 0.45],
      [0.36, 0.45],
      [0.56, 0.78],
      [0.92, 1.06],
      [0.96, 1.38],
      [0.72, 1.59],
      [0.44, 1.45],
      [0.42, 1.08],
      [HALF, RIM],
    ],
    lidFrom: 9,
    maxAboveRim: 0.8,
  },
}

export function ceramicFor(toiletId) {
  return CERAMIC_PROFILES[toiletId] || CERAMIC_PROFILES.classic
}

function contact(x, y, dx, dy, scale, add, profile = CERAMIC_PROFILES.classic) {
  const ceramic = profile.pts
  for (let i = 1; i < ceramic.length; i++) {
    const [x1, y1] = ceramic[i - 1],
      [x2, y2] = ceramic[i]
    if (Math.min(x, x + dx) > Math.max(x1, x2) || Math.max(x, x + dx) < Math.min(x1, x2)) continue
    const sx = x2 - x1,
      sy = y2 - y1,
      cross = dx * sy - dy * sx
    if (cross >= -1e-10) continue
    const t = ((x1 - x) * sy - (y1 - y) * sx) / cross
    const u = ((x1 - x) * dy - (y1 - y) * dx) / cross
    if (t < 0 || t > 1 || u < 0 || u > 1) continue
    const length = Math.hypot(sx * scale, sy)
    add({ t, nx: sy / length, ny: (-sx * scale) / length, type: i >= profile.lidFrom ? 'lid' : 'rim' })
  }
}
// A urinal. x is relative to the drain hole (widened with level.scale like the bowl). The porcelain is
// solid from both sides; only what comes down through the hole counts; behind it is the wall.
function urinal(x, y, dx, dy, dims, scale, add) {
  for (let r = 0; r < dims.porcelain.length; r++) {
    const run = dims.porcelain[r]
    for (let i = 1; i < run.length; i++) {
      const [x1, y1] = run[i - 1],
        [x2, y2] = run[i]
      const sx = x2 - x1,
        sy = y2 - y1,
        cross = dx * sy - dy * sx
      if (Math.abs(cross) < 1e-12) continue
      const t = ((x1 - x) * sy - (y1 - y) * sx) / cross
      const u = ((x1 - x) * dy - (y1 - y) * dx) / cross
      if (t < 0 || t > 1 || u < 0 || u > 1) continue
      const side = cross < 0 ? 1 : -1,
        length = Math.hypot(sx * scale, sy)
      // Which stretch it struck, for the wet streak drawn there.
      add({ t, nx: (side * sy) / length, ny: (-side * sx * scale) / length, type: 'rim', run: r, seg: i, u })
    }
  }
  if (dy < 0 && y >= dims.floor && y + dy <= dims.floor) {
    const t = (dims.floor - y) / dy
    if (Math.abs(x + dx * t) < dims.drain) add({ t, nx: 0, ny: 1, type: 'water' })
  }
  const { wall } = dims
  if (x < wall && x + dx >= wall) add({ t: (wall - x) / dx, nx: -1, ny: 0, type: 'wall' })
}

// A fixture. x is relative to the middle of its mouth, like the toilet's. Its walls are solid from both
// sides: a hit on the inside (or on the water in it) is caught, one on the outside is a miss.
function fixtureContact(x, y, dx, dy, f, scale, add) {
  run(x, y, dx, dy, f.outer, scale, add, false)
  run(x, y, dx, dy, f.inner, scale, add, true)
  const pool = f.pool
  if (pool && dy < 0 && y >= pool[0][1] && y + dy <= pool[0][1]) {
    const t = (pool[0][1] - y) / dy,
      at = x + dx * t
    if (at >= pool[0][0] && at <= pool[1][0]) add({ t, nx: 0, ny: 1, type: 'water', fix: 'pool' })
  }
}
function run(x, y, dx, dy, pts, scale, add, inside) {
  for (let i = 1; i < pts.length; i++) {
    const x1 = pts[i - 1][0],
      y1 = pts[i - 1][1]
    const sx = pts[i][0] - x1,
      sy = pts[i][1] - y1,
      cross = dx * sy - dy * sx
    if (Math.abs(cross) < 1e-12) continue
    const t = ((x1 - x) * sy - (y1 - y) * sx) / cross
    const u = ((x1 - x) * dy - (y1 - y) * dx) / cross
    if (t < 0 || t > 1 || u < 0 || u > 1) continue
    const side = cross < 0 ? 1 : -1,
      length = Math.hypot(sx * scale, sy)
    const hit = { t, nx: (side * sy) / length, ny: (-side * sx * scale) / length, type: inside ? 'water' : 'rim' }
    if (inside) {
      hit.fix = 'wall'
      hit.seg = i
      hit.u = u
    }
    add(hit)
  }
}

// The 3 AM bowl, opened up: porcelain that drains into the water, and the water itself.
function silentBowl(x, y, dx, dy, scale, add) {
  for (const wall of BOWL.porcelain) {
    run(x, y, dx, dy, wall, scale, (hit) => add({ ...hit, fix: undefined, bowl: 'porcelain' }), true)
  }
  const { water } = BOWL
  if (dy < 0 && y >= water.y && y + dy <= water.y) {
    const t = (water.y - y) / dy,
      at = x + dx * t
    if (at >= water.from && at <= water.to) add({ t, nx: 0, ny: 1, type: 'water', bowl: 'water' })
  }
}

// ---------------------------------------------------------------------------------------------
// Obstacle geometry. Static kinds (ceiling, backwall, cushion, pad) are one fixed segment.
// Moving kinds are pure functions of time so predict() and the live simulation agree exactly:
//   pendulum { px, py, length, amp, rate, phase?, bob? }  rod pivot->tip + a closed `bob`-wide lamp shell
//   fan      { cx, cy, r, blades, rate, phase?, hw? }     `blades` closed paddles (half-width hw), rad/s
//   slider   { x1, y1, x2, y2, dx, dy, rate, phase?, thick? } solid panel (thick m) shifted by (dx,dy)*sin(rate t+phase)
//   pad      { x1, x2, y, bounce? }                       trampoline top, bounce capped at 1.05
export const PAD_BOUNCE = 1.05
export const PENDULUM_BOB = 0.8
export const SLIDER_THICK = 0.3
export const FAN_HUB = 0.1
export const MOVING_KINDS = { pendulum: 1, fan: 1, slider: 1, bag: 1 }
export const isMoving = (bm) => !!MOVING_KINDS[bm.kind]
const TAU = Math.PI * 2
export function pendulumPose(bm, time) {
  const th = (bm.amp || 0) * Math.sin((bm.rate || 1) * time + (bm.phase || 0))
  const s = Math.sin(th),
    c = Math.cos(th)
  return { th, tx: bm.px + bm.length * s, ty: bm.py - bm.length * c, s, c }
}
export function fanAngle(bm, time) {
  return (bm.rate || 1) * time + (bm.phase || 0)
}
export function sliderOffset(bm, time) {
  const k = Math.sin((bm.rate || 1) * time + (bm.phase || 0))
  return { ox: (bm.dx || 0) * k, oy: (bm.dy || 0) * k }
}
function put(out, i, x1, y1, x2, y2) {
  const s = out[i]
  if (s) {
    s.x1 = x1
    s.y1 = y1
    s.x2 = x2
    s.y2 = y2
  } else out[i] = { x1, y1, x2, y2 }
}
// Segments of one obstacle at `time`. Pass `out` to reuse the previous result's objects.
export function bumperSegments(bm, time, out = []) {
  let n = 0
  switch (bm.kind) {
    case 'pendulum': {
      // Rod, then the lamp as a closed shell: rim, two sloped sides and a flat cap, so the
      // stream cannot slip into the shade.
      const { tx, ty, s, c } = pendulumPose(bm, time)
      put(out, n++, bm.px, bm.py, tx, ty)
      const half = (bm.bob ?? PENDULUM_BOB) / 2
      if (half > 0) {
        const hr = half * 1.12,
          q = half * 0.18
        const ax = tx - c * half,
          ay = ty - s * half,
          bx = tx + c * half,
          by = ty + s * half
        const cx0 = tx - s * hr,
          cy0 = ty + c * hr // cap centre, up the rod from the rim
        const lx = cx0 - c * q,
          ly = cy0 - s * q,
          rx = cx0 + c * q,
          ry = cy0 + s * q
        put(out, n++, ax, ay, bx, by)
        put(out, n++, ax, ay, lx, ly)
        put(out, n++, bx, by, rx, ry)
        put(out, n++, lx, ly, rx, ry)
      }
      break
    }
    case 'fan': {
      // Each blade is a thin steel paddle: two long edges and a tip edge (closed from outside).
      const count = Math.max(1, Math.round(bm.blades || 3))
      const a0 = fanAngle(bm, time)
      const hw = bm.hw ?? Math.min(0.11, bm.r * 0.12)
      for (let i = 0; i < count; i++) {
        const a = a0 + (i * TAU) / count
        const c = Math.cos(a),
          s = Math.sin(a)
        const ex = bm.cx + c * bm.r,
          ey = bm.cy + s * bm.r
        put(out, n++, bm.cx + c * FAN_HUB - s * hw, bm.cy + s * FAN_HUB + c * hw, ex - s * hw, ey + c * hw)
        put(out, n++, bm.cx + c * FAN_HUB + s * hw, bm.cy + s * FAN_HUB - c * hw, ex + s * hw, ey - c * hw)
        put(out, n++, ex - s * hw, ey + c * hw, ex + s * hw, ey - c * hw)
      }
      break
    }
    case 'slider': {
      // A solid glass panel: its two faces and two end edges (thickness `thick`, default 0.3 m).
      const { ox, oy } = sliderOffset(bm, time)
      const ax = bm.x1 + ox,
        ay = bm.y1 + oy,
        bx = bm.x2 + ox,
        by = bm.y2 + oy
      const len = Math.hypot(bx - ax, by - ay) || 1
      const h = (bm.thick ?? SLIDER_THICK) / 2
      const nx = (-(by - ay) / len) * h,
        ny = ((bx - ax) / len) * h
      put(out, n++, ax + nx, ay + ny, bx + nx, by + ny)
      put(out, n++, ax - nx, ay - ny, bx - nx, by - ny)
      put(out, n++, ax + nx, ay + ny, ax - nx, ay - ny)
      put(out, n++, bx + nx, by + ny, bx - nx, by - ny)
      break
    }
    case 'bag': {
      // Luggage: solid only while it falls and while it lies there.
      const { phase, y } = bagState(bm, time)
      if (phase === 'bin' || phase === 'warn') break
      const l = bm.x - bm.w / 2,
        r = bm.x + bm.w / 2
      put(out, n++, l, y + bm.h / 2, r, y + bm.h / 2)
      put(out, n++, l, y - bm.h / 2, r, y - bm.h / 2)
      put(out, n++, l, y - bm.h / 2, l, y + bm.h / 2)
      put(out, n++, r, y - bm.h / 2, r, y + bm.h / 2)
      break
    }
    case 'pad': {
      const y = bm.y ?? bm.y1
      put(out, n++, bm.x1, y, bm.x2, y)
      break
    }
    default:
      put(out, n++, bm.x1, bm.y1, bm.x2, bm.y2)
  }
  out.length = n
  return out
}
// Highest point an obstacle can reach (camera framing).
export function bumperTop(bm) {
  switch (bm.kind) {
    case 'pendulum':
      return bm.py
    case 'fan':
      return bm.cy + bm.r
    case 'slider':
      return Math.max(bm.y1, bm.y2) + Math.max(0, bm.dy || 0, -(bm.dy || 0))
    case 'bag':
      return bm.y + bm.h
    case 'pad':
      return (bm.y ?? bm.y1) + 0.2
    default:
      return Math.max(bm.y1, bm.y2)
  }
}
// Two time samples per step are cached per obstacle: every live drop asks for the same pair.
const segCache = new WeakMap()
function segmentsAt(bm, time, keep) {
  let e = segCache.get(bm)
  if (!e) segCache.set(bm, (e = { t0: NaN, s0: null, t1: NaN, s1: null, flip: 0 }))
  if (e.t0 === time) return e.s0
  if (e.t1 === time) return e.s1
  // Recompute into the older slot, reusing its segment objects (no allocation per step), but never
  // clobber `keep` (the start-of-step geometry that the caller still needs).
  let second = e.flip === 1
  if ((second && e.s1 === keep) || (!second && e.s0 === keep)) second = !second
  if (second) {
    e.t1 = time
    e.s1 = bumperSegments(bm, time, e.s1 || [])
    e.flip = 0
    return e.s1
  }
  e.t0 = time
  e.s0 = bumperSegments(bm, time, e.s0 || [])
  e.flip = 1
  return e.s0
}
// Earliest contact (0..1 of the step) between the drop path and one segment that moves
// linearly from `a` to `b` during the step. The signed area cross(drop - p1, p2 - p1) is
// quadratic in the step fraction, so solve it exactly rather than sampling.
function sweepMoving(x, y, dx, dy, a, b, bounce, kind, index) {
  // Cheap reject: path box vs the box swept by the segment during this step.
  if (
    Math.max(x, x + dx) < Math.min(a.x1, a.x2, b.x1, b.x2) ||
    Math.min(x, x + dx) > Math.max(a.x1, a.x2, b.x1, b.x2) ||
    Math.max(y, y + dy) < Math.min(a.y1, a.y2, b.y1, b.y2) ||
    Math.min(y, y + dy) > Math.max(a.y1, a.y2, b.y1, b.y2)
  )
    return null
  const ex0 = a.x2 - a.x1,
    ey0 = a.y2 - a.y1
  const dEx = b.x2 - b.x1 - ex0,
    dEy = b.y2 - b.y1 - ey0
  const Ax = x - a.x1,
    Ay = y - a.y1
  const dPx = b.x1 - a.x1,
    dPy = b.y1 - a.y1
  const dAx = dx - dPx,
    dAy = dy - dPy
  const c0 = Ax * ey0 - Ay * ex0
  const c1 = Ax * dEy + dAx * ey0 - (Ay * dEx + dAy * ex0)
  const c2 = dAx * dEy - dAy * dEx
  const roots = []
  if (Math.abs(c2) < 1e-12) {
    if (Math.abs(c1) > 1e-12) roots.push(-c0 / c1)
  } else {
    const disc = c1 * c1 - 4 * c2 * c0
    if (disc >= 0) {
      const sq = Math.sqrt(disc)
      const r1 = (-c1 - sq) / (2 * c2),
        r2 = (-c1 + sq) / (2 * c2)
      roots.push(Math.min(r1, r2), Math.max(r1, r2))
    }
  }
  for (const t of roots) {
    if (t < 0 || t > 1) continue
    const ex = ex0 + dEx * t,
      ey = ey0 + dEy * t
    const len2 = ex * ex + ey * ey
    if (len2 < 1e-12) continue
    const px = Ax + dAx * t,
      py = Ay + dAy * t
    const u = (px * ex + py * ey) / len2
    if (u < 0 || u > 1) continue
    const len = Math.sqrt(len2)
    let nx = -ey / len,
      ny = ex / len
    if (dAx * nx + dAy * ny > 0) {
      nx = -nx
      ny = -ny
    }
    return {
      t,
      nx,
      ny,
      type: 'bumper',
      kind,
      bounce,
      bumperIndex: index,
      moving: true,
      // Velocity of the contact point on the obstacle (m/s).
      vsx: (dPx + dEx * u) / STEP,
      vsy: (dPy + dEy * u) / STEP,
    }
  }
  return null
}

export function fly(d, level, time, player, windScale = 1) {
  const { x, y } = d
  integrate(d, level, STEP, undefined, time, windScale)
  const dx = d.x - x,
    dy = d.y - y
  let impact
  function add(hit) {
    if (hit && (!impact || hit.t < impact.t)) impact = hit
  }
  if (level.bumpers) {
    for (let i = 0; i < level.bumpers.length; i++) {
      const bm = level.bumpers[i]
      if (isMoving(bm)) {
        const now = segmentsAt(bm, time),
          next = segmentsAt(bm, time + STEP, now)
        const bounce = bm.bounce ?? 0.7
        for (let k = 0; k < Math.min(now.length, next.length); k++) add(sweepMoving(x, y, dx, dy, now[k], next[k], bounce, bm.kind, i))
        continue
      }
      const pad = bm.kind === 'pad'
      const y1 = pad ? (bm.y ?? bm.y1) : bm.y1,
        y2 = pad ? y1 : bm.y2
      const sx = bm.x2 - bm.x1,
        sy = y2 - y1
      const cross = dx * sy - dy * sx
      if (Math.abs(cross) < 1e-10) continue
      const t = ((bm.x1 - x) * sy - (y1 - y) * sx) / cross
      const u = ((bm.x1 - x) * dy - (y1 - y) * dx) / cross
      if (t < 0 || t > 1 || u < 0 || u > 1) continue
      const len = Math.hypot(sx, sy) || 1
      let nx = -sy / len,
        ny = sx / len
      if (dx * nx + dy * ny > 0) {
        nx = -nx
        ny = -ny
      }
      add({
        t,
        nx,
        ny,
        type: 'bumper',
        kind: bm.kind || 'cushion',
        bounce: pad ? Math.min(bm.bounce ?? PAD_BOUNCE, PAD_BOUNCE) : (bm.bounce ?? 0.84),
        bumperIndex: i,
      })
    }
  }
  if (level.devices || level.bidet) strike(level, time, x, y, dx, dy, add)
  if (level.wall) {
    const [mid, height] = level.wall
    add(box(x, y, dx, dy, mid - 0.24, mid + 0.24, height, 'wall'))
  }
  const tx = targetX(level, time)
  const scale = level.scale || 1
  const rel = (x - tx) / scale
  const mx = (dx - (targetX(level, time + STEP) - tx)) / scale
  const dims = dimsOf(level)
  const { kx, ky } = dims
  const h = dims.rim + (level.lift || 0)
  const profile = ceramicFor(level.toilet)
  const fixture = levelFixture(level)
  if (level.urinal) urinal(rel, y, mx, dy, dims, scale, add)
  else if (fixture) {
    const lift = level.lift || 0
    if (rel > fixture.minX - 0.3 && rel < fixture.maxX + 0.3 && Math.min(d.y, y) <= lift + fixture.top + 0.1)
      fixtureContact(rel, y - lift, mx, dy, fixture, scale, add)
    if (lift) add(box(rel, y, mx, dy, -0.73, 1.05, lift, 'base'))
  } else if (level.silent) {
    silentBowl(rel, y, mx, dy, scale, add)
    contact(rel, y, mx, dy, scale, add)
  } else if (rel > -0.95 && rel < 1.3) {
    const top = LID_Y + (level.lift || 0)
    if (dy < 0 && y >= top && d.y <= top && lidClosed(level, time)) {
      const t = (top - y) / dy
      const at = rel + mx * t
      if (at > LID_FRONT && at < LID_BACK) add({ t, nx: 0, ny: 1, type: 'lid', shut: true })
    }
    if (dy < 0 && y >= h && d.y <= h) {
      const t = (h - y) / dy
      if (Math.abs(rel + mx * t) < dims.drain) add({ t, nx: 0, ny: 1, type: 'water' })
      // Inside a life-size bowl but outside the drain area that counts: it runs off the porcelain.
      else if (level.reality && Math.abs(rel + mx * t) < HALF * kx) add({ t, nx: 0, ny: 1, type: 'rim' })
    }
    // The porcelain profile is authored for the arcade bowl; a life-size one is the same shape
    // shrunk by (kx, ky), so test it in the arcade bowl's own coordinates.
    if (Math.min(d.y, y) <= h + profile.maxAboveRim * ky)
      contact(rel / kx, (y - (level.lift || 0)) / ky, mx / kx, dy / ky, (scale * kx) / ky, add, profile)
    if (level.lift) add(box(rel, y, mx, dy, -0.73, 1.05, level.lift, 'base'))
  }
  if (player && x < ORIGIN.x + 0.5 && y < 2.3 + standY(level) && x > 0.1) add(player(x, y, dx, dy))
  if (d.y <= 0) add({ t: -y / dy, nx: 0, ny: 1, type: 'floor' })
  if (impact) {
    if (impact.type === 'bumper' && impact.bounce > 0 && (d.bounces || 0) < 4) {
      // Bounce in the obstacle's frame, so a swinging or spinning part kicks the stream.
      const vsx = impact.vsx || 0,
        vsy = impact.vsy || 0
      const rx = d.vx - vsx,
        ry = d.vy - vsy
      const vn = rx * impact.nx + ry * impact.ny
      d.vx = vsx + (rx - vn * impact.nx) * 0.96 - vn * impact.nx * impact.bounce
      d.vy = vsy + (ry - vn * impact.ny) * 0.96 - vn * impact.ny * impact.bounce
      d.x = x + dx * impact.t + impact.nx * 0.01
      d.y = y + dy * impact.t + impact.ny * 0.01
      // A moving part keeps moving for the rest of this step; carry the drop along with it.
      if (impact.moving) {
        d.x += d.vx * (1 - impact.t) * STEP
        d.y += d.vy * (1 - impact.t) * STEP
      }
      d.bounces = (d.bounces || 0) + 1
      return { ...impact, bounced: true }
    }
    d.x = x + dx * impact.t
    d.y = y + dy * impact.t
    return impact
  }
  if (d.x < -0.2 || d.x > WIDTH + 0.2 || d.age > (level.float ? level.float.life : 4.5)) return { type: 'out' }
}

export function predict(
  level,
  time,
  angle,
  power,
  stamina,
  player,
  swayScale = 1,
  speedScaleBonus = 1,
  windScale = 1,
) {
  const d = launch(angle, power, stamina, 0, level, time, swayScale, speedScaleBonus)
  const path = [{ x: d.x, y: d.y }]
  // Accumulate the clock exactly like the live game does (time += STEP) so that moving
  // obstacles are sampled at bit-identical instants, and cached positions are reused.
  let t = time
  for (let i = 0; i < (level.float ? 1200 : 540); i++, t += STEP) {
    const hit = fly(d, level, t, player, windScale)
    if (hit?.bounced) {
      path.push({ x: d.x, y: d.y, bounced: true })
      continue
    }
    if (i % 3 === 2 || hit) path.push({ x: d.x, y: d.y })
    if (hit) {
      const result = { path, type: hit.type, age: d.age, bounces: d.bounces || 0 }
      // On a fixture: what it struck, for working out how much of the stream stays in.
      if (hit.fix) result.hit = { ...hit, vx: d.vx, vy: d.vy }
      if (hit.bowl) result.bowl = hit.bowl
      if (hit.device !== undefined) result.device = hit.device
      return result
    }
  }
  return { path, type: 'out', age: d.age, bounces: d.bounces || 0 }
}

// What one parcel does where it lands on a fixture: the drops that fly off, ready to be flown, and
// the volumes that soak in and stay on the wall. They add up to the parcel's own volume.
export function fixtureSplash(level, d, hit, rand, max = 4) {
  const mat = hit.fix === 'pool' ? MATERIALS.water : MATERIALS[levelFixture(level).material]
  const vol = d.vol ?? 1
  // A splashed drop coming down again is too slow to splash a second time.
  const out = d.sec
    ? { absorbed: 0, film: 1, drops: [], theta: 0 }
    : impact(d.vx, d.vy, hit.nx, hit.ny, mat, rand, mat.film, max)
  return {
    mat,
    theta: out.theta,
    absorbed: vol * out.absorbed,
    film: vol * out.film,
    drops: out.drops.map((s, i) => ({
      x: d.x + hit.nx * 0.012,
      y: d.y + hit.ny * 0.012,
      vx: s.vx,
      vy: s.vy,
      age: 0,
      sec: true,
      vol: vol * s.share,
      id: (d.id || 0) * 4 + i,
      bounces: d.bounces || 0,
      launchAngle: d.launchAngle,
    })),
  }
}

// The share of one parcel, fired from a standstill, that a fixture would keep: the parcel is flown to
// its landing and the drops it throws are flown after it.
export function catchShare(level, time, angle, power, stamina, rand, player, swayScale = 1, speed = 1) {
  const d = launch(angle, power, stamina, 0, level, time, swayScale, speed)
  const flight = (drop, t) => {
    for (let i = 0; i < 540; i++, t += STEP) {
      const hit = fly(drop, level, t, player)
      if (hit && !hit.bounced) return [hit, t + STEP]
    }
    return [null, t]
  }
  const [hit, landed] = flight(d, time)
  if (!hit?.fix) return { share: 0, theta: 0, type: hit?.type || 'out' }
  const out = fixtureSplash(level, d, hit, rand)
  let share = out.absorbed + out.film
  for (const drop of out.drops) {
    const [next] = flight(drop, landed)
    if (next?.fix) share += drop.vol
  }
  return { share, theta: out.theta, type: 'water' }
}

// The drop the read-out follows: one drop from launch until it leaves game.drops, then the newest
// one, so the numbers keep sweeping launch -> apex -> impact. (The oldest airborne drop of a steady
// stream is always about to land, so reading that one would sit at the impact speed.)
export function followedDrop(game) {
  if (!game.drops.length) game.followed = null
  else if (!game.drops.includes(game.followed))
    game.followed = game.followed ? game.drops.at(-1) : game.drops[0]
  return game.followed
}

export function telemetry(game) {
  const followed = followedDrop(game)
  const live = !!followed
  const buffActive = game.time < (game.buffUntil || 0)
  const swayScale = (game.evolution?.swayScale ?? 1) * (buffActive ? game.swayBuff || 1 : 1) * (game.confident ? CONFIDENT_SWAY : 1)
  const speedScaleBonus = buffActive ? game.speedBuff || 1 : 1
  const windScale = (buffActive ? game.windShield || 1 : 1) * (game.confident ? CONFIDENT_WIND : 1)
  const d = live
    ? followed
    : launch(
        game.angle,
        game.power,
        game.stamina,
        0,
        game.level,
        game.time,
        swayScale,
        speedScaleBonus,
      )
  const { ax, ay } = acceleration(d, game.level, game.time, undefined, windScale)
  return {
    live,
    vx: d.vx,
    vy: d.vy,
    v: Math.hypot(d.vx, d.vy),
    ax,
    ay,
    a: Math.hypot(ax, ay),
    wind: windAt(game.level, game.time, windScale),
  }
}
