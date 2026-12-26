// Tightrope stage (level.rope): two striped circus poles, a wooden start platform at the left
// pole and a steel wire that sags under the stickman's feet. The poles and the platform are
// painted once per scale into offscreen canvases (see stamp); only the wire is stroked live.
import { originOf, standY } from './physics.js'
import { contact, prng, stamp } from './paint.js'
import { isOldPlace } from './places.js'

export const POLE_L = 0.62
export const POLE_R = 11.72
const PLATFORM_END = 1.62
const POLE_ABOVE = 0.95

const owners = { left: {}, right: {}, deck: {} }

// `old`: an old place's post: rope for cable, stones for concrete and sandbags.
function poleArt(h, u, withGuy, guyDx, sx, wood = false, old = false) {
  const pw = Math.max(8, u * 0.155)
  const H = h * u
  const base = u * 0.1
  const guy = withGuy ? Math.abs(guyDx) * sx : 0
  return {
    x: -pw * 1.6 - guy,
    y: -H - pw * 2.4,
    w: pw * 3.2 + guy,
    h: H + pw * 2.4 + u * 0.06,
    draw(b) {
      const { c, linear, oval, box } = b
      const rnd = prng(Math.round(h * 100))
      contact(b, 0, u * 0.01, pw * 2.4, pw * 0.5, 0.55)
      if (withGuy) {
        // Steel stay cable from near the top to a ground stake.
        const topY = -H + u * 0.12
        c.strokeStyle = old ? '#3a2810' : '#1c2124'
        c.lineWidth = 2.4
        c.beginPath()
        c.moveTo(0, topY)
        c.lineTo(-guy, 0)
        c.stroke()
        c.strokeStyle = old ? '#c9a868' : '#b8c4c8'
        c.lineWidth = 1
        c.beginPath()
        c.moveTo(0, topY)
        c.lineTo(-guy, 0)
        c.stroke()
        oval(-guy, u * 0.01, pw * 0.55, pw * 0.2, '#2b2f31', 0, '#111', 1)
        box(-guy - pw * 0.15, -u * 0.07, pw * 0.3, u * 0.08, 1.5, linear(-guy - pw * 0.15, 0, -guy + pw * 0.15, 0, '#7a6a50', '#4d4130'), '#2a2216', 0.8)
      }
      // Concrete footing with a sandbag on each side.
      if (old) {
        for (const [dx, rx] of [[-1.1, 0.75], [1.1, 0.7], [0, 0.95]])
          oval(pw * dx, -base * 0.45, pw * rx, base * 0.55, linear(0, -base, 0, 0, '#a8a294', '#6c675c'), 0, '#2c2a25', 1)
      } else box(-pw * 1.25, -base, pw * 2.5, base, 3, linear(0, -base, 0, 0, '#b9b6ad', '#8d8a82', '#6c6a64'), '#3a3935', 1)
      for (const side of old ? [] : [-1, 1]) {
        const bx = side * pw * 1.25
        oval(bx, -base * 0.4, pw * 0.55, base * 0.42, linear(bx, -base * 0.8, bx, 0, '#d7c79b', '#a8966a', '#6e6040'), 0, '#3d3420', 1)
        c.strokeStyle = 'rgba(70,56,28,0.5)'
        c.lineWidth = 1
        c.beginPath()
        c.moveTo(bx - pw * 0.3, -base * 0.42)
        c.lineTo(bx + pw * 0.3, -base * 0.42)
        c.stroke()
      }
      // Striped pole: diagonal red / cream barber bands clipped to the cylinder.
      c.save()
      c.beginPath()
      c.rect(-pw / 2, -H, pw, H - base)
      c.clip()
      c.fillStyle = wood ? linear(-pw / 2, 0, pw / 2, 0, '#c8935a', '#9a6a3a', '#7a4f28') : '#f2ece0'
      c.fillRect(-pw / 2, -H, pw, H)
      const period = u * 0.3
      if (wood) {
        // Timber post: vertical grain and dark iron bands instead of circus stripes.
        c.fillStyle = 'rgba(50,26,8,0.28)'
        for (let i = 0; i < 9; i++) c.fillRect(-pw / 2 + rnd() * pw, -H, 1, H)
        c.fillStyle = old ? '#4a3418' : '#2d2f33'
        for (let y = -H + period * 0.6; y < -base; y += period * 1.5) c.fillRect(-pw / 2, y, pw, Math.max(2, u * 0.025))
      }
      c.fillStyle = '#d02a2e'
      for (let y = wood ? 0 : -H - period; y < 0; y += period) {
        c.beginPath()
        c.moveTo(-pw / 2, y)
        c.lineTo(pw / 2, y - pw * 0.55)
        c.lineTo(pw / 2, y - pw * 0.55 + period * 0.5)
        c.lineTo(-pw / 2, y + period * 0.5)
        c.closePath()
        c.fill()
      }
      // Cylinder shading and a thin specular streak.
      c.fillStyle = linear(-pw / 2, 0, pw / 2, 0, [0, 'rgba(255,255,255,0.28)'], [0.22, 'rgba(255,255,255,0.1)'], [0.6, 'rgba(0,0,0,0.04)'], [1, 'rgba(0,0,0,0.5)'])
      c.fillRect(-pw / 2, -H, pw, H)
      c.fillStyle = 'rgba(255,255,255,0.55)'
      c.fillRect(-pw * 0.28, -H, Math.max(1.2, pw * 0.1), H)
      for (let i = 0; i < 40; i++) {
        c.fillStyle = 'rgba(80,50,30,0.1)'
        c.fillRect(-pw / 2 + rnd() * pw, -H + rnd() * H, 1, 1 + rnd() * 2)
      }
      c.restore()
      c.strokeStyle = '#3a1a14'
      c.lineWidth = 1
      c.strokeRect(-pw / 2 + 0.5, -H + 0.5, pw - 1, H - base - 1)
      // Brass collars at the bottom and under the cap.
      for (const y of [-base - u * 0.045, -H + u * 0.02]) {
        box(-pw * 0.62, y, pw * 1.24, u * 0.05, 2, linear(-pw * 0.62, 0, pw * 0.62, 0, '#7a5a16', '#f7dc7e', '#d6a82d', '#6b4c0e'), '#4a3308', 1)
      }
      // Golden ball finial.
      const R = pw * 0.62
      oval(0, -H - R * 0.45, R, R, b.radial(-R * 0.35, -H - R * 0.9, 0, 0, -H - R * 0.45, R * 1.1, '#fff6c4', '#e8b932', '#8a6210'), 0, '#4d3606', 1)
    },
  }
}

