// The 3 AM room, drawn over the painted bathroom: night, the bedroom door with the family behind it,
// the clock, and the opened bowl. The bowl's lines come from silent.js, the same ones fly() hits.
import { BOWL, SILENT } from './silent.js'
import { clamp } from './physics.js'
import { t } from './i18n.js'
import { wrapSpeech } from './wrap.js'

const FONT = '"Be Vietnam Pro", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "Noto Sans SC", sans-serif'
const INK = '#10242c'
export const DOOR = { x: 3.78, w: 1.02, h: 2.3 }

function words(c, text, x, y, size, color, max) {
  c.font = `900 ${size}px ${FONT}`
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineWidth = Math.max(3, size * 0.28)
  c.strokeStyle = '#0b0f16e6'
  c.strokeText(text, x, y, max)
  c.fillStyle = color
  c.fillText(text, x, y, max)
}

// One of the family: a round head like his own, with a nightcap and a face that has had enough.
function sleeper(b, x, y, r, cap, angry) {
  const { c, oval, box, stroke } = b
  box(x - r * 0.75, y + r * 0.8, r * 1.5, r * 2.4, r * 0.5, cap, INK, 2)
  oval(x, y, r, r, '#f4f1ea', 0, INK, 2)
  stroke(`M${x - r} ${y - r * 0.35} Q${x - r * 0.2} ${y - r * 2} ${x + r * 1.25} ${y - r * 1.15} L${x + r} ${y - r * 0.35} Z`, INK, 2)
  c.fillStyle = cap
  c.fill()
  oval(x + r * 1.3, y - r * 1.1, r * 0.22, r * 0.22, '#fff', 0, INK, 1.5)
  for (const side of [-1, 1]) {
    oval(x + side * r * 0.36, y - r * 0.02, r * 0.14, r * (angry ? 0.14 : 0.2), INK)
    if (angry) stroke(`M${x + side * r * 0.68} ${y - r * 0.46} L${x + side * r * 0.14} ${y - r * 0.2}`, INK, 2)
  }
  oval(x, y + r * 0.45, r * 0.22, r * 0.28, INK)
}

// Behind him: the night, the door and what comes through it.
export function drawSilentRoom(b, m, g) {
  const { c, box, oval, stroke, linear } = b
  const { X, Y, u, w, h } = m
  const s = g.silent
  const time = g.motion ? g.time : 0
  c.fillStyle = 'rgba(6,11,34,0.62)'
  c.fillRect(0, 0, w, h)
  const left = X(DOOR.x - DOOR.w / 2),
    width = DOOR.w * u,
    top = Y(DOOR.h),
    floor = Y(0),
    tall = floor - top
  const open = s.outcome === 'alarm' ? (g.motion ? clamp(s.over / 0.3, 0, 1) : 1) : 0
  box(left - u * 0.07, top - u * 0.07, width + u * 0.14, tall + u * 0.07, 3, '#2a1d17', '#0b0807', 2)
  if (open) {
    box(left, top, width, tall, 0, linear(0, top, 0, floor, '#ffe9a6', '#e9a94a'))
    const head = u * 0.17
    sleeper(b, left + width * 0.29, floor - u * 1.55, head * 1.08, '#4a78a8', true)
    sleeper(b, left + width * 0.73, floor - u * 1.36, head, '#b45a86', true)
    sleeper(b, left + width * 0.47, floor - u * 0.8, head * 0.82, '#57a37a', false)
  }
  // The leaf swings away towards its hinge.
  const leaf = width * (1 - 0.86 * open)
  box(left, top, leaf, tall, 2, '#5a3f31', INK, 2)
  if (!open) {
    for (const [at, part] of [[0.08, 0.34], [0.5, 0.42]])
      box(left + width * 0.14, top + tall * at, width * 0.72, tall * part, 3, null, '#00000055', 2)
    oval(left + width * 0.86, floor - u * 1.02, u * 0.045, u * 0.045, '#e2c46a', 0, INK, 1.5)
  }
  if (s.lit || open) {
    // The hallway light: under the door, round its edges and across the floor.
    const glow = open ? 1 : g.motion ? 0.85 + 0.15 * Math.sin(time * 9) : 1
    c.save()
    c.globalAlpha = glow
    stroke(`M${left - 2} ${floor} V${top - 2} H${left + width + 2} V${floor}`, '#ffdf7c', 3)
    box(left, floor - u * 0.07, width, u * 0.07, 0, '#fff3b8')
    c.beginPath()
    c.moveTo(left, floor)
    c.lineTo(left + width, floor)
    c.lineTo(left + width + u * 0.55, floor + u * 0.5)
    c.lineTo(left - u * 0.55, floor + u * 0.5)
    c.closePath()
    c.fillStyle = linear(0, floor, 0, floor + u * 0.5, '#ffd86acc', '#ffd86a00')
    c.fill()
    c.restore()
  } else box(left, floor - u * 0.025, width, u * 0.025, 0, '#05070d')
  // The clock: 03:17 all night.
  const cx = X(g.level.x),
    cy = Y(2.42),
    cw = u * 0.86
  box(cx - cw / 2, cy - u * 0.19, cw, u * 0.38, u * 0.07, '#05100c', '#8a9aa0', 2)
  c.font = `900 ${Math.round(u * 0.26)}px ui-monospace, Consolas, monospace`
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = '#6dffb0'
  c.fillText('03:17', cx, cy + 1, cw - 6)
}

