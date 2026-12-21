// Atmospheric indoor pests for enclosed WC rooms: flying cockroaches (that dart away from the
// active stream), dangling spiders on cobweb silk threads, and buzzing drain flies.
// Pure procedural canvas drawing — zero gameplay/physics side effects.
import { prng } from './paint.js'
import { windAt } from './physics.js'

export const PEST_ROOMS = {
  9: 'cellar',
  12: 'subway',
  18: 'factory',
  23: 'bath',
  26: 'night',
  29: 'damp',
  35: 'storage',
  38: 'industrial',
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
      c.fillStyle = 'rgba(220, 195, 160, 0.42)'
      c.strokeStyle = 'rgba(90, 52, 24, 0.55)'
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

function drawSpider(c, anchorX, topY, drop, scale, t, seed, wind = 0) {
  const windPush = Math.max(-42, Math.min(42, wind * 7.5))
  const flutter = Math.sin(t * (2.2 + Math.abs(wind) * 0.6) + seed * 4) * (3.5 + Math.abs(wind) * 1.1)
  const drift = (windPush + flutter) * Math.min(1, drop / 100)
  const sy = topY + drop - Math.abs(drift) * 0.08
  const sx = anchorX + drift
  const tilt = Math.max(-0.38, Math.min(0.38, -drift / Math.max(85, drop)))

  // Delicate upper corner radial cobweb
  c.save()
  c.strokeStyle = 'rgba(235, 245, 248, 0.2)'
  c.lineWidth = 0.9
  const webR = 44 * scale
  for (let i = 0; i <= 5; i++) {
    const a = (i / 5) * (Math.PI * 0.5)
    const dir = anchorX < 250 ? 1 : -1
    c.beginPath()
    c.moveTo(anchorX, topY)
    c.lineTo(anchorX + dir * Math.cos(a) * webR, topY + Math.sin(a) * webR)
    c.stroke()
  }
  for (let r = 14; r <= 40; r += 12) {
    const rr = r * scale
    const dir = anchorX < 250 ? 1 : -1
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
  // Abdomen (glossy dark plum-black) + cephalothorax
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
  // Tiny glinting eyes
  c.fillStyle = '#e8e8f0'
  c.beginPath()
  c.arc(-1.2, 5.2, 0.8, 0, Math.PI * 2)
  c.arc(1.2, 5.2, 0.8, 0, Math.PI * 2)
  c.fill()
  c.restore()
}

function drawFlies(c, w, ground, t, seed, count, wind = 0) {
  c.save()
  const drift = Math.abs(wind) > 1.5 ? wind * 3.5 : 0
  for (let i = 0; i < count; i++) {
    const ph = seed * 13 + i * 2.17
    const cx = w * (0.28 + ((i * 0.23 + seed * 0.37) % 0.52))
    const cy = ground * (0.16 + ((i * 0.17 + seed * 0.29) % 0.38))
    const windShift = drift ? Math.sin(t * 0.9 + ph) * 8 + Math.max(-28, Math.min(28, drift)) : 0
    const x = cx + windShift + Math.sin(t * (2.6 + (i % 3) * 0.6) + ph) * (24 + (i % 3) * 14)
    const y = cy + Math.sin(t * (5.2 + (i % 2) * 1.1) + ph * 1.7) * (12 + (i % 2) * 9)
    const flap = Math.sin(t * 70 + i) > 0 ? 1 : 0.4
    // Wings
    c.fillStyle = 'rgba(230, 244, 255, 0.48)'
    c.beginPath()
    c.ellipse(x - 2.6, y - 2, 3.4, 1.5 * flap, -0.5, 0, Math.PI * 2)
    c.ellipse(x + 2.6, y - 2, 3.4, 1.5 * flap, 0.5, 0, Math.PI * 2)
    c.fill()
    // Body
    c.fillStyle = '#181418'
    c.beginPath()
    c.ellipse(x, y, 2.2, 1.5, 0, 0, Math.PI * 2)
    c.fill()
  }
  c.restore()
}

export function drawPests(b, m, g, t) {
  if (!t || !PEST_ROOMS[g.level.room]) return
  const { c } = b
  const { w, ground, u, X, Y } = m
  const rnd = prng((g.level.room + 1) * 7919 + (g.seed || 1))
  const scale = Math.max(0.75, Math.min(1.25, u / 115))

  // 1-2 Flying / skittering cockroaches
  const roachCount = g.level.room === 26 || g.level.room === 12 || g.level.room === 29 ? 2 : 1
  for (let i = 0; i < roachCount; i++) {
    const seed = rnd() * 10 + i * 3.7
    const cycle = (t * (0.22 + i * 0.06) + seed) % 1
    const flying = cycle > 0.34 && cycle < 0.86
    const p = flying ? (cycle - 0.34) / 0.52 : 0
    let rx, ry, ang
    if (flying) {
      rx = w * (0.22 + 0.62 * (0.5 + 0.5 * Math.sin(t * (1.25 + i * 0.35) + seed)))
      ry = ground * (0.22 + 0.42 * (0.5 + 0.5 * Math.cos(t * (1.85 + i * 0.4) + seed * 1.3)))
      const vx = Math.cos(t * (1.25 + i * 0.35) + seed) * (1.25 + i * 0.35)
      const vy = -Math.sin(t * (1.85 + i * 0.4) + seed * 1.3) * (1.85 + i * 0.4)
      ang = Math.atan2(vy, vx)
      // Slight dart away if player's stream passes close
      const near = g.drops?.some((d) => Math.hypot(X(d.x) - rx, Y(d.y) - ry) < 56)
      if (near) {
        ry = Math.max(46, ry - 26 * Math.sin(p * Math.PI))
        rx += 22 * Math.sign(vx || 1)
      }
    } else {
      const sp = cycle <= 0.34 ? cycle / 0.34 : (cycle - 0.86) / 0.14
      const dir = i % 2 ? -1 : 1
      rx = dir > 0 ? w * (0.18 + sp * 0.55) : w * (0.82 - sp * 0.55)
      ry = ground * (0.88 - (i % 2) * 0.06)
      ang = dir > 0 ? 0 : Math.PI
    }
    drawRoach(c, rx, ry, ang, scale * (flying ? 1.0 : 0.92), t, flying, seed)
  }

  const wind = windAt(g.level, t)
  // 1 Dangling spider from an upper corner
  const spSeed = rnd() * 10
  const leftCorner = (g.level.room + (g.seed || 0)) % 2 === 0
  const spX = leftCorner ? w * 0.16 : w * 0.84
  const maxDrop = Math.min(ground * 0.38, 175)
  const spCycle = 0.5 + 0.5 * Math.sin(t * 0.42 + spSeed)
  drawSpider(c, spX, 0, 26 + spCycle * maxDrop, scale * 1.05, t, spSeed, wind)

  // 3-5 buzzing drain flies hovering in damp corners / near lights
  drawFlies(c, w, ground, t, rnd(), 4, wind)
}