// Wooden launch platform beside the left pole, braced back to the pole with steel struts.
function deckArt(len, u, sx, old = false) {
  const T = u * 0.085
  const L = len * sx
  const brace = u * 0.5
  return {
    x: -u * 0.1,
    y: -u * 0.05,
    w: L + u * 0.2,
    h: T + brace + u * 0.1,
    draw(b) {
      const { c, linear, box } = b
      const rnd = prng(41)
      // Diagonal strut from the pole to the underside of the deck.
      c.strokeStyle = old ? '#3a2210' : '#2a2f33'
      c.lineWidth = Math.max(3, u * (old ? 0.05 : 0.03))
      c.beginPath()
      c.moveTo(0, T + brace)
      c.lineTo(Math.min(L * 0.7, brace * 1.2), T)
      c.stroke()
      c.strokeStyle = old ? '#a8733c' : '#99a5aa'
      c.lineWidth = Math.max(1.2, u * 0.012)
      c.beginPath()
      c.moveTo(0, T + brace - 1)
      c.lineTo(Math.min(L * 0.7, brace * 1.2), T - 0.5)
      c.stroke()
      box(0, 0, L, T, 2, linear(0, 0, 0, T, '#d9a869', '#b07c46', '#7b5230'), '#3d2812', 1)
      // Plank seams and grain.
      c.save()
      c.beginPath()
      c.rect(0, 0, L, T)
      c.clip()
      const plank = u * 0.2
      for (let x = plank; x < L; x += plank) {
        c.fillStyle = 'rgba(40,22,8,0.55)'
        c.fillRect(x, 0, 1.2, T)
      }
      for (let i = 0; i < 26; i++) {
        c.fillStyle = rnd() < 0.5 ? 'rgba(255,230,190,0.18)' : 'rgba(60,30,10,0.18)'
        c.fillRect(rnd() * L, rnd() * T, 4 + rnd() * 8, 1)
      }
      c.restore()
      c.fillStyle = 'rgba(255,240,205,0.55)'
      c.fillRect(0, 0, L, 1.6)
      c.fillStyle = 'rgba(0,0,0,0.3)'
      c.fillRect(0, T - 2, L, 2)
      // Bolt heads.
      for (const bx of [u * 0.08, L - u * 0.08]) {
        c.fillStyle = old ? '#3a2210' : '#c9d2d4'
        c.fillRect(bx, T * 0.4, 2.4, 2.4)
      }
    },
  }
}

