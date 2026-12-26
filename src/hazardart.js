// Drawing for the stage hazards: the moving toilet lid, the quake's loose props and dust, the
// haunted restroom's peering eye and the darkness around its dying bulb. No filters or shadows;
// anything detailed is painted once into a small cached canvas.
import { brushes, prng, contact } from './paint.js'
import { quakeState, lidState, ghostAlpha, hashUnit } from './hazards.js'
import { isOldPlace } from './places.js'

const TAU = Math.PI * 2

// Screen shake in CSS px. Reduced motion keeps only a nudge.
export function shakeOffset(level, time, motion) {
  const { env } = quakeState(level, time)
  if (!env) return [0, 0]
  const k = env * (motion ? 4.5 : 1)
  return [
    Math.round(k * (Math.sin(time * 57) * 0.7 + Math.sin(time * 91) * 0.3) * 2) / 2,
    Math.round(k * 0.6 * (Math.sin(time * 73 + 1) * 0.7 + Math.sin(time * 47) * 0.3) * 2) / 2,
  ]
}

const LID_TONES = {
  classic: ['#f6f5f0', '#c3c7c0', '#6d746d'],
  squat: ['#f2f8fb', '#a8c4d8', '#1f446b'],
  outhouse: ['#c48a52', '#7b4a22', '#2f1a0a'],
  victorian: ['#9c5d32', '#5a2f13', '#291408'],
  gold: ['#fff1a0', '#c2830e', '#472c02'],
  smart: ['#f4fafc', '#9db4c4', '#233640'],
  hover: ['#e4eef4', '#64808f', '#0e2028'],
  portal: ['#3b2866', '#140b2c', '#ffd766'],
  stone: ['#9b9384', '#5a5348', '#26221c'],
  roman: ['#fbf3e0', '#c2b396', '#5c4a2e'],
  medieval: ['#8a6038', '#4a2d18', '#1d1008'],
  haunted: ['#d3ccb0', '#8a8263', '#2b261c'],
  eggshell: ['#eee4c8', '#b9a67c', '#4a3c24'],
  bonepit: ['#a9805a', '#6b4a2e', '#2a1a0e'],
  limestone: ['#e6dcc2', '#b3a17f', '#574730'],
  brick: ['#c47450', '#83412a', '#32170e'],
  kawaya: ['#8a6038', '#4a2d18', '#1d1008'],
  bamboo: ['#d2b86c', '#8c7434', '#342a0e'],
  lacquer: ['#c23c28', '#7a1a12', '#2a0806'],
  glyph: ['#8f9880', '#565f4a', '#22281a'],
  closestool: ['#8e2c44', '#571526', '#e0b85a'],
}

// The seat lid, hinged at the back of the rim. `c` is already in the 640 px toilet sprite space.
export function drawLid(c, toiletId, level, time, motion) {
  const { shut, warn } = lidState(level, time)
  const [light, dark, ink] = LID_TONES[toiletId] || LID_TONES.classic
  const eased = shut * shut
  const wobble = warn && motion ? 0.09 * Math.abs(Math.sin(time * 30)) : 0
  const angle = (1 - eased) * 1.72 - wobble
  const hx = 424,
    hy = 334
  c.save()
  c.translate(hx, hy)
  c.rotate(angle)
  c.translate(-hx, -hy)
  const oval = (cy, rx, ry) => {
    c.beginPath()
    c.ellipse(253, cy, rx, ry, 0, 0, TAU)
  }
  // Edge thickness, then the domed top face.
  oval(336, 172, 31)
  c.fillStyle = dark
  c.fill()
  c.lineWidth = 5
  c.strokeStyle = ink
  c.stroke()
  oval(324, 171, 29)
  const g = c.createLinearGradient(90, 296, 420, 356)
  g.addColorStop(0, light)
  g.addColorStop(0.55, light)
  g.addColorStop(1, dark)
  c.fillStyle = g
  c.fill()
  c.lineWidth = 3.5
  c.stroke()
  oval(322, 140, 19)
  c.lineWidth = 2
  c.strokeStyle = dark
  c.stroke()
  if (toiletId === 'haunted') {
    c.strokeStyle = ink
    c.beginPath()
    for (const [x, y] of [[150, 312], [186, 324], [176, 334], [214, 348]]) c.lineTo(x, y)
    c.stroke()
  }
  // Hinge boss.
  c.beginPath()
  c.roundRect(406, 318, 30, 24, 8)
  c.fillStyle = dark
  c.fill()
  c.strokeStyle = ink
  c.stroke()
  c.restore()
}

