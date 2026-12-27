// The 3 AM room, drawn over the painted bathroom: night, the bedroom door with the family behind it,
// the clock, and the opened bowl. The bowl's lines come from silent.js, the same ones fly() hits.
import { BOWL, SILENT } from './silent.js'
import { clamp } from './physics.js'
import { t } from './i18n.js'
import { FONT } from './fonts.js'
import { wrapSpeech } from './wrap.js'

const INK = '#10242c'
export const DOOR = { x: 3.78, w: 1.15, h: 2.3 }

function words(c, text, x, y, size, color, max) {
  c.save()
  c.font = `900 ${size}px ${FONT}`
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineWidth = Math.max(3, size * 0.28)
  c.strokeStyle = '#0b0f16e6'
  c.strokeText(text, x, y, max)
  c.fillStyle = color
  c.fillText(text, x, y, max)
  c.restore()
}

// Behind him: the night, the door and what comes through it.
export function drawSilentRoom(b, m, g, family) {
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
  const swing = s.outcome === 'alarm' ? (g.motion ? clamp(s.over / 0.3, 0, 1) : 1) : 0
  const open = 1 - Math.cos(swing * Math.PI / 2)
  const frame = u * 0.07
  box(left - frame, top - frame, width + 2 * frame, tall + frame, 3,
    linear(left, top, left, floor, '#684033', '#442923', '#251b20'), '#160f15', 2)
  if (open) {
    // The people stand still behind the moving door. Keep their 1:2 artwork at full width.
    if (family.naturalWidth) c.drawImage(family, left, top, width, tall)
    else box(left, top, width, tall, 0, linear(0, top, 0, floor, '#ffe9a6', '#e9a94a'))
    box(left, top, width, tall, 0, linear(left, top, left + width, top,
      '#3b180980', [0.08, '#62290000'], [0.94, '#62290000'], '#3b180980'))
  }
  if (swing < 1) {
    c.save()
    c.translate(left, top)
    c.scale(1 - open, 1)
    box(0, 0, width, tall, 2, linear(0, 0, width, tall, '#714b36', '#573524', '#392424'), '#21161a', 2)
    for (const [at, part] of [[0.08, 0.34], [0.5, 0.42]]) {
      box(width * 0.14, tall * at + 2, width * 0.72, tall * part, 3, null, '#f6b57951', 2)
      box(width * 0.14, tall * at, width * 0.72, tall * part, 3, '#24121a33', '#24182099', 2)
    }
    oval(width * 0.87, tall * 0.46, u * 0.046, u * 0.046,
      linear(0, tall * 0.44, 0, tall * 0.48, '#fff2aa', '#b67d34', '#654122'), 0, '#251716', 1.5)
    c.restore()
  }
  if (s.lit || open) {
    // The hallway light: under the door, round its edges and across the floor.
    const glow = open ? 1 : g.motion ? 0.85 + 0.15 * Math.sin(time * 9) : 1
    c.save()
    c.globalAlpha = glow
    c.shadowColor = '#ffac36'
    c.shadowBlur = u * 0.1
    stroke(`M${left} ${floor} V${top} H${left + width} V${floor}`, '#ffda82', Math.max(1, u * 0.014))
    box(left, floor - u * 0.028, width, u * 0.028, 0, '#fff3b8')
    c.shadowBlur = 0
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
  c.save()
  c.font = `900 ${Math.round(u * 0.26)}px ui-monospace, Consolas, monospace`
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = '#6dffb0'
  c.fillText('03:17', cx, cy + 1, cw - 6)
  c.restore()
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
    c.save()
    c.font = `900 ${size}px ${FONT}`
    const bw = c.measureText(text).width + 20,
      x = clamp(X(DOOR.x) - bw / 2, 6, m.w - bw - 6),
      y = Y(DOOR.h) - size - 24
    box(x, y, bw, size + 16, 10, '#fff', INK, 2)
    c.fillStyle = INK
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(text, x + bw / 2, y + (size + 16) / 2 + 1)
    c.restore()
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
  const [left] = silentSpan(g.level)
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
  b.fill(path([lip, shelf, floor, far]) + ' Z',
    b.linear(0, Y(lip[1]), 0, Y(water.y), '#193447', '#0b2434', '#2b7494'), '#cfe0e8', 1.5)
  // The water, loud when hit.
  b.fill(path([shelf, floor, [floor[0] - 0.05, water.y - 0.09], [shelf[0] + 0.06, water.y - 0.09]]) + ' Z', '#2a86c4')
  stroke(path([shelf, floor]), '#b9ecff', 2)
  // Where to aim: a bright band that breathes, and holds still under reduced motion.
  const pulse = g.motion ? 0.5 + 0.5 * Math.sin(g.time * 5) : 0.7
  for (const wall of BOWL.porcelain) {
    c.shadowColor = '#ffd500'
    c.shadowBlur = u * (0.045 + 0.05 * pulse)
    stroke(path(wall), '#ffbd18', Math.max(4, u * (0.054 + 0.012 * pulse)))
    c.shadowBlur = 0
    stroke(path(wall), '#fffbe0', Math.max(1.5, u * 0.022))
  }
  c.restore()
}
export const SILENT_HEIGHT = 2.75
// From his headband to the back of the tank.
export const silentSpan = (level) => [1.35, SILENT.x + 1.12 * level.widen + 0.2]