export function drawRope(b, m, g, t, actorY = standY(g.level)) {
  const { c } = b
  const { X, Y, sx, sy } = m
  const level = g.level
  const rope = level.rope
  const dpr = c.getTransform().a
  const stand = standY(level)
  const top = stand + POLE_ABOVE
  const wood = level.room !== 10
  const old = isOldPlace(level.room)
  const key = `${stand.toFixed(2)}${old ? 'o' : wood ? 'w' : 'c'}`
  stamp(c, owners.left, key + 'L', 0, X(POLE_L), Y(0), dpr, sx, sy, (ssx, ssy) => poleArt(top, ssy, true, 1.15, ssx, wood, old))
  stamp(c, owners.right, key + 'R', 0, X(POLE_R), Y(0), dpr, sx, sy, (ssx, ssy) => poleArt(top, ssy, false, 0, ssx, wood, old))
  stamp(c, owners.deck, key + 'D', 0, X(POLE_L), Y(stand) - sy * 0.0, dpr, sx, sy, (ssx, ssy) => deckArt(PLATFORM_END - POLE_L, ssy, ssx, old))
  // Live wire. The wire is lowest exactly under the stickman and anchored a few cm higher on the poles.
  const o = originOf(level, g.time)
  const xf = X(o.x - 0.12)
  const yf = Y(stand) + (actorY >= stand - 0.05 ? 1.2 : -1.4)
  const xa = X(POLE_L + 0.06),
    ya = Y(stand) - sy * 0.035
  const xb = X(POLE_R - 0.06),
    yb = Y(stand) - sy * 0.07
  // Gentle live vibration so the wire reads as taut but alive.
  const sway = g.motion ? Math.sin(t * (rope.rate || 1) * 1.7) * 0.8 : 0
  const wire = new Path2D()
  wire.moveTo(xa, ya)
  wire.quadraticCurveTo(xa + (xf - xa) * 0.55, yf + sway, xf, yf + sway * 0.4)
  wire.quadraticCurveTo(xf + (xb - xf) * 0.45, yf + sway, xb, yb)
  c.save()
  c.lineCap = 'round'
  c.strokeStyle = 'rgba(8,10,12,0.9)'
  c.lineWidth = Math.max(3, sy * 0.034)
  c.stroke(wire)
  c.strokeStyle = old ? '#b8965a' : '#8e9a9e'
  c.lineWidth = Math.max(1.8, sy * 0.02)
  c.stroke(wire)
  c.strokeStyle = old ? 'rgba(255,232,180,0.5)' : 'rgba(255,255,255,0.7)'
  c.lineWidth = Math.max(0.8, sy * 0.007)
  c.translate(0, -sy * 0.006)
  c.stroke(wire)
  c.restore()
  // Turnbuckles where the wire meets the poles; a hemp rope is simply wound round them.
  if (old) {
    for (const [x, y] of [[xa, ya], [xb, yb]])
      for (const k of [-0.03, 0, 0.03]) b.oval(x + sy * k, y, sy * 0.014, sy * 0.04, '#b8965a', 0, '#3a2810', 0.8)
    return
  }
  for (const [x, y, d] of [[xa, ya, 1], [xb, yb, -1]]) {
    b.box(x - (d > 0 ? sy * 0.01 : sy * 0.12), y - sy * 0.025, sy * 0.13, sy * 0.05, 2, b.linear(x, y - sy * 0.025, x, y + sy * 0.025, '#e9eef0', '#8a969a', '#4d575b'), '#262c2e', 1)
  }
}