// ---- The ghost -----------------------------------------------------------------------------------
// One sprite in toilet-sprite pixels, with the bowl's opening centred at (200, 190): a crown of wet
// black hair rising from the water, one pale eye between the strands, and hair spilling over the rim.
let ghostSprite
function paintGhost() {
  const cv = document.createElement('canvas')
  cv.width = 400
  cv.height = 460
  const c = cv.getContext('2d')
  const b = brushes(c)
  const rnd = prng(4242)
  const hair = (x0, y0, x1, y1, x2, y2, x3, y3, w, col) => {
    c.strokeStyle = col
    c.lineWidth = w
    c.beginPath()
    c.moveTo(x0, y0)
    c.bezierCurveTo(x1, y1, x2, y2, x3, y3)
    c.stroke()
  }
  c.lineCap = 'round'
  // A cold breath of light behind her.
  b.oval(200, 110, 180, 120, b.radial(200, 110, 10, 200, 110, 170, 'rgba(160,205,190,0.34)', 'rgba(160,205,190,0)'))
  // Crown of the head, cut off where it leaves the water.
  c.beginPath()
  c.moveTo(70, 196)
  c.bezierCurveTo(62, 90, 112, 22, 204, 22)
  c.bezierCurveTo(296, 24, 340, 96, 332, 196)
  c.bezierCurveTo(280, 214, 120, 214, 70, 196)
  c.closePath()
  c.fillStyle = b.linear(0, 20, 0, 205, '#1b1c20', '#0a0a0c', '#040405')
  c.fill()
  // A wedge of pale face in the parting.
  c.save()
  c.beginPath()
  c.moveTo(196, 46)
  c.bezierCurveTo(150, 80, 112, 130, 120, 202)
  c.lineTo(262, 204)
  c.bezierCurveTo(268, 130, 234, 76, 196, 46)
  c.closePath()
  c.fillStyle = b.radial(178, 118, 8, 190, 130, 110, '#eef0e4', '#c4ccbf', '#5e6a63')
  c.fill()
  c.clip()
  // Sunken socket and the eye.
  b.oval(188, 128, 68, 46, b.radial(188, 128, 20, 188, 128, 66, 'rgba(60,62,66,0.75)', 'rgba(60,62,66,0)'))
  c.beginPath()
  c.moveTo(136, 132)
  c.quadraticCurveTo(184, 90, 240, 124)
  c.quadraticCurveTo(192, 162, 136, 132)
  c.closePath()
  c.fillStyle = '#fbfaf2'
  c.fill()
  c.save()
  c.clip()
  b.oval(184, 126, 24, 24, b.radial(184, 126, 3, 184, 126, 24, '#c3d0cc', '#7d8f8c', '#2b3333'))
  b.oval(184, 126, 8, 8, '#050607')
  b.oval(192, 117, 4.5, 4.5, '#ffffff')
  c.restore()
  hair(134, 133, 160, 92, 214, 90, 244, 124, 8, '#14110f')
  hair(140, 137, 170, 162, 214, 160, 238, 128, 4, '#4a423e')
  c.restore()
  // Wet strands: over the crown, across the face and down over the porcelain.
  for (let i = 0; i < 90; i++) {
    const side = i % 2 ? 1 : -1
    const x0 = 200 + side * rnd() * 30,
      y0 = 30 + rnd() * 22
    hair(x0, y0, x0 + side * (40 + rnd() * 60), y0 + rnd() * 20, 200 + side * (90 + rnd() * 45), 70 + rnd() * 70,
      200 + side * (62 + rnd() * 74), 196 + rnd() * 16, 1.5 + rnd() * 3.5, rnd() > 0.85 ? '#3b3f48' : '#08080a')
  }
  for (const [x0, x1, w] of [[182, 108, 5], [204, 262, 6], [214, 232, 2.5], [176, 140, 2]])
    hair(x0, 40, x0 + (x1 - x0) * 0.2, 90, x1 - 6, 140, x1, 212, w, '#08080a')
  // Locks spilling over the front of the bowl and hanging down outside it.
  for (const [x, len, spread, n] of [[86, 150, -22, 18], [134, 92, -8, 9], [262, 116, 10, 10], [316, 205, 24, 20]]) {
    for (let i = 0; i < n; i++) {
      const sx = x + (rnd() - 0.5) * 34,
        sy = 168 + rnd() * 24
      const end = sy + len * (0.55 + rnd() * 0.55)
      hair(sx, sy, sx + spread * 0.4, sy + 34, sx + spread + (rnd() - 0.5) * 26, sy + len * 0.55,
        sx + spread * 0.7 + (rnd() - 0.5) * 30, end, 1 + rnd() * 4, rnd() > 0.88 ? '#343741' : '#09090b')
    }
  }
  return cv
}
// Drawn in toilet-sprite space; she rises a little as she appears and sinks as she goes.
export function drawGhost(c, level, time) {
  const a = ghostAlpha(level.ghost, time)
  if (a <= 0) return
  ghostSprite ||= paintGhost()
  c.save()
  c.globalAlpha = a
  c.drawImage(ghostSprite, 60, 152 + (1 - a) * 36)
  c.restore()
}

