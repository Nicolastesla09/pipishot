import { STEP, G, RIM, acceleration, targetX, clamp, weatherOf, dimsOf } from './physics.js'
import { impact, toiletSurface } from './fixtures.js'
import { tintOf } from './bar.js'

// Looks only, from the game's own source for decoration, so a replay shows the same puddles.
const decor = (g) => (g.decor || Math.random)()

// Secondary water has its own life cycle. It can transfer volume into a
// puddle but can never be counted a second time by the scoring system.
function pool(g, d) {
  let x = d.x,
    volume = d.volume
  for (let i = g.wetSpots.length - 1; i >= 0; i--) {
    const f = g.wetSpots[i]
    if (Math.abs(x - f.x) > 0.064 + f.radius * 0.84) continue
    volume += f.volume
    x += ((f.x - x) * f.volume) / volume
    g.wetSpots.splice(i, 1)
  }
  const tint = g.level.brew && tintOf(g.level, g.time)?.[1]
  g.wetSpots.push({ x, volume, last: g.time, radius: puddleRadius(volume), ...(tint && { tint }) })
}
export const puddleRadius = (volume) => Math.min(0.6, 0.075 + 0.046 * Math.sqrt(volume))

// Where the floor ends up once everything still rolling or dripping has come to rest.
export function settledPuddles(g) {
  const rest = { level: g.level, time: g.time, beads: g.beads.map((d) => ({ ...d, trace: [] })),
    wetSpots: g.wetSpots.map((f) => ({ ...f })) }
  for (let i = 0; i < 2000 && rest.beads.length; i++) {
    stepLiquid(rest)
    rest.time += STEP
  }
  return rest.wetSpots.map(({ x, volume }) => ({ x: +x.toFixed(3), volume: +volume.toFixed(2) }))
}

// Puddles from a save: ignore anything malformed, size each by its real volume.
export const readPuddles = (list) => (Array.isArray(list) ? list : [])
  .filter((f) => Number.isFinite(f?.x) && f.volume > 0)
  .map(({ x, volume }) => ({ x, volume, radius: puddleRadius(volume) }))

function bounce(d) {
  if (d.runoff) d.runoff = 2 // it has reached the floor
  d.y = 0.012
  d.vy = Math.abs(d.vy) * (0.12 + d.seed * 0.16)
  d.vx *= 0.18 + d.seed * 0.26
  if (d.vy < 0.39) {
    d.vy = 0
    d.state = 'roll'
  }
}

export function spill(g, d, hit, mat = null) {
  const seed = 0.5 + Math.sin(34.52 * d.id + 0.8) * 0.5
  // A splashed drop carries only its own share.
  const bead = { x: d.x, y: d.y, vx: d.vx, vy: d.vy, seed, volume: d.sec ? d.vol : 1, age: 0, state: 'air', trace: [] }
  // Off a switch, a bell or the nozzle it drops straight to the floor.
  if (hit.device !== undefined || hit.nozzle) {
    if (g.beads.length >= 180) return
    Object.assign(bead, { x: d.x + hit.nx * 0.025, vx: hit.nx * 0.2, vy: -0.05 })
  } else
  // A fixture: off its outside it just drips down.
  if (g.level.fixture && hit.type === 'rim') {
    if (g.beads.length >= 180) return
    Object.assign(bead, { x: d.x + hit.nx * 0.025, vx: d.vx * 0.05 + hit.nx * 0.12, vy: -0.05 })
  } else
  // A urinal: what lands inside the basin drains away; off its outside or the wall it drips down.
  if (g.level.urinal && (hit.type === 'rim' || hit.type === 'wall')) {
    if (hit.type === 'rim' && d.y >= dimsOf(g.level).floor && d.x > targetX(g.level, g.time) + dimsOf(g.level).front) return
    Object.assign(bead, { x: d.x + hit.nx * 0.025, vx: d.vx * 0.05 + hit.nx * 0.12, vy: -0.05 })
    Object.assign(bead, { runoff: 1, from: [bead.x, bead.y] })
  } else if (hit.type === 'floor') bounce(bead)
  else if (hit.type === 'self') {
    bead.vx = 0.08 * d.vx + hit.nx * 0.27
    bead.vy = -0.12 + hit.ny * 0.28
  } else {
    const fixed = hit.type === 'wall'
    const speed = Math.hypot(d.vx, d.vy)
    const rest = mat?.restitution ?? 0.58
    const scatter = mat?.scatter ?? 0.45
    const absorb = mat?.absorb ?? 0.12
    const bounceCount = mat?.bounceCount ?? 2
    // Material-dependent random deflection beads for rim/lid/base impacts.
    if (!fixed && speed > 1.2 && rest > 0.2 && g.beads.length < 180) {
      const nx = hit.nx || 0
      const ny = hit.ny || 1
      const dot = d.vx * nx + d.vy * ny
      const rx = d.vx - 2 * dot * nx
      const ry = d.vy - 2 * dot * ny
      const baseAngle = Math.atan2(ry, rx)
      const count = Math.max(1, Math.min(bounceCount, Math.round((speed / 3.4) * (1 - absorb) * bounceCount)))
      // The way they leave follows the same impact as on the fixtures (looks only).
      const flung = impact(d.vx, d.vy, nx, ny, toiletSurface(g.level.toilet), () => decor(g)).drops
      for (let i = 0; i < count; i++) {
        const randA = (decor(g) - 0.5) * Math.PI * 0.78 * scatter
        const randS = 0.35 + decor(g) * 0.5
        const mag = Math.min(4.6, speed * rest * (0.22 + 0.26 * randS))
        const out = flung.length ? flung[i % flung.length] : null
        const ang = out ? Math.atan2(out.vy, out.vx) + randA * 0.5 : baseAngle + randA
        g.beads.push({
          x: d.x + nx * 0.025,
          y: Math.max(0.03, d.y + ny * 0.025),
          vx: Math.cos(ang) * mag,
          vy: Math.abs(Math.sin(ang) * mag) * 0.42 + (0.22 + decor(g) * 0.55) * rest,
          seed: decor(g),
          volume: 0.55 + decor(g) * 0.5,
          age: 0,
          state: 'air',
          trace: [],
        })
      }
      // The glaze slide below is shaped for the arcade bowl; a life-size one just scatters.
      if (g.level.reality) return
      // Highly hydrophobic or portal surfaces scatter without leaving a slow glaze bead.
      if (decor(g) > absorb + 0.55 && speed * rest > 3.6) return
    }

    const dx =
      (d.x - (fixed ? g.level.wall[0] : targetX(g.level, g.time + STEP * hit.t))) /
      (fixed ? 1 : g.level.scale || 1)
    const height = fixed ? g.level.wall[1] : g.level.lift || 0
    const side = hit.nx < -0.05 || (hit.ny > 0.9 && dx < 0) ? -1 : 1
    Object.assign(bead, {
      state: 'slide',
      dx,
      fixed,
      side,
      height,
      surface: hit.type,
      vx: d.vx * 0.035,
      vy: -0.04,
      stop: fixed || hit.type === 'base' ? 0 : height + (dx < 0 ? 0.41 : 0.58),
    })
    // Coalescence also shortens the time it takes to overcome surface tension.
    const near = g.beads.find(
      (p) =>
        p.state === 'slide' &&
        p.surface === hit.type &&
        Math.abs(p.dx - dx) < 0.035 &&
        Math.abs(p.y - d.y) < 0.042 &&
        p.volume < 4,
    )
    if (near) {
      near.volume++
      return
    }
  }
  g.beads.push(bead)
}

