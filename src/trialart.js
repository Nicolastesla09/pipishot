// Pictures of the special stages (specials.js): devices, puddle, nozzle, shower, cabin and luggage. They
// read the same state the physics does and change nothing: where a thing is drawn is where it is hit.
import { ORIGIN, RIM, targetX } from './physics.js'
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
    if (it.act === 'lid') cable(c, [x, y], [X(targetX(level, g.time) + 0.62), Y(1.5)], live, u)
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
const clamp01 = (x) => Math.max(0, Math.min(1, x))
const frac = (x) => x - Math.floor(x)

function bidetHeadPos(m, g, s) {
  const { X, Y, u } = m
  const tx = targetX(g.level, g.time)
  const rim = Y(RIM)
  const hx = X(tx + NOZZLE.dx)
  const hy = rim - (rim - Y(NOZZLE.y)) * s.up
  const bx = X(tx + 0.34 * (g.level.scale || 1))
  const by = rim + u * 0.03
  return { tx, rim, hx, hy, bx, by }
}

function nozzle(b, m, g) {
  const { c, oval } = b,
    { u } = m
  const s = bidetState(g.level, g.time)
  if (s.up <= 0) return
  const { hx, hy, bx, by } = bidetHeadPos(m, g, s)
  const beaten = s.phase === 'beaten'
  const tremor = g.motion
    ? s.phase === 'spray'
      ? Math.sin(g.time * 78) * u * 0.008
      : s.phase === 'warn'
        ? Math.sin(g.time * 52) * u * 0.007 * s.k
        : 0
    : 0
  const ex = hx + tremor
  const ey = hy + tremor * 0.45
  const r = Math.max(6, NOZZLE.r * m.sy)
  const dx = ex - bx,
    dy = ey - by
  const len = Math.hypot(dx, dy) || 1
  const ang = Math.atan2(dy, dx)

  c.save()
  // Recessed dark rubber collar tucked under the back inner bowl rim
  oval(bx, by, u * 0.085, u * 0.042, '#1d252c', 0, '#0d1216', 1.2)
  oval(bx, by - u * 0.006, u * 0.056, u * 0.025, '#3b4852')

  // Brushed-chrome telescoping wand (outer sleeve + extended inner stainless tube)
  const drawTube = (t0, t1, thick, c0, c1, c2) => {
    const px = bx + dx * t0,
      py = by + dy * t0
    const seg = len * (t1 - t0)
    c.save()
    c.translate(px, py)
    c.rotate(ang)
    const grad = c.createLinearGradient(0, -thick / 2, 0, thick / 2)
    grad.addColorStop(0, c0)
    grad.addColorStop(0.32, c1)
    grad.addColorStop(0.7, c2)
    grad.addColorStop(1, '#36454f')
    c.beginPath()
    c.roundRect(0, -thick / 2, seg, thick, thick * 0.25)
    c.fillStyle = grad
    c.fill()
    c.lineWidth = Math.max(1.1, u * 0.014)
    c.strokeStyle = INK
    c.stroke()
    // Crisp specular chrome highlight along upper edge
    c.beginPath()
    c.moveTo(thick * 0.2, -thick * 0.24)
    c.lineTo(Math.max(thick * 0.2, seg - thick * 0.2), -thick * 0.24)
    c.lineWidth = Math.max(0.8, thick * 0.16)
    c.strokeStyle = 'rgba(255,255,255,0.72)'
    c.stroke()
    c.restore()
  }
  drawTube(0, 0.56, Math.max(5.5, r * 0.68), '#c7d5de', '#eef5f8', '#7d929f')
  drawTube(0.46, 0.96, Math.max(4, r * 0.46), '#b8c8d2', '#f7fbfe', '#6e8390')
  // Machined seal ring between telescoping stages
  c.save()
  c.translate(bx + dx * 0.54, by + dy * 0.54)
  c.rotate(ang)
  c.fillStyle = '#25313a'
  c.fillRect(-Math.max(1.5, u * 0.014), -r * 0.4, Math.max(3, u * 0.028), r * 0.8)
  c.restore()

  // Machined stainless-steel angled spray head centered at the physics hitbox (hx, hy)
  const headAng = -Math.PI * 0.78 // aimed up-left toward the stickman
  c.save()
  c.translate(ex, ey)
  c.rotate(headAng)
  const hw = r * 1.42,
    hh = r * 0.84
  const hGrad = c.createLinearGradient(0, -hh / 2, 0, hh / 2)
  hGrad.addColorStop(0, '#eef5f8')
  hGrad.addColorStop(0.35, '#c2d2dc')
  hGrad.addColorStop(0.75, '#728794')
  hGrad.addColorStop(1, '#445560')
  c.beginPath()
  c.roundRect(-hw * 0.42, -hh / 2, hw, hh, [hh * 0.25, hh * 0.46, hh * 0.46, hh * 0.25])
  c.fillStyle = hGrad
  c.fill()
  c.lineWidth = Math.max(1.3, u * 0.018)
  c.strokeStyle = INK
  c.stroke()
  // Metallic collar bezel & recessed precision spray eyelet at the nose
  c.beginPath()
  c.roundRect(hw * 0.34, -hh * 0.36, hw * 0.2, hh * 0.72, 2)
  c.fillStyle = '#4e606b'
  c.fill()
  c.stroke()
  oval(hw * 0.52, 0, Math.max(1.6, hh * 0.14), Math.max(2.4, hh * 0.25), '#101820', 0, '#9cb0bc', 0.9)
  // Upper chrome gleam
  c.beginPath()
  c.moveTo(-hw * 0.24, -hh * 0.24)
  c.lineTo(hw * 0.28, -hh * 0.24)
  c.lineWidth = Math.max(1, hh * 0.13)
  c.strokeStyle = 'rgba(255,255,255,0.82)'
  c.stroke()
  // Tiny status LED on the side housing (amber pulsing warn, red spray, slate beaten)
  const ledColor = beaten ? '#63737d' : s.phase === 'spray' ? '#ff3b30' : s.phase === 'warn' ? '#ffaa00' : '#4a5c68'
  const pulse = g.motion && s.phase === 'warn' ? 0.55 + 0.45 * Math.sin(g.time * 24) : 1
  if (!beaten) {
    c.save()
    c.globalAlpha = pulse
    oval(0, hh * 0.12, Math.max(2.2, r * 0.28), Math.max(2.2, r * 0.28), s.phase === 'spray' ? 'rgba(255,59,48,0.42)' : 'rgba(255,170,0,0.38)')
    c.restore()
  }
  oval(0, hh * 0.12, Math.max(1.5, r * 0.13), Math.max(1.5, r * 0.13), ledColor, 0, '#10161d', 0.7)
  c.restore()

  // Subtle knock progress pips when player has landed hits this cycle (e.g. 2/5 to push it back down)
  const knocks = g.level.knocks?.n === s.n ? g.level.knocks.count : 0
  const need = g.level.bidet?.need || 5
  if (knocks > 0 && !beaten) {
    const gap = Math.max(5.5, u * 0.085),
      startX = ex - ((need - 1) * gap) / 2,
      py = ey - r - Math.max(7, u * 0.1)
    for (let i = 0; i < need; i++) {
      oval(startX + i * gap, py, Math.max(2.2, u * 0.028), Math.max(2.2, u * 0.028), i < knocks ? '#5ef0bd' : 'rgba(15,24,32,0.55)', 0, INK, 0.9)
    }
  }

  // Tip position of the spray eyelet in screen coords (used for warn mist & beaten steam)
  const tipX = ex + Math.cos(headAng) * hw * 0.56
  const tipY = ey + Math.sin(headAng) * hw * 0.56

  // Priming telegraph: sputtering pressurized water droplets + fine mist as warn ramps 0 -> 1
  if (s.phase === 'warn' && s.k > 0.1) {
    const nDrops = Math.max(2, Math.floor(2 + s.k * 6))
    for (let i = 0; i < nDrops; i++) {
      const p = g.motion ? frac(g.time * (3.2 + (i % 3) * 0.7) + i * 0.31) : 0.25 + (i % 4) * 0.18
      const spread = (frac(Math.sin(i * 19.7 + 1.3) * 437.5) - 0.5) * 0.6
      const dist = u * (0.04 + p * (0.14 + 0.18 * s.k))
      const px = tipX + Math.cos(headAng + spread) * dist
      const py = tipY + Math.sin(headAng + spread) * dist + p * p * u * 0.12
      const alpha = (1 - p) * (0.35 + 0.55 * s.k)
      c.fillStyle = i % 2 ? `rgba(218,244,255,${alpha.toFixed(2)})` : `rgba(110,204,248,${alpha.toFixed(2)})`
      c.beginPath()
      c.ellipse(px, py, Math.max(1.2, u * (0.014 + 0.01 * s.k) * (1 - p * 0.4)), Math.max(1, u * 0.012), headAng + spread, 0, Math.PI * 2)
      c.fill()
    }
    // Fine mist puff at nozzle nose
    c.fillStyle = `rgba(225,246,255,${(0.18 + 0.28 * s.k).toFixed(2)})`
    c.beginPath()
    c.arc(tipX - u * 0.02, tipY - u * 0.015, u * (0.03 + 0.045 * s.k), 0, Math.PI * 2)
    c.fill()
  }

  // Beaten state: brief retracting steam wisp & single falling drip
  if (beaten) {
    for (let i = 0; i < 3; i++) {
      const p = g.motion ? frac(g.time * 1.9 + i * 0.33) : 0.35 + i * 0.2
      const alpha = (1 - p) * 0.45
      c.fillStyle = `rgba(235,246,252,${alpha.toFixed(2)})`
      c.beginPath()
      c.arc(tipX + (i - 1) * u * 0.035, tipY - u * (0.04 + p * 0.16), u * (0.032 + p * 0.04), 0, Math.PI * 2)
      c.fill()
    }
    oval(tipX, tipY + u * 0.05, Math.max(1.4, u * 0.015), Math.max(2, u * 0.026), '#8edcffcc', 0, '#2a79a8', 0.6)
  }
  c.restore()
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
    if (s.phase === 'spray' && level.bidet) {
      const bCfg = level.bidet
      const k = g.time - bCfg.first - s.n * bCfg.period
      const sp = Math.max(0, k - bCfg.warn)
      const head = g.motion ? clamp01(sp / 0.13) : 1
      const tailFade = clamp01((bCfg.lasts - sp) / 0.12)
      const { hx, hy } = bidetHeadPos(m, g, s)
      const headAng = -Math.PI * 0.78
      const rHead = Math.max(6, NOZZLE.r * m.sy)
      const x0 = hx + Math.cos(headAng) * rHead * 0.78
      const y0 = hy + Math.sin(headAng) * rHead * 0.78

      // Check whether the jet connects with him or overshoots past his ducked head
      const hitHim = !!(g.firing || g.time < g.soaked || g.nozzle?.hit)
      const x2 = hitHim ? X(ORIGIN.x + 0.06) : X(ORIGIN.x - 1.15)
      const y2 = hitHim ? Y(1.48) : Y(0.05)
      const cx = hitHim ? (x0 + x2) * 0.5 - u * 0.08 : X(ORIGIN.x + 0.55)
      const cy = hitHim ? Math.min(y0, y2) - u * 0.76 : Y(2.92)

      const bez = (p) => {
        const q = 1 - p
        return [q * q * x0 + 2 * q * p * cx + p * p * x2, q * q * y0 + 2 * q * p * cy + p * p * y2]
      }
      const dbez = (p) => [2 * (1 - p) * (cx - x0) + 2 * p * (x2 - cx), 2 * (1 - p) * (cy - y0) + 2 * p * (y2 - cy)]

      const N = 26
      const pts = []
      const nrm = []
      const rad = []
      const wScale = 0.35 + 0.65 * tailFade
      for (let i = 0; i <= N; i++) {
        const p = (i / N) * head
        const [px, py] = bez(p)
        const [vx, vy] = dbez(p)
        const mag = Math.hypot(vx, vy) || 1
        pts.push([px, py])
        nrm.push([-vy / mag, vx / mag])
        // Tight pressurized neck widens with aerodynamic breakup & rapid Rayleigh surface wave
        const wave = g.motion ? 1 + 0.14 * Math.sin(p * 26 - t * 48) + 0.08 * Math.sin(p * 41 - t * 62) : 1 + 0.09 * Math.sin(p * 26)
        const base = u * (0.015 + 0.03 * Math.pow(p, 0.78)) * wave * wScale
        rad.push(Math.max(1.2, base))
      }

      const ribbon = (mult, fill, strokeColor = null, lw = 0) => {
        c.beginPath()
        for (let i = 0; i <= N; i++) {
          const x = pts[i][0] + nrm[i][0] * rad[i] * mult
          const y = pts[i][1] + nrm[i][1] * rad[i] * mult
          if (i === 0) c.moveTo(x, y)
          else c.lineTo(x, y)
        }
        for (let i = N; i >= 0; i--) {
          const x = pts[i][0] - nrm[i][0] * rad[i] * mult
          const y = pts[i][1] - nrm[i][1] * rad[i] * mult
          c.lineTo(x, y)
        }
        c.closePath()
        c.fillStyle = fill
        c.fill()
        if (strokeColor && lw > 0) {
          c.strokeStyle = strokeColor
          c.lineWidth = lw
          c.stroke()
        }
      }

      c.save()
      c.globalAlpha = tailFade
      // 1. Soft aerated mist envelope
      ribbon(1.75, 'rgba(155, 224, 255, 0.24)')
      // 2. Translucent water body with delicate edge refraction
      ribbon(1.0, 'rgba(72, 184, 240, 0.58)', 'rgba(24, 102, 152, 0.36)', Math.max(0.8, u * 0.009))
      // 3. Pressurized white-cyan core
      ribbon(0.54, 'rgba(222, 248, 255, 0.84)')
      // 4. High-speed traveling white specular glint streaks
      c.lineCap = 'round'
      for (let i = 0; i < 6; i++) {
        const s0 = g.motion ? frac(t * 5.8 + i * 0.19) * head : (0.1 + i * 0.15) * head
        const s1 = Math.min(head, s0 + 0.09)
        if (s1 <= s0 + 0.01) continue
        const [ax, ay] = bez(s0),
          [bxp, byp] = bez(s1)
        const [vx, vy] = dbez((s0 + s1) * 0.5)
        const mag = Math.hypot(vx, vy) || 1
        const off = u * 0.006
        c.beginPath()
        c.moveTo(ax - (vy / mag) * off, ay + (vx / mag) * off)
        c.lineTo(bxp - (vy / mag) * off, byp + (vx / mag) * off)
        c.strokeStyle = 'rgba(255, 255, 255, 0.9)'
        c.lineWidth = Math.max(1.1, u * 0.013)
        c.stroke()
      }

      // 5. Detaching spray droplets & mist peeling off the jet with gravity
      for (let i = 0; i < 16; i++) {
        const p = clamp01((frac(i * 0.371) * 0.82 + 0.08) * head)
        const [px, py] = bez(p)
        const [vx, vy] = dbez(p)
        const ang = Math.atan2(vy, vx)
        const age = g.motion ? frac(t * (3.5 + (i % 3) * 0.8) + i * 0.27) : 0.45
        const side = i % 2 ? 1 : -1
        const spread = side * u * (0.04 + age * (0.08 + 0.09 * p))
        const dropY = age * age * u * 0.18
        const dx = px - Math.sin(ang) * spread
        const dy = py + Math.cos(ang) * spread + dropY
        const a = (1 - age) * (0.45 + 0.4 * (i % 2))
        c.fillStyle = i % 3 === 0 ? `rgba(235, 250, 255, ${a.toFixed(2)})` : `rgba(110, 208, 248, ${a.toFixed(2)})`
        c.beginPath()
        c.ellipse(dx, dy, Math.max(1.5, u * (0.02 + 0.016 * (i % 2)) * (1 - age * 0.4)), Math.max(1, u * 0.012), ang, 0, Math.PI * 2)
        c.fill()
      }

      // 6. Dynamic impact splash crown + radial spray droplets
      if (head >= 0.92) {
        const ringAlpha = 0.72 * tailFade
        if (hitHim) {
          // Foamy burst crown on upper chest/face
          for (let i = 0; i < 8; i++) {
            const a = -Math.PI * 0.95 + (i / 7) * Math.PI * 1.1 + (g.motion ? Math.sin(t * 24 + i) * 0.12 : 0)
            const len = u * (0.14 + (i % 3) * 0.065) * (g.motion ? 0.85 + 0.22 * Math.sin(t * 30 + i * 1.9) : 1)
            c.beginPath()
            c.moveTo(x2, y2)
            c.lineTo(x2 + Math.cos(a) * len, y2 + Math.sin(a) * len)
            c.strokeStyle = i % 2 ? `rgba(226, 248, 255, ${ringAlpha.toFixed(2)})` : `rgba(98, 204, 248, ${(ringAlpha * 0.85).toFixed(2)})`
            c.lineWidth = Math.max(1.6, u * 0.022)
            c.stroke()
          }
          // Soft translucent mist puff right at impact
          c.fillStyle = `rgba(218, 246, 255, ${(0.34 * tailFade).toFixed(2)})`
          c.beginPath()
          c.arc(x2 + u * 0.02, y2, u * 0.14, 0, Math.PI * 2)
          c.fill()
          // 14 radial splashing droplets falling with gravity toward the floor
          for (let i = 0; i < 14; i++) {
            const p = g.motion ? frac(t * (2.2 + (i % 4) * 0.35) + i * 0.17) : 0.4 + (i % 3) * 0.2
            const ang = -Math.PI * 0.98 + frac(Math.sin(i * 31.7) * 91.3) * Math.PI * 1.45
            const spd = u * (0.34 + (i % 4) * 0.14)
            const sx = x2 + Math.cos(ang) * spd * p
            const sy = Math.min(Y(0.02), y2 + Math.sin(ang) * spd * p + p * p * u * 1.25)
            const alpha = (1 - p) * 0.82 * tailFade
            c.fillStyle = i % 2 ? `rgba(228, 249, 255, ${alpha.toFixed(2)})` : `rgba(88, 196, 244, ${alpha.toFixed(2)})`
            c.beginPath()
            c.ellipse(sx, sy, Math.max(1.3, u * 0.022 * (1 - p * 0.35)), Math.max(1.1, u * 0.015), ang + p * 0.9, 0, Math.PI * 2)
            c.fill()
          }
          // Faint wet puddle splash ring beneath his shoes
          b.oval(X(ORIGIN.x), Y(0) + u * 0.015, u * 0.42, u * 0.055, `rgba(128, 214, 248, ${(0.28 * tailFade).toFixed(2)})`, 0, `rgba(218, 246, 255, ${(0.4 * tailFade).toFixed(2)})`, 1.2)
        } else {
          // Dodged! Floor splash ring + rebounding water beads where the jet hits behind him
          b.oval(x2, Y(0.01), u * 0.24, u * 0.042, `rgba(130, 216, 250, ${(0.34 * tailFade).toFixed(2)})`, 0, `rgba(225, 248, 255, ${(0.65 * tailFade).toFixed(2)})`, 1.4)
          for (let i = 0; i < 8; i++) {
            const p = g.motion ? frac(t * 2.8 + i * 0.21) : 0.42
            const ang = -Math.PI * 0.9 + (i / 7) * Math.PI * 0.8
            const spd = u * (0.22 + (i % 3) * 0.08)
            const dx = x2 + Math.cos(ang) * spd * p
            const dy = y2 + Math.sin(ang) * spd * p + p * p * u * 0.65
            c.fillStyle = `rgba(220, 246, 255, ${((1 - p) * 0.8 * tailFade).toFixed(2)})`
            c.beginPath()
            c.arc(dx, dy, Math.max(1.2, u * 0.018 * (1 - p * 0.4)), 0, Math.PI * 2)
            c.fill()
          }
        }
      }
      c.restore()
    }
    // Glistening water beads dripping off him while soaked (even after the jet stops)
    if (g.time < g.soaked) {
      const left = clamp01((g.soaked - g.time) / 1.3)
      c.save()
      for (let i = 0; i < 8; i++) {
        const p = g.motion ? frac(g.time * (1.1 + (i % 3) * 0.25) + i * 0.23) : 0.45
        const ox = ORIGIN.x + (frac(Math.sin(i * 17.3) * 53.7) - 0.5) * 0.44
        const oy = 1.62 - p * 1.15 - (i % 3) * 0.14
        const alpha = left * (1 - p * 0.65) * 0.85
        c.fillStyle = `rgba(170, 232, 255, ${alpha.toFixed(2)})`
        c.beginPath()
        c.ellipse(X(ox), Y(oy), Math.max(1.3, u * 0.015), Math.max(2, u * 0.028), 0, 0, Math.PI * 2)
        c.fill()
      }
      c.restore()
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
