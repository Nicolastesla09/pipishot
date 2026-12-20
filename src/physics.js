// World coordinates in metres, with positive Y pointing up from the floor.
export const STEP = 1 / 120
export const G = 9.81
export const TANK = 200
export const ORIGIN = { x: 2.56, y: 0.78 }
export const WIDTH = 12
export const RIM = 0.81
export const HALF = 0.43
export const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi))
// Horizontal distances are compressed in portrait. Keep the wider projected
// ceramic, its support and its collision geometry on a single scale.
export function bowlScale(aspect) {
  return clamp(0.68 * aspect + 0.32, 1, 1.58)
}
export function targetX(level, time) {
  return (
    level.x +
    (level.xShift || 0) +
    (level.move || 0) * Math.sin(time * (level.rate || 0) + (level.phase || 0))
  )
}
export function stars(hits, goals) {
  return goals.filter((percent) => hits * 100 >= percent * TANK).length
}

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
}

export function weatherOf(level) {
  return WEATHER[level?.weather || 'calm'] || WEATHER.calm
}

export function windAt(level, time = 0, windScale = 1) {
  const base =
    (level?.wind || 0) +
    (level?.windShift || 0) +
    (level?.gust || 0) * Math.sin(time * (level?.gustRate || 1.7) + (level?.phase || 0))
  return base * windScale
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
  const effAngle = angle + sway + spread * 0.53
  const speed =
    (3.34 + power * 0.079) *
    (0.61 + 0.0039 * stamina + 0.006 * spread) *
    w.speedScale *
    speedScaleBonus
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
  return {
    ...ORIGIN,
    vx: Math.cos(a) * speed,
    vy: Math.sin(a) * speed,
    age: 0,
    bounces: 0,
    ax: 0,
    ay: -G,
  }
}

export function acceleration(d, windOrLevel, time = 0, dragOverride, windScale = 1) {
  let wind, drag, thermal
  if (typeof windOrLevel === 'number') {
    wind = windOrLevel * windScale
    drag = dragOverride ?? 0.115
    thermal = 0
  } else {
    const w = weatherOf(windOrLevel)
    wind = windAt(windOrLevel, time, windScale)
    drag = dragOverride ?? w.drag
    thermal = w.thermal
  }
  return {
    ax: (wind - d.vx) * drag,
    ay: -G + thermal - d.vy * drag,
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

// Outer porcelain in metres relative to the water centre. The sides slope
// inward below the rim, leaving free space under the front of the bowl.
const ceramic = [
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
function contact(x, y, dx, dy, scale, add) {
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
    add({ t, nx: sy / length, ny: (-sx * scale) / length, type: i >= 16 ? 'lid' : 'rim' })
  }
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
      const sx = bm.x2 - bm.x1,
        sy = bm.y2 - bm.y1
      const cross = dx * sy - dy * sx
      if (Math.abs(cross) < 1e-10) continue
      const t = ((bm.x1 - x) * sy - (bm.y1 - y) * sx) / cross
      const u = ((bm.x1 - x) * dy - (bm.y1 - y) * dx) / cross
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
        bounce: bm.bounce ?? 0.84,
        bumperIndex: i,
      })
    }
  }
  if (level.wall) {
    const [mid, height] = level.wall
    add(box(x, y, dx, dy, mid - 0.24, mid + 0.24, height, 'wall'))
  }
  const tx = targetX(level, time)
  const scale = level.scale || 1
  const rel = (x - tx) / scale
  const mx = (dx - (targetX(level, time + STEP) - tx)) / scale
  const h = RIM + (level.lift || 0)
  if (rel > -0.95 && rel < 1.3) {
    if (dy < 0 && y >= h && d.y <= h) {
      const t = (h - y) / dy
      if (Math.abs(rel + mx * t) < HALF) add({ t, nx: 0, ny: 1, type: 'water' })
    }
    if (Math.min(d.y, y) <= h + 1.01) contact(rel, y - (level.lift || 0), mx, dy, scale, add)
    if (level.lift) add(box(rel, y, mx, dy, -0.73, 1.05, level.lift, 'base'))
  }
  if (player && x < ORIGIN.x + 0.42 && y < 2.3 && x > 0.1) add(player(x, y, dx, dy))
  if (d.y <= 0) add({ t: -y / dy, nx: 0, ny: 1, type: 'floor' })
  if (impact) {
    if (impact.type === 'bumper' && impact.bounce > 0 && (d.bounces || 0) < 4) {
      const vn = d.vx * impact.nx + d.vy * impact.ny
      d.vx = (d.vx - vn * impact.nx) * 0.96 - vn * impact.nx * impact.bounce
      d.vy = (d.vy - vn * impact.ny) * 0.96 - vn * impact.ny * impact.bounce
      d.x = x + dx * impact.t + impact.nx * 0.01
      d.y = y + dy * impact.t + impact.ny * 0.01
      d.bounces = (d.bounces || 0) + 1
      return { ...impact, bounced: true }
    }
    d.x = x + dx * impact.t
    d.y = y + dy * impact.t
    return impact
  }
  if (d.x < -0.2 || d.x > WIDTH + 0.2 || d.age > 4.5) return { type: 'out' }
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
  const path = [{ ...ORIGIN }]
  for (let i = 0; i < 540; i++) {
    const hit = fly(d, level, time + STEP * i, player, windScale)
    if (hit?.bounced) {
      path.push({ x: d.x, y: d.y, bounced: true })
      continue
    }
    if (i % 3 === 2 || hit) path.push({ x: d.x, y: d.y })
    if (hit) return { path, type: hit.type, age: d.age, bounces: d.bounces || 0 }
  }
  return { path, type: 'out', age: d.age, bounces: d.bounces || 0 }
}

export function telemetry(game) {
  const live = game.drops.length > 0
  const buffActive = game.time < (game.buffUntil || 0)
  const swayScale = (game.evolution?.swayScale ?? 1) * (buffActive ? game.swayBuff || 1 : 1)
  const speedScaleBonus = buffActive ? game.speedBuff || 1 : 1
  const windScale = buffActive ? game.windShield || 1 : 1
  const d = live
    ? game.drops[0]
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
