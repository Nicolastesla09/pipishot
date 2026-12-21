// Timed pest-scare stages for enclosed WC rooms: flying cockroaches, a dangling spider, and
// drain flies swoop in and out on a deterministic schedule. Whenever bugs enter the room the
// stickman panics and refuses to pee (cutting any active stream); when they vanish the player
// can shoot again — all under a 15-second countdown timer.
import { prng } from './paint.js'
import { windAt } from './physics.js'

export const PEST_ROOMS = {
  9: 'cellar',
  12: 'subway',
  18: 'factory',
  23: 'bath',
  29: 'damp',
  35: 'storage',
  38: 'industrial',
}

export const PEST_TIME_LIMIT = 15
const RAMP = 0.3 // seconds for bugs to swoop in or flee off-screen
const WARN = 0.45 // seconds a roach peeks out before swarming in
const MAX_SCARE_SHARE = 0.34
const MAX_BLOCKED = PEST_TIME_LIMIT * MAX_SCARE_SHARE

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
  const first = 1.8 + rand() * 0.8
  list.push({ start: 0, end: first, active: false })
  t = first
  while (t < 90) {
    active = !active
    let len = active ? 1.2 + rand() * 0.5 : 2.1 + rand() * 0.8
    if (
      active &&
      ((blockedTotal + len + RAMP) / (t + len) > MAX_SCARE_SHARE ||
        (t < PEST_TIME_LIMIT && blockedTotal + len + RAMP > MAX_BLOCKED))
    ) {
      active = false
      len = 2.0 + rand() * 0.9
    }
    if (active) blockedTotal += len + RAMP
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
  const warning = !s.active && !!next?.active && next.start - t <= WARN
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

function drawRoach(c, x, y, angle, scale, t, flying, seed) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(scale, scale)

  // Six animated legs
  c.strokeStyle = '#241208'
  c.lineWidth = 1.4
  const gait = Math.sin(t * (flying ? 26 : 38) + seed * 9)
  for (const side of [-1, 1]) {
    for (let i = -1; i <= 1; i++) {
      const swing = gait * (i % 2 ? 1 : -1) * side * 2.8
      const bx = i * 4.5
      c.beginPath()
      c.moveTo(bx, side * 3.5)
      c.lineTo(bx + swing * 0.5, side * 8.5)
      c.lineTo(bx + i * 2 + swing, side * 12)
      c.stroke()
    }
  }

  // Fluttering translucent wings while airborne
  if (flying) {
    const flap = Math.sin(t * 62 + seed * 17)
    for (const side of [-1, 1]) {
      c.save()
      c.translate(2, side * 1.5)
      c.rotate(side * (0.45 + flap * 0.42))
      c.fillStyle = 'rgba(220, 195, 160, 0.48)'
      c.strokeStyle = 'rgba(90, 52, 24, 0.58)'
      c.lineWidth = 0.8
      c.beginPath()
      c.ellipse(-6, side * 3.2, 10.5, 4, side * -0.18, 0, Math.PI * 2)
      c.fill()
      c.stroke()
      c.restore()
    }
  }

  // Glossy dark-chestnut abdomen & segmented thorax
  c.fillStyle = '#3d1c0c'
  c.strokeStyle = '#140803'
  c.lineWidth = 1.1
  c.beginPath()
  c.ellipse(-2.5, 0, 9.5, 4.6, 0, 0, Math.PI * 2)
  c.fill()
  c.stroke()
  // Gloss highlight along carapace
  c.fillStyle = 'rgba(255, 200, 145, 0.34)'
  c.beginPath()
  c.ellipse(-1.5, -1.6, 6.2, 1.5, -0.05, 0, Math.PI * 2)
  c.fill()
  // Thorax shield & head
  c.fillStyle = '#522610'
  c.beginPath()
  c.ellipse(5.5, 0, 4.1, 3.6, 0, 0, Math.PI * 2)
  c.fill()
  c.stroke()
  c.fillStyle = '#241006'
  c.beginPath()
  c.arc(9, 0, 2.2, 0, Math.PI * 2)
  c.fill()

  // Long curved antennae twitching
  const twitch = Math.sin(t * 14 + seed * 5) * 1.8
  c.strokeStyle = '#2b1409'
  c.lineWidth = 0.9
  for (const side of [-1, 1]) {
    c.beginPath()
    c.moveTo(10, side * 1)
    c.quadraticCurveTo(16, side * (4 + twitch * 0.6), 21, side * (8 + twitch))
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
    const x = cx + windShift + Math.sin(t * (2.6 + (i % 3) * 0.6) + ph) * (24 + (i % 3) * 14)
    const y = cy + Math.sin(t * (5.2 + (i % 2) * 1.1) + ph * 1.7) * (12 + (i % 2) * 9)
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

export function drawPests(b, m, g, t) {
  // Never draw blocking bugs on guard-dog rooms or while mopping.
  if (g.mop || !g.level.pest) return
  const { c } = b
  const { w, ground, u } = m
  const rnd = prng((g.level.room + 1) * 7919 + (g.seed || 1))
  const scale = Math.max(0.75, Math.min(1.25, u / 115))
  const st = pestState(g.level.pest, t)
  const spSeed = rnd() * 10
  const leftCorner = (g.level.room + (g.seed || 0)) % 2 === 0
  const spX = leftCorner ? w * 0.16 : w * 0.84
  const wind = windAt(g.level, t)

  // Always keep the creepy empty cobweb in the corner.
  drawCobweb(c, spX, 0, scale * 1.05)

  // Telegraph: peek a twitching cockroach at the side wall/edge before the swarm flies in.
  if (st.warning && !st.active) {
    const peek = Math.sin(t * 28) * 3
    const px = leftCorner ? 8 + peek : w - 8 - peek
    const py = ground * 0.34
    const ang = leftCorner ? 0.15 : Math.PI - 0.15
    drawRoach(c, px, py, ang, scale * 1.05, t, false, spSeed)
    // Subtle ink alert twitch marks next to the peeking roach
    c.save()
    c.strokeStyle = 'rgba(235, 210, 140, 0.72)'
    c.lineWidth = 1.6
    const ax = leftCorner ? px + 20 : px - 20
    c.beginPath()
    c.moveTo(ax, py - 10)
    c.lineTo(ax + (leftCorner ? 7 : -7), py - 15)
    c.moveTo(ax + (leftCorner ? 2 : -2), py)
    c.lineTo(ax + (leftCorner ? 9 : -9), py)
    c.stroke()
    c.restore()
  }

  if (st.level <= 0.01) return

  // 2-3 flying cockroaches swooping in from the sides and looping around the room.
  const roachCount = g.level.room === 12 || g.level.room === 29 || g.level.room === 38 ? 3 : 2
  for (let i = 0; i < roachCount; i++) {
    const seed = rnd() * 10 + i * 3.7
    const fromLeft = (i + g.level.room) % 2 === 0
    const startX = fromLeft ? -36 : w + 36
    const startY = ground * (0.2 + i * 0.14)
    const targetX = w * (0.2 + 0.56 * (0.5 + 0.5 * Math.sin(t * (2.1 + i * 0.45) + seed)))
    const targetY = ground * (0.2 + 0.4 * (0.5 + 0.5 * Math.cos(t * (2.7 + i * 0.38) + seed * 1.3)))
    const rx = startX + (targetX - startX) * st.level
    const ry = startY + (targetY - startY) * st.level
    const vx = Math.cos(t * (2.1 + i * 0.45) + seed) * (2.1 + i * 0.45) * 40
    const vy = -Math.sin(t * (2.7 + i * 0.38) + seed * 1.3) * (2.7 + i * 0.38) * 30
    const enterVx = (targetX - startX) * (st.phase === 'exiting' ? -1 : 1)
    const ang = st.phase === 'swarm' ? Math.atan2(vy, vx) : Math.atan2(targetY - startY, enterVx)
    drawRoach(c, rx, ry, ang, scale * 1.02, t, true, seed)
    // Crisp minimalist buzz motion arcs around each flying roach
    if (st.level > 0.45) {
      c.save()
      c.strokeStyle = 'rgba(240, 244, 248, 0.35)'
      c.lineWidth = 1.2
      const br = 18 * scale
      const wob = Math.sin(t * 24 + seed) * 0.25
      c.beginPath()
      c.arc(rx, ry, br, ang + Math.PI - 0.65 + wob, ang + Math.PI + 0.65 + wob)
      c.stroke()
      c.restore()
    }
  }

  // Spider drops down swiftly on its wind-curved silk thread during the invasion, then retracts.
  const maxDrop = Math.min(ground * 0.36, 165)
  drawSpider(c, spX, 0, maxDrop * st.level, scale * 1.05, t, spSeed, wind)

  // Buzzing drain flies appear with the swarm and disappear when the room is clear.
  drawFlies(c, w, ground, t, rnd(), 4, wind, st.level)
}
