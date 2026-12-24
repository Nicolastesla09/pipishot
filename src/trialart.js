// Pictures of the special stages (specials.js): devices, puddle, nozzle, shower, cabin and luggage. They
// read the same state the physics does and change nothing: where a thing is drawn is where it is hit.
import { ORIGIN, RIM } from './physics.js'
import { acting, bagState, bidetState, eventAt, NOZZLE, SPRAY_HALF, staggerState, urge } from './specials.js'

const INK = '#10161d'
const line = (c, points, color, width, dash = []) => {
  c.beginPath()
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
  c.lineWidth = width
  c.strokeStyle = color
  c.setLineDash(dash)
  c.stroke()
  c.setLineDash([])
}
// A cable from what is struck to what it starts, so the cause is in the picture.
function cable(c, from, to, live, u) {
  const sag = (from[1] + to[1]) / 2 + u * 0.22
  for (const [color, width] of [[INK, u * 0.045], [live ? '#ffd23f' : '#7f8d99', u * 0.022]]) {
    c.beginPath()
    c.moveTo(...from)
    c.quadraticCurveTo((from[0] + to[0]) / 2, sag, ...to)
    c.lineWidth = Math.max(1.2, width)
    c.strokeStyle = color
    c.stroke()
  }
}

// ---- The aeroplane: painted over the room behind ----------------------------------------------------
export function drawCabin(b, m) {
  const { c, box, linear } = b,
    { X, Y, u, w, ground } = m
  c.fillStyle = linear(0, 0, 0, ground, [0, '#c9d3da'], [0.45, '#e9eef0'], [0.8, '#cfd8dc'], [1, '#9aa8b0'])
  c.fillRect(0, 0, w, ground)
  const step = 1.15
  for (let x = Math.floor(1.1 / step) * step - 4 * step; X(x) < w + u; x += step) {
    if (X(x) < -u) continue
    // A window, and beyond it the sky it is falling through.
    box(X(x) - u * 0.24, Y(1.98), u * 0.48, u * 0.66, u * 0.2, '#f6f8f9', '#8d9ba4', Math.max(1, u * 0.02))
    box(X(x) - u * 0.17, Y(1.91), u * 0.34, u * 0.52, u * 0.15, linear(0, Y(1.91), 0, Y(1.39), '#2f6fb3', '#9fd0ee'), '#6f7f8a', 1)
    line(c, [[X(x + step / 2), Y(2.35)], [X(x + step / 2), Y(0)]], '#b3bfc6', 1)
  }
  c.fillStyle = linear(0, Y(0.5), 0, ground, '#7d8d9900', '#5f6e7a66')
  c.fillRect(0, Y(0.5), w, ground - Y(0.5))
  c.fillStyle = linear(0, ground, 0, m.h, '#46566a', '#27323f')
  c.fillRect(0, ground, w, m.h - ground)
}
function drawLockers(b, m, g) {
  const { c, box, linear } = b,
    { X, Y, u, w, sy } = m
  const bags = g.level.bumpers.filter((bm) => bm.kind === 'bag')
  if (!bags.length) return
  const { y, h } = bags[0]
  const top = Y(y + 0.42),
    bottom = Y(y - h / 2 - 0.05)
  c.fillStyle = linear(0, top, 0, bottom, '#f3f6f7', '#aebbc3')
  c.fillRect(0, top, w, bottom - top)
  line(c, [[0, bottom], [w, bottom]], '#6f7f8a', Math.max(1.5, u * 0.025))
  for (const bag of bags) {
    const s = bagState(bag, g.time)
    const open = s.phase === 'fall' || s.phase === 'lie'
    const jolt = s.phase === 'warn' && g.motion ? Math.sin(g.time * 60) * u * 0.018 : 0
    const l = X(bag.x - bag.w / 2 - 0.08) + jolt,
      wide = X(bag.x + bag.w / 2 + 0.08) - X(bag.x - bag.w / 2 - 0.08)
    box(l, Y(y + h / 2 + 0.07), wide, (h + 0.12) * sy, u * 0.05, open ? '#1d2731' : '#dfe6e9', s.phase === 'warn' ? '#ffb020' : '#7b8a94', s.phase === 'warn' ? 3 : 1.5)
    if (!open) box(l + wide / 2 - u * 0.07, Y(y) - u * 0.02, u * 0.14, u * 0.04, u * 0.02, s.phase === 'warn' ? '#ff8f1f' : '#8fa0ab')
    // Where it is going to land.
    if (s.phase === 'warn') {
      line(c, [[X(bag.x), bottom + 6], [X(bag.x), Y(0.05)]], '#ffb020aa', 2, [6, 7])
      b.oval(X(bag.x), Y(0), u * 0.3, u * 0.05, '#ffb02055', 0, '#ffb020', 1.5)
    }
    if (!open) continue
    c.save()
    c.translate(X(bag.x), Y(s.y))
    c.scale(m.sx / u, 1)
    const bw = bag.w * u,
      bh = bag.h * u
    box(-bw * 0.14, -bh / 2 - u * 0.06, bw * 0.28, u * 0.1, u * 0.03, null, INK, u * 0.035)
    box(-bw / 2, -bh / 2, bw, bh, u * 0.06, linear(0, -bh / 2, 0, bh / 2, '#c9563c', '#8f3322'), INK, u * 0.025)
    for (const x of [-0.27, 0.2]) box(bw * x, -bh / 2, bw * 0.08, bh, 0, '#f0c46a')
    c.restore()
  }
}