// ---- Loose things that rattle in a quake ---------------------------------------------------------
export function drawQuakeProps(b, m, level, time, motion) {
  const { env, phase } = quakeState(level, time)
  const { X, Y, u, w, ground } = m
  const { c } = b
  const hop = (i) => (motion ? env * Math.abs(Math.sin(time * 17 + i * 2.3)) * u * 0.07 : 0)
  const tip = (i) => (motion ? env * Math.sin(time * 23 + i) * 0.28 : 0)
  const prop = (i, x, rx, paint) => {
    contact(b, X(x), Y(0), rx * 1.5, u * 0.035, 0.45)
    c.save()
    c.translate(X(x) + (motion ? env * Math.sin(time * 31 + i * 4) * u * 0.025 : 0), Y(0) - hop(i))
    c.rotate(tip(i))
    paint()
    c.restore()
  }
  const s = u * 0.17
  // Paper roll, a bottle and a tin cup; in an old place a clay pot, a jug and a wooden cup.
  if (isOldPlace(level.room)) {
    const clay = (rx) => b.linear(-rx, 0, rx, 0, '#c98a5e', '#8a4e30', '#5a2e1a')
    prop(0, 4.3, s * 0.6, () => {
      b.oval(0, -s * 0.55, s * 0.6, s * 0.55, clay(s * 0.6), 0, '#3a1e10', 1)
      b.box(-s * 0.3, -s * 1.22, s * 0.6, s * 0.2, s * 0.06, clay(s * 0.3), '#3a1e10', 1)
    })
    prop(1, 5.6, s * 0.4, () => {
      b.oval(0, -s * 0.5, s * 0.4, s * 0.5, clay(s * 0.4), 0, '#3a1e10', 1)
      b.box(-s * 0.13, -s * 1.5, s * 0.26, s * 0.6, s * 0.05, clay(s * 0.13), '#3a1e10', 1)
    })
    prop(2, 7.5, s * 0.45, () => {
      b.box(-s * 0.42, -s * 0.8, s * 0.84, s * 0.8, s * 0.1, b.linear(-s * 0.42, 0, s * 0.42, 0, '#b47d46', '#63401f'), '#2c1a0a', 1)
      for (const y of [-s * 0.62, -s * 0.2]) b.box(-s * 0.44, y, s * 0.88, s * 0.08, 1, '#3a2210')
    })
  } else {
  prop(0, 4.3, s * 0.6, () => {
    b.box(-s * 0.55, -s * 1.05, s * 1.1, s * 1.05, s * 0.2, b.linear(-s, 0, s, 0, '#f6f3ea', '#cfc9bb'), '#6b665a', 1)
    b.oval(0, -s * 1.02, s * 0.55, s * 0.2, '#e6e1d4', 0, '#6b665a', 1)
    b.oval(0, -s * 1.02, s * 0.18, s * 0.07, '#6b5438')
  })
  prop(1, 5.6, s * 0.4, () => {
    b.box(-s * 0.32, -s * 1.3, s * 0.64, s * 1.3, s * 0.18, b.linear(-s * 0.32, 0, s * 0.32, 0, '#6f9d86', '#2f5a48'), '#1c332a', 1)
    b.box(-s * 0.13, -s * 1.72, s * 0.26, s * 0.46, s * 0.05, '#7ba890', '#1c332a', 1)
  })
  prop(2, 7.5, s * 0.45, () => {
    b.box(-s * 0.42, -s * 0.8, s * 0.84, s * 0.8, s * 0.1, b.linear(-s * 0.42, 0, s * 0.42, 0, '#b9c2c6', '#66737a'), '#2c353a', 1)
    b.oval(s * 0.5, -s * 0.45, s * 0.2, s * 0.24, null, 0, '#66737a', 2)
  })
  }
  // Dust and grit shaken from the ceiling.
  if (!motion || phase === 'calm') return
  c.fillStyle = 'rgba(196,180,150,0.75)'
  const n = phase === 'warn' ? 10 : 34
  c.beginPath()
  for (let i = 0; i < n; i++) {
    const x = w * hashUnit(i, 3) + Math.sin(time * 3 + i) * 4
    const fall = (time * (0.25 + 0.3 * hashUnit(i, 7)) + hashUnit(i, 11)) % 1
    const y = ground * (0.14 + 0.8 * fall)
    const r = 0.8 + 1.8 * hashUnit(i, 13)
    c.moveTo(x + r, y)
    c.arc(x, y, r, 0, TAU)
  }
  c.fill()
}

// ---- Darkness around the dying bulb --------------------------------------------------------------
// Where the haunted room hangs its bulb, for a wall of width w and seam height S.
export const bulbAt = (w, S) => [w * 0.57, S * 0.34]
export function paintGloom(g, w, h, seam) {
  const [x, y] = bulbAt(w, seam)
  const b = brushes(g)
  g.clearRect(0, 0, w, h)
  g.fillStyle = b.radial(x, y, seam * 0.06, x, y, Math.max(w, seam) * 0.85, 'rgba(2,6,6,0)', 'rgba(2,6,6,0.45)', 'rgba(1,4,4,0.92)', 'rgba(0,2,2,1)')
  g.fillRect(0, 0, w, h)
}