function runOff(g, d) {
  const tx = d.fixed ? g.level.wall[0] : targetX(g.level, g.time + STEP)
  const v = d.fixed ? 0 : (tx - targetX(g.level, g.time)) / STEP
  if (d.age > (0.045 + d.seed * 0.15) / d.volume) {
    const depth = d.height + RIM - d.y
    // Effective downhill force on a wet glaze, slowed by viscosity.
    const accel = G * (0.28 + 0.05 * d.volume)
    d.vy -= STEP * (accel + d.vy * (2.8 + 2 * d.seed))
    d.y += d.vy * STEP
    d.vx *= Math.exp(-STEP * 4.3)
    d.dx += d.vx * STEP
    if (d.surface === 'rim' && d.dx < 0) {
      d.dx -= 0.23 * STEP
      d.dx = Math.max(d.dx, -0.565 + 1.42 * Math.max(0, depth - 0.11) ** 1.5)
    } else if (d.surface === 'lid') {
      d.dx = clamp(d.dx, 0.38 + Math.max(0.0, depth + 0.4) * 0.17, 1.055)
    } else if (d.fixed || d.surface === 'base') {
      const limit = d.fixed ? 0.234 : 0.88
      d.dx = clamp(d.dx, d.fixed ? -limit : -0.725, d.fixed ? limit : 1.045)
    }
  }
  d.x = tx + d.dx * (d.fixed ? 1 : g.level.scale || 1)
  if (d.y <= d.stop || d.age > 2.85) {
    d.state = 'air'
    d.vx += v + d.side * (0.09 + 0.32 * d.seed)
  }
}
export function stepLiquid(g) {
  if (!g.beads.length) return
  let keep = 0
  for (const d of g.beads) {
    d.age += STEP
    if (d.state === 'slide') runOff(g, d)
    if (d.state === 'air') {
      if (g.level.inertia) {
        const { ax, ay } = acceleration(d, g.level, g.time)
        d.vx += ax * STEP
        d.vy += ay * STEP
      } else d.vy -= G * (weatherOf(g.level).gravity || 1) * STEP
      d.x += d.vx * STEP
      d.y += d.vy * STEP
      if (d.y <= 0.012) bounce(d)
    } else if (d.state === 'roll') {
      d.vx *= Math.exp(-STEP * 7)
      d.x += d.vx * STEP
      if (Math.abs(d.vx) < 0.065 || d.age > 4) {
        pool(g, d)
        continue
      }
    }
    if (Math.floor(d.age / STEP) % 3 === 0) {
      // Reuse the oldest point once the five-sample trail is full.
      const point = d.trace.length === 5 ? d.trace.shift() : [0, 0]
      point[0] = d.x
      point[1] = d.y
      d.trace.push(point)
    }
    g.beads[keep++] = d
  }
  g.beads.length = keep
}

// Both renderers preserve the drawing order of surviving splash particles.
export function stepParticles(fx, dt, gravity, level, time) {
  let keep = 0
  for (const d of fx) {
    d.x += d.vx * dt
    d.y += d.vy * dt
    if (level?.inertia) {
      const { ax, ay } = acceleration(d, level, time)
      d.vx += ax * dt
      d.vy += ay * dt
    } else d.vy -= gravity * dt
    d.life -= dt
    if (d.life > 0 && d.y > (d.surface || 0)) fx[keep++] = d
  }
  fx.length = keep
}