// ---- Behind the stream ------------------------------------------------------------------------------
export function drawSpecialsBack(b, m, g, t) {
  const { level } = g
  const { c, oval, box } = b,
    { X, Y, u } = m
  if (level.cabin) drawLockers(b, m, g)
  if (level.slick) {
    // The puddle creeps from where it falls short back to his feet. Full, it has reached them.
    const k = Math.min(1, (level.puddle || 0) / level.slick.need)
    if (k > 0.02) {
      const right = Math.min(level.slick.from, level.wall ? level.wall[0] - 0.24 : 9),
        left = right + (ORIGIN.x - 0.35 - right) * k
      const mid = (X(left) + X(right)) / 2,
        half = (X(right) - X(left)) / 2
      oval(mid, Y(0) + u * 0.02, half, u * 0.055, '#ffd23f99', 0, k > 0.6 ? '#ffb020' : '#c08a1a', 1.5)
      oval(mid - half * 0.3, Y(0) + u * 0.005, half * 0.4, u * 0.014, '#fffbe0aa')
    }
    sign(b, X(ORIGIN.x + 0.72), Y(0), u, k > 0.6)
  }
  const now = eventAt(level, g.time)
  level.devices?.forEach((it, i) => {
    const used = level.events.filter((e) => e.device === i).length
    const live = now?.device === i,
      dead = !live && used >= it.cap
    const x = X(it.x),
      y = Y(it.y),
      r = it.r ? it.r * m.sy : 0
    if (it.act === 'blow') {
      const fx = X(level.x + 1.18),
        fy = Y(1.55)
      cable(c, [x, y], [fx, fy], live, u)
      fan(b, m, fx, fy, t, acting(level, 'blow', g.time), live && g.motion)
    }
    if (it.act === 'lid') cable(c, [x, y], [X(level.x + 0.62), Y(1.5)], live, u)
    if (it.act === 'spray') {
      const sx = X(it.tap),
        sy = Y(2.98)
      cable(c, [x, y], [sx, sy], live, u)
      box(sx - SPRAY_HALF * m.sx * 0.7, sy - u * 0.05, SPRAY_HALF * m.sx * 1.4, u * 0.1, u * 0.05, '#b9c7cf', INK, 1.5)
    }
    // Hung from the ceiling, except the button, which is on the wall.
    if (it.kind !== 'button') line(c, [[x, y - r], [x, Y(4.6)]], '#7f8d99', Math.max(1.5, u * 0.02))
    const pulse = live && g.motion ? 1 + 0.06 * Math.sin(g.time * 30) : 1
    if (it.beam) {
      const on = !dead
      line(c, [[x, Y(it.beam[0])], [x, Y(it.beam[1])]], on ? '#ff3b4e66' : '#80808044', Math.max(3, u * 0.05))
      line(c, [[x, Y(it.beam[0])], [x, Y(it.beam[1])]], on ? '#ff5a68' : '#888', 1.5)
      box(x - u * 0.09, y - u * 0.09, u * 0.18, u * 0.16, u * 0.04, '#2b3640', INK, 1.5)
      oval(x, y, u * 0.04, u * 0.04, live ? '#ffd23f' : on ? '#ff3b4e' : '#777')
      oval(x, Y(it.beam[0]), u * 0.035, u * 0.035, on ? '#ff3b4e' : '#777')
      return
    }
    if (it.kind === 'bell') {
      c.save()
      c.translate(x, y - r)
      c.rotate(live && g.motion ? 0.35 * Math.sin(g.time * 26) : 0)
      c.scale((m.sx / m.sy) * r, r)
      b.fill('M-1 1.55 Q-.72 1.3 -.7 .75 Q-.68 0 0 0 Q.68 0 .7 .75 Q.72 1.3 1 1.55 Z', dead ? '#8b8f86' : live ? '#ffe27a' : '#e0a92e', INK, 0.09)
      oval(0, 1.72, 0.2, 0.2, '#8a5a12', 0, INK, 0.08)
      c.restore()
      return
    }
    // A round push plate: a switch or a button, the size of what counts as a hit.
    oval(x, y, r * (m.sx / m.sy), r, '#e9eef1', 0, INK, Math.max(1.5, u * 0.025))
    oval(x, y, r * 0.66 * pulse * (m.sx / m.sy), r * 0.66 * pulse, dead ? '#8d979e' : live ? '#ffd23f' : it.act === 'lid' ? '#37b27a' : '#e2574c', 0, INK, 1.5)
    if (it.act === 'lid') b.fill(new Path2D(`M${x} ${y - r * 0.36} l${r * 0.34} ${r * 0.4} h${-r * 0.68} Z`), '#fff')
    else line(c, [[x, y - r * 0.32], [x, y + r * 0.18]], '#fff', Math.max(2, r * 0.16))
  })
  if (level.bidet) nozzle(b, m, g)
}
// The yellow board. It leans when the puddle is nearly there.
function sign(b, x, y, u, warn) {
  const s = u * 0.2
  b.c.save()
  b.c.translate(x, y)
  if (warn) b.c.rotate(-0.1)
  b.fill(new Path2D(`M${-s} 0 L${-s * 0.35} ${-s * 2.1} H${s * 0.35} L${s} 0 Z`), warn ? '#ff9f1f' : '#ffd23f', INK, Math.max(1.5, u * 0.02))
  line(b.c, [[0, -s * 1.6], [0, -s * 0.8]], INK, s * 0.2)
  b.oval(0, -s * 0.42, s * 0.12, s * 0.12, INK)
  b.c.restore()
}
function fan(b, m, x, y, t, blow, live) {
  const { c, oval } = b,
    { u } = m,
    r = u * 0.34
  line(c, [[x, y], [x, m.Y(0)]], INK, u * 0.07)
  line(c, [[x, y], [x, m.Y(0)]], '#8c9aa5', u * 0.035)
  oval(x, m.Y(0), u * 0.22, u * 0.05, '#5e6b76', 0, INK, 1.5)
  oval(x, y, r * 0.42, r, '#dfe7eb', 0, INK, Math.max(1.5, u * 0.025))
  const a = live ? t * (6 + 30 * blow) : 0.4
  for (let i = 0; i < 4; i++) {
    const k = Math.sin(a + (i * Math.PI) / 2)
    oval(x, y + k * r * 0.45, r * 0.16, Math.abs(r * 0.4 * Math.cos(a + (i * Math.PI) / 2)) + 1, '#5fa8c4', 0, INK, 1)
  }
  oval(x, y, r * 0.12, r * 0.14, '#ffd23f', 0, INK, 1)
}
function nozzle(b, m, g) {
  const { c, oval, box } = b,
    { X, Y, u } = m
  const s = bidetState(g.level, g.time)
  if (s.up <= 0) return
  const x = X(g.level.x + NOZZLE.dx),
    rim = Y(RIM),
    r = NOZZLE.r * m.sy
  const y = rim - (rim - Y(NOZZLE.y)) * s.up
  box(x - r * 0.32, y, r * 0.64, Math.max(0, rim - y), 2, '#c9d5dc', INK, 1.5)
  const beaten = s.phase === 'beaten',
    shake = s.phase === 'warn' && g.motion ? Math.sin(g.time * 50) * u * 0.012 : 0
  oval(x + shake, y, r * (m.sx / m.sy), r, beaten ? '#8fa0ab' : s.phase === 'spray' ? '#ff6a5a' : '#ffb020', 0, INK, Math.max(1.5, u * 0.025))
  // It glares at him.
  for (const side of [-0.42, 0.18]) {
    oval(x + shake + r * side, y - r * 0.1, r * 0.2, beaten ? r * 0.05 : r * 0.22, '#fff', 0, INK, 1)
    if (!beaten) oval(x + shake + r * (side - 0.07), y - r * 0.06, r * 0.09, r * 0.11, INK)
  }
  if (!beaten) line(c, [[x + shake - r * 0.72, y - r * 0.52], [x + shake + r * 0.45, y - r * 0.3]], INK, Math.max(1.5, r * 0.12))
}