// In front of him: the snoring that stops, and what the family has to say.
export function drawSilentFront(b, m, g) {
  const { c, box } = b
  const { X, Y, u } = m
  const s = g.silent
  const size = Math.round(clamp(u * 0.17, 12, 22))
  if (s.outcome === 'alarm') {
    if (g.motion && s.over < 0.3) return
    const text = t(g.lang, 'silentWho')
    c.font = `900 ${size}px ${FONT}`
    const bw = c.measureText(text).width + 20,
      x = clamp(X(DOOR.x) - bw / 2, 6, m.w - bw - 6),
      y = Y(DOOR.h) - size - 24
    box(x, y, bw, size + 16, 10, '#fff', INK, 2)
    c.fillStyle = INK
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(text, x + bw / 2, y + (size + 16) / 2 + 1)
  } else if (s.lit) {
    // Snoring stopped. Someone is listening.
    words(c, '?!', X(DOOR.x + 0.3), Y(DOOR.h + 0.22), size + 6, '#ffd23f')
  } else {
    for (let i = 0; i < 3; i++) {
      const phase = g.motion ? (g.time * 0.45 + i / 3) % 1 : (i + 0.5) / 3
      c.save()
      c.globalAlpha = Math.min(1, 3 * (1 - phase), 0.3 + 3 * phase)
      words(c, 'Z', X(DOOR.x + 0.14 + phase * 0.38), Y(DOOR.h + 0.08 + phase * 0.48), Math.round(size * (0.75 + phase * 0.6)), '#d9e6ff')
      c.restore()
    }
  }
}

// The one line of guidance, large, in whatever the room leaves free: over everything on a tall
// screen, beside him on a wide one, else over him and the door. It goes once the first shot lands.
// Returns its box for the browser checks.
export function drawGuide(b, m, g, top) {
  const { c, box } = b
  const { X, Y, w, ground } = m
  const landed = g.silent.landed
  const alpha = landed === undefined ? 1 : g.motion ? clamp(1 - (g.time - landed) / 0.6, 0, 1) : 0
  if (alpha <= 0) return ''
  const [left, right] = silentSpan()
  let [x0, x1, y0, y1] = [10, w - 10, top + 4, Y(2.95)]
  if (y1 - y0 < 62) {
    if (X(left) >= 170) [x0, x1, y1] = [10, X(left) - 6, ground - 8]
    else [x0, x1, y1] = [8, X(DOOR.x + 0.05), Y(2.36)]
  }
  const text = t(g.lang, 'silentGuide')
  let size = Math.round(clamp(w * 0.056, 15, 24)),
    rows,
    wide,
    tall
  c.save()
  for (;; size--) {
    c.font = `900 ${size}px ${FONT}`
    rows = wrapSpeech(text, Math.min(x1 - x0, 420) - 20, (s) => c.measureText(s).width)
    wide = Math.max(...rows.map((row) => c.measureText(row).width)) + 20
    tall = rows.length * (size + 4) + 10
    if (tall <= y1 - y0 || size <= 11) break
  }
  const x = Math.round((x0 + x1 - wide) / 2),
    y = Math.round(clamp((y0 + y1 - tall) / 2, y0, Math.max(y0, y1 - tall)))
  c.globalAlpha = alpha
  box(x, y, wide, tall, 12, '#0b1228e8', '#ffe14d', 2)
  c.fillStyle = '#fff6c4'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  rows.forEach((row, i) => c.fillText(row, x + wide / 2, y + 5 + (size + 4) * (i + 0.5)))
  c.restore()
  return JSON.stringify({ x, y, width: Math.round(wide), height: tall, size })
}

// The bowl opened up: the dark inside, the water, and the glowing porcelain that drains into it.
export function drawSilentBowl(b, m, g, tx) {
  const { c, stroke } = b
  const { u } = m
  const X = (x) => m.X(tx + x * g.level.scale),
    Y = m.Y
  const [[lip, shelf], [floor, far]] = BOWL.porcelain
  const { water } = BOWL
  const path = (points) => 'M' + points.map(([x, y]) => X(x) + ' ' + Y(y)).join(' L')
  c.save()
  b.fill(path([lip, shelf, floor, far]) + ' Z', '#0a1420', '#cfe0e8', 1.5)
  // The water, loud when hit.
  b.fill(path([shelf, floor, [floor[0] - 0.05, water.y - 0.09], [shelf[0] + 0.06, water.y - 0.09]]) + ' Z', '#2a86c4')
  stroke(path([shelf, floor]), '#b9ecff', 2)
  // Where to aim: a bright band that breathes, and holds still under reduced motion.
  const pulse = g.motion ? 0.5 + 0.5 * Math.sin(g.time * 5) : 0.7
  for (const wall of BOWL.porcelain) {
    c.shadowColor = '#ffd500'
    c.shadowBlur = 10 + 16 * pulse
    stroke(path(wall), '#ffd91f', Math.max(7, u * (0.09 + 0.03 * pulse)))
    c.shadowBlur = 0
    stroke(path(wall), '#fffbe0', Math.max(3, u * 0.038))
  }
  c.restore()
}
export const SILENT_HEIGHT = 2.75
// From his headband to the back of the tank.
export const silentSpan = () => [1.35, SILENT.x + 1.47]