// ---- In front of the stream -------------------------------------------------------------------------
export function drawSpecialsFront(b, m, g, t) {
  const { level } = g
  const { c } = b,
    { X, Y, u } = m
  const blow = acting(level, 'blow', g.time)
  if (blow) {
    for (let i = 0; i < 9; i++) {
      const k = g.motion ? (t * 1.5 + i * 0.37) % 1 : 0.5
      const x = X(level.x + 0.9 - k * 3.6),
        y = Y(0.75 + ((i * 0.31) % 1.5))
      line(c, [[x, y], [x - u * 0.4, y]], `rgba(255,255,255,${(0.75 * blow * Math.sin(Math.PI * k)).toFixed(2)})`, 2)
    }
  }
  const tap = level.devices?.find((it) => it.act === 'spray')
  const shower = acting(level, 'spray', g.time)
  if (tap && shower) {
    for (let i = 0; i < 16; i++) {
      const k = g.motion ? (t * 2.4 + i * 0.29) % 1 : ((i * 0.37) % 1)
      const x = X(tap.tap + (((i * 0.618) % 1) - 0.5) * 1.8 * SPRAY_HALF),
        y = Y(2.9 - 2.8 * k)
      line(c, [[x, y], [x, y + u * 0.16]], `rgba(150,222,255,${(0.85 * shower).toFixed(2)})`, 2.2)
    }
  }
  if (level.bidet) {
    const s = bidetState(level, g.time)
    if (s.phase === 'spray') {
      // An arc from the nozzle to his face. It is drawn whether it hits him or he has let go and ducked.
      const from = [X(level.x + NOZZLE.dx), Y(NOZZLE.y)],
        to = [X(ORIGIN.x), Y(1.5)],
        top = Y(2.5)
      for (const [color, width] of [['#2d86b8', 0.1], ['#8fdcff', 0.065], ['#ffffffcc', 0.02]]) {
        c.beginPath()
        c.moveTo(...from)
        c.quadraticCurveTo((from[0] + to[0]) / 2, top * 2 - (from[1] + to[1]) / 2, ...to)
        c.lineWidth = Math.max(1.5, u * width)
        c.strokeStyle = color
        c.setLineDash(g.motion ? [u * 0.5, u * 0.05] : [])
        c.lineDashOffset = -t * u * 6
        c.stroke()
      }
      c.setLineDash([])
      c.lineDashOffset = 0
    }
  }
  if (level.stagger) {
    const s = staggerState(level, g.time)
    if (s.phase !== 'calm') arrow(b, X(ORIGIN.x), Y(ORIGIN.y), u * 0.78, s.side, s.phase === 'on')
  }
  if (urge(level) > 0 && !g.ended) sweat(b, m, g, urge(level))
}
// Which way the aim is about to go: a bent arrow round the point where the stream starts.
function arrow(b, x, y, r, side, on) {
  const { c } = b
  const from = -Math.PI * 0.08,
    to = -Math.PI * 0.42
  const [a0, a1] = side > 0 ? [from, to] : [to, from]
  for (const [color, width] of [[INK, 9], [on ? '#ff6a5a' : '#ffd23f', 5]]) {
    c.beginPath()
    c.arc(x, y, r, a0, a1, side > 0)
    c.lineWidth = width
    c.strokeStyle = color
    c.stroke()
  }
  const px = x + Math.cos(a1) * r,
    py = y + Math.sin(a1) * r,
    dir = a1 + (side > 0 ? -Math.PI / 2 : Math.PI / 2)
  c.save()
  c.translate(px, py)
  c.rotate(dir)
  b.fill('M-3 -9 L13 0 L-3 9 Z', on ? '#ff6a5a' : '#ffd23f', INK, 2.5)
  c.restore()
}
function sweat(b, m, g, level) {
  const { X, Y, u } = m
  for (let i = 0; i < level * 2; i++) {
    const k = g.motion ? (g.time * (0.9 + 0.3 * level) + i * 0.4) % 1 : 0.4
    const side = i % 2 ? 1 : -1
    b.oval(X(ORIGIN.x) - u * 0.2 + side * u * (0.42 + 0.22 * k), Y(1.95) - u * 0.16 * Math.sin(Math.PI * k), u * 0.026, u * 0.045, '#9fdcff', side * 0.5, '#2d86b8', 1)
  }
}
