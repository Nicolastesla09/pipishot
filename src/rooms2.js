// Code-painted backdrops: rooms 10-19 below, plus the shared compositor for every code-painted
// room (4-39). Everything here is drawn once into the static backdrop
// layer (zero per-frame cost). Each room paints its wall into an offscreen canvas first, so the same
// bitmap can be mirrored into the floor as a soft reflection; all sizes derive from the wall height S
// and a unit u (= min(S, 0.55 w)) so the same art reads in landscape and in tall portrait framing.
import { brushes, prng } from './paint.js'
import { additionalRooms } from './office-and-rooms.js'
import { EARLY_ROOMS } from './rooms1.js'
import { HOME_ROOMS } from './rooms3.js'
import { occlude, grain, mottle, masonry, block, cylinder, shade, pool } from './materials.js'
import { ROOM_DETAIL, subwayPlan } from './roomdetail.js'

const TAU = Math.PI * 2
const al = (col, a) => col + Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0')
const pick = (rnd, list) => list[Math.floor(rnd() * list.length) % list.length]
const rr = (rnd, a, b) => a + (b - a) * rnd()

function glow(b, x, y, r, col, a = 1) {
  const { c } = b
  c.fillStyle = b.radial(x, y, 0, x, y, r, al(col, a), al(col, a * 0.4), al(col, 0))
  c.fillRect(x - r, y - r, r * 2, r * 2)
}
// Soft light cone: from (x0,y0) with half-width h0 to (x1,y1) with half-width h1.
function beam(b, x0, y0, x1, y1, h0, h1, col, a) {
  const { c } = b
  const dx = x1 - x0,
    dy = y1 - y0,
    l = Math.hypot(dx, dy) || 1,
    nx = -dy / l,
    ny = dx / l
  // Three nested cones feather the edges so the shaft has no hard outline.
  for (const k of [1, 0.68, 0.38]) {
    const a0 = h0 * k,
      a1 = h1 * k
    c.beginPath()
    c.moveTo(x0 + nx * a0, y0 + ny * a0)
    c.lineTo(x1 + nx * a1, y1 + ny * a1)
    c.lineTo(x1 - nx * a1, y1 - ny * a1)
    c.lineTo(x0 - nx * a0, y0 - ny * a0)
    c.closePath()
    c.fillStyle = b.linear(x0, y0, x1, y1, al(col, a * 0.42), al(col, a * 0.16), al(col, 0))
    c.fill()
  }
}
function speckle(c, rnd, x, y, w, h, n, cols, size = 1.2) {
  for (let i = 0; i < n; i++) {
    c.fillStyle = cols[i % cols.length]
    c.fillRect(x + rnd() * w, y + rnd() * h, size, size)
  }
}
function starfield(c, rnd, w, h, n, maxAlpha = 0.9) {
  for (let i = 0; i < n; i++) {
    const big = rnd() > 0.93
    const a = (0.25 + rnd() * 0.75) * maxAlpha
    c.fillStyle = `rgba(${220 + ((rnd() * 35) | 0)},${225 + ((rnd() * 30) | 0)},255,${a.toFixed(2)})`
    const s = big ? 1.8 : rnd() > 0.6 ? 1.2 : 0.8
    c.fillRect(rnd() * w, rnd() * h, s, s)
    if (big) {
      c.fillStyle = `rgba(255,255,255,${(a * 0.18).toFixed(2)})`
      const gx = rnd() * w,
        gy = rnd() * h
      c.fillRect(gx - 3, gy, 7, 0.6)
    }
  }
}
// Perspective floor lines: rows bunch up at the wall, columns fan out from a vanishing point.
function floorGrid(c, w, h, S, rows, cols, pitch, vx, color, lw = 1, power = 1.7, top = 0.3) {
  c.save()
  c.strokeStyle = color
  c.lineWidth = lw
  c.beginPath()
  for (let i = 1; i <= rows; i++) {
    const y = S + (h - S) * Math.pow(i / rows, power)
    c.moveTo(0, y)
    c.lineTo(w, y)
  }
  for (let k = -cols; k <= cols; k++) {
    c.moveTo(vx + k * pitch * top, S)
    c.lineTo(vx + k * pitch, h)
  }
  c.stroke()
  c.restore()
}
// Cylinder shading for pipes and poles (horizontal pipe: vertical gradient).
const tube = (b, x0, y0, x1, y1, ...cols) => b.linear(x0, y0, x1, y1, ...cols)

// ---------------------------------------------------------------------------------------------
// 10  Circus Big Top
function circusWall(b, w, S, u, rnd) {
  const { c, fill, box } = b
  const ax = w / 2,
    ay = -S * 1.3
  const n = Math.max(18, 2 * Math.round(w / (u * 0.34)))
  const x0 = -w * 0.5,
    x1 = w * 1.5,
    step = (x1 - x0) / n
  for (let i = 0; i < n; i++) {
    const xa = x0 + i * step,
      xb = xa + step
    c.beginPath()
    c.moveTo(ax, ay)
    c.lineTo(xa, S)
    c.lineTo(xb, S)
    c.closePath()
    c.fillStyle = i % 2 ? '#c4b498' : '#843034'
    c.fill()
    c.fillStyle = b.linear(xa, 0, xb, 0, '#00000040', '#00000000', '#ffffff1c')
    c.fill()
  }
  mottle(b, rnd, 0, 0, w, S * 0.5, Math.round(w / 9), 12, u * 0.2, ['#2a1408', '#f0e0c0'], 0.16)
  grain(c, 0, 0, w, S * 0.5, 0.22, 1.5)
  c.strokeStyle = '#2a120c55'
  c.lineWidth = 1.2
  c.beginPath()
  for (let i = 0; i <= n; i++) {
    c.moveTo(ax, ay)
    c.lineTo(x0 + i * step, S)
  }
  c.stroke()
  // Canvas lit from the ring below, dark up in the peak.
  c.fillStyle = b.linear(0, 0, 0, S, '#12040acc', '#12040a66', '#12040a00', '#ffcc7a22')
  c.fillRect(0, 0, w, S)
  glow(b, w * 0.5, S * 0.7, Math.max(w * 0.55, S), '#ffd590', 0.3)
  // Seating stands in four tiers.
  const top = S * 0.45,
    tier = S * 0.1,
    tiers = 4
  c.fillStyle = b.linear(0, top - 6, 0, top + tier * tiers, '#2b0c14', '#14050b')
  c.fillRect(0, top - 6, w, tier * tiers + 8)
  const skin = ['#a88064', '#8c6448', '#644430', '#b49078']
  const shirt = ['#3c4c68', '#80703c', '#3c5c4c', '#6c3c4c', '#4c4060', '#8c8880', '#7c4830', '#2c2c34', '#2c2c34']
  for (let t = 0; t < tiers; t++) {
    const y = top + t * tier,
      sp = tier * 0.66
    for (let x = (t % 2) * sp * 0.5 + 4; x < w; x += sp) {
      if (rnd() < 0.08) continue
      const jx = x + rnd() * 5
      const lift = rnd() * tier * 0.12
      c.fillStyle = pick(rnd, shirt)
      c.beginPath()
      c.roundRect(jx - tier * 0.26, y + tier * 0.36 - lift, tier * 0.52, tier * 0.5 + lift, tier * 0.22)
      c.fill()
      c.fillStyle = pick(rnd, skin)
      c.beginPath()
      c.arc(jx, y + tier * 0.25 - lift, tier * 0.14, 0, TAU)
      c.fill()
    }
    c.fillStyle = b.linear(0, y + tier * 0.55, 0, y + tier, '#80182233', '#7a1620', '#3c0a12')
    c.fillRect(0, y + tier * 0.58, w, tier * 0.42 + 0.5)
    c.fillStyle = '#ffd89a40'
    c.fillRect(0, y + tier * 0.58, w, 1.2)
  }
  c.fillStyle = b.linear(0, top, 0, top + tier * tiers, '#0000004a', '#00000010', '#00000038')
  c.fillRect(0, top, w, tier * tiers)
  // Distance haze over the crowd: smoky light, low contrast.
  c.fillStyle = '#4a2c2670'
  c.fillRect(0, top - 6, w, tier * tiers + 6)
  mottle(b, rnd, 0, top, w, tier * tiers, Math.round(w / 26), 16, u * 0.2, ['#140808', '#e0b080'], 0.2)
  // Performers' entrance: gold arch, velvet curtain drawn aside.
  const cx = w * 0.5,
    aw = Math.max(u * 0.44, 90),
    ah = S * 0.62,
    base = S * 0.9
  c.save()
  c.beginPath()
  c.moveTo(cx - aw / 2, base)
  c.lineTo(cx - aw / 2, base - ah + aw / 2)
  c.arc(cx, base - ah + aw / 2, aw / 2, Math.PI, 0)
  c.lineTo(cx + aw / 2, base)
  c.closePath()
  c.fillStyle = b.linear(0, base - ah, 0, base, '#07020a', '#1c0714', '#34101c')
  c.fill()
  c.clip()
  glow(b, cx, base - ah * 0.2, aw * 0.9, '#ff9a5a', 0.28)
  for (const side of [-1, 1]) {
    const edge = cx + side * aw * 0.5,
      inner = cx + side * aw * 0.16
    c.beginPath()
    c.moveTo(edge, base - ah - 4)
    c.quadraticCurveTo(inner + side * aw * 0.1, base - ah * 0.55, inner, base)
    c.lineTo(edge, base)
    c.closePath()
    c.fillStyle = b.linear(Math.min(edge, inner), 0, Math.max(edge, inner), 0, '#6c0e1c', '#b0182c', '#5a0a16', '#a01428')
    c.fill()
    c.strokeStyle = '#00000044'
    c.lineWidth = 1
    c.beginPath()
    for (let k = 1; k < 6; k++) {
      const fx = edge + (inner - edge) * (k / 6)
      c.moveTo(fx, base - ah * (0.9 - 0.05 * k))
      c.lineTo(fx + (inner - edge) * 0.02, base)
    }
    c.stroke()
  }
  c.restore()
  c.strokeStyle = '#a8884c'
  c.lineWidth = 3.5
  c.beginPath()
  c.moveTo(cx - aw / 2, base)
  c.lineTo(cx - aw / 2, base - ah + aw / 2)
  c.arc(cx, base - ah + aw / 2, aw / 2, Math.PI, 0)
  c.lineTo(cx + aw / 2, base)
  c.stroke()
  c.strokeStyle = '#fff2b866'
  c.lineWidth = 1
  c.stroke()
  // Strings of warm circus bulbs across the top.
  for (const [sag, off] of [[0.55, 0.16], [0.62, 0.26]]) {
    const y0 = S * off,
      ym = S * sag
    c.strokeStyle = '#2a1a14'
    c.lineWidth = 1.4
    c.beginPath()
    c.moveTo(-10, y0)
    c.quadraticCurveTo(w * 0.5, ym * 2 - y0, w + 10, y0)
    c.stroke()
    const bulbs = Math.round(w / 26)
    for (let i = 1; i < bulbs; i++) {
      const t = i / bulbs
      const x = w * t,
        y = (1 - t) * (1 - t) * y0 + 2 * t * (1 - t) * (ym * 2 - y0) + t * t * y0
      glow(b, x, y + 4, 10, '#ffc878', 0.34)
      c.fillStyle = '#fff6c8'
      c.beginPath()
      c.arc(x, y + 3, 1.6, 0, TAU)
      c.fill()
    }
  }
  // Striped ring curb.
  const ch = S * 0.1,
    cw = Math.max(14, u * 0.085)
  for (let x = 0, i = 0; x < w; x += cw, i++) {
    c.fillStyle = i % 2 ? '#b8ac94' : '#80282e'
    c.fillRect(x, S - ch, cw + 0.5, ch)
  }
  c.fillStyle = b.linear(0, S - ch, 0, S, '#ffffff44', '#00000000', '#00000066')
  c.fillRect(0, S - ch, w, ch)
  c.fillStyle = '#c0a46c'
  c.fillRect(0, S - ch - 2, w, 2.5)
  mottle(b, rnd, 0, S - ch, w, ch, Math.round(w / 14), 4, ch, ['#1c0c04'], 0.3)
  grain(c, 0, S - ch, w, ch, 0.22)
  c.fillStyle = '#00000044'
  c.fillRect(0, S - ch - 5, w, 3)
  // Two crossing spotlights.
  c.save()
  c.globalCompositeOperation = 'lighter'
  beam(b, w * 0.12, -S * 0.06, w * 0.58, S, 3, u * 0.3, '#fff0b8', 0.1)
  beam(b, w * 0.88, -S * 0.06, w * 0.36, S, 3, u * 0.3, '#bfe4ff', 0.08)
  glow(b, w * 0.2, S * 0.3, u * 0.7, '#fff0b8', 0.14)
  glow(b, w * 0.8, S * 0.3, u * 0.7, '#bfe4ff', 0.12)
  c.restore()
}
function circusFloor(b, w, h, S, F, u, rnd, mid) {
  const { c } = b
  c.fillStyle = b.linear(0, S, 0, h, '#9c7c5a', '#806244', '#584029', '#322416')
  c.fillRect(0, S, w, h - S)
  mid()
  speckle(c, rnd, 0, S, w, h - S, Math.min(2600, w * 2), ['#00000022', '#ffe9b822', '#7a53301f'], 1.5)
  // Painted ring edge and a soft dust haze.
  c.strokeStyle = '#fff1d044'
  c.lineWidth = 2
  c.beginPath()
  c.ellipse(w * 0.5, S + (h - S) * 1.25, w * 0.62, (h - S) * 0.95, 0, Math.PI * 1.05, Math.PI * 1.95)
  c.stroke()
  c.save()
  c.globalCompositeOperation = 'lighter'
  glow(b, w * 0.58, S + (F - S) * 0.6, u * 1.1, '#fff0c8', 0.16)
  glow(b, w * 0.36, S + (F - S) * 0.6, u * 0.8, '#bfe4ff', 0.18)
  c.restore()
}

// ---------------------------------------------------------------------------------------------
// 11  Rooftop at Night
function rooftopWall(b, w, S, u, rnd) {
  const { c } = b
  c.fillStyle = b.linear(0, 0, 0, S, '#050a1e', '#0f1b3d', '#2a3568', '#6a4f86', '#d98f84')
  c.fillRect(0, 0, w, S)
  starfield(c, rnd, w, S * 0.62, Math.round(w * 0.16))
  // Crescent moon.
  const mx = w * 0.3,
    my = S * 0.2,
    mr = u * 0.07
  glow(b, mx, my, mr * 6, '#cfe0ff', 0.3)
  c.save()
  c.beginPath()
  c.arc(mx, my, mr, 0, TAU)
  c.clip()
  c.beginPath()
  c.rect(mx - mr * 2, my - mr * 2, mr * 4, mr * 4)
  c.arc(mx + mr * 0.45, my - mr * 0.1, mr * 0.92, 0, TAU)
  c.fillStyle = '#f3f6ff'
  c.fill('evenodd')
  c.restore()
  // Skyline in three layers; far ones are hazier.
  const layers = [
    { y: S * 0.62, hMin: 0.12, hMax: 0.34, wMin: 0.035, wMax: 0.07, body: '#3a3f78', lit: 0.18, win: '#ffd9a0', haze: 0.34 },
    { y: S * 0.78, hMin: 0.1, hMax: 0.42, wMin: 0.04, wMax: 0.08, body: '#222b58', lit: 0.3, win: '#ffd98a', haze: 0.18 },
    { y: S * 0.86, hMin: 0.08, hMax: 0.28, wMin: 0.05, wMax: 0.1, body: '#121a3a', lit: 0.42, win: '#ffe2a0', haze: 0 },
  ]
  const wmul = Math.max(1, (S * 1.5) / w)
  layers.forEach((L, li) => {
    for (let x = -10; x < w; ) {
      const bw = Math.max(18, w * rr(rnd, L.wMin, L.wMax) * (w > S * 1.6 ? 1 : wmul * 0.8))
      const bh = S * rr(rnd, L.hMin, L.hMax)
      const by = L.y - bh
      c.fillStyle = b.linear(0, by, 0, L.y, L.body, al(L.body, 0.92))
      c.fillRect(x, by, bw, bh + S - L.y)
      c.fillStyle = '#ffffff10'
      c.fillRect(x, by, 1.3, bh)
      if (rnd() > 0.55) {
        c.fillStyle = L.body
        c.fillRect(x + bw * 0.3, by - bh * 0.16, bw * 0.4, bh * 0.16)
        c.fillRect(x + bw * 0.48, by - bh * 0.34, 1.6, bh * 0.2)
      }
      if (li === 2 && rnd() > 0.55) {
        // Rooftop water tank on stilts.
        const tw = Math.min(bw * 0.6, u * 0.1),
          tx = x + bw * 0.5 - tw / 2,
          th = tw * 1.15
        c.fillStyle = '#0a1128'
        c.fillRect(tx + 2, by - th * 0.35, 2, th * 0.35)
        c.fillRect(tx + tw - 4, by - th * 0.35, 2, th * 0.35)
        c.fillStyle = b.linear(tx, 0, tx + tw, 0, '#0b1230', '#2a3566', '#0b1230')
        c.fillRect(tx, by - th * 0.35 - th * 0.8, tw, th * 0.8)
        c.beginPath()
        c.moveTo(tx - 1, by - th * 0.35 - th * 0.8)
        c.lineTo(tx + tw / 2, by - th * 0.35 - th * 1.1)
        c.lineTo(tx + tw + 1, by - th * 0.35 - th * 0.8)
        c.fill()
      }
      const ws = Math.max(5, u * 0.024)
      for (let wy = by + ws * 1.2; wy < L.y - ws; wy += ws * 1.7) {
        for (let wx = x + ws * 0.8; wx < x + bw - ws; wx += ws * 1.5) {
          if (rnd() < L.lit) {
            c.fillStyle = rnd() > 0.82 ? '#9fe0ff' : L.win
            c.globalAlpha = 0.45 + rnd() * 0.5
            c.fillRect(wx, wy, ws * 0.62, ws * 0.8)
          }
        }
      }
      c.globalAlpha = 1
      x += bw + rr(rnd, 0, bw * 0.18)
    }
    if (L.haze) {
      c.fillStyle = b.linear(0, L.y - S * 0.34, 0, L.y, '#c070a000', al('#d08090', L.haze))
      c.fillRect(0, L.y - S * 0.34, w, S * 0.34)
    }
  })
  // Aviation beacons and neon spill.
  for (const [fx, col] of [[0.18, '#ff3a3a'], [0.64, '#ff3a3a'], [0.9, '#ff3a3a']]) {
    const bx = w * fx,
      by = S * (0.34 + 0.2 * rnd())
    glow(b, bx, by, u * 0.07, col, 0.7)
    c.fillStyle = '#ffd0d0'
    c.fillRect(bx - 1.2, by - 1.2, 2.4, 2.4)
  }
  c.save()
  c.globalCompositeOperation = 'lighter'
  glow(b, w * 0.78, S * 0.72, u * 0.6, '#ff3ea5', 0.12)
  glow(b, w * 0.4, S * 0.78, u * 0.55, '#33e0ff', 0.12)
  c.restore()
  // Concrete parapet with a steel railing.
  const py = S - S * 0.2
  c.fillStyle = b.linear(0, py, 0, S, '#59627e', '#3a425c', '#232a40')
  c.fillRect(0, py, w, S - py)
  c.fillStyle = '#9aa6c4'
  c.fillRect(0, py - 3, w, 3.5)
  c.fillStyle = '#00000050'
  c.fillRect(0, py + 3.5, w, 3)
  c.strokeStyle = '#1a2036'
  c.lineWidth = 1
  c.beginPath()
  for (let x = u * 0.2; x < w; x += u * 0.2) {
    c.moveTo(x, py)
    c.lineTo(x, S)
  }
  c.stroke()
  const ry = py - S * 0.12
  c.fillStyle = '#b6c4e0aa'
  c.fillRect(0, ry, w, 2.2)
  c.fillRect(0, ry + S * 0.06, w, 1.6)
  c.fillStyle = '#8c9abc99'
  for (let x = u * 0.1; x < w; x += u * 0.2) c.fillRect(x - 1, ry, 2.2, py - ry)
}
function rooftopFloor(b, w, h, S, F, u, rnd, mid) {
  const { c } = b
  c.fillStyle = b.linear(0, S, 0, h, '#3b4360', '#272d46', '#151a2c')
  c.fillRect(0, S, w, h - S)
  mid()
  speckle(c, rnd, 0, S, w, h - S, Math.min(2200, w * 1.6), ['#ffffff10', '#00000022', '#8a94b814'], 1.4)
  floorGrid(c, w, h, S, 5, 7, w * 0.19, w * 0.5, '#0a0e1c88', 1.6)
  floorGrid(c, w, h, S, 5, 7, w * 0.19, w * 0.5, '#ffffff0b', 1, 1.7, 0.3)
  // Wet patches that catch the city lights.
  c.save()
  c.globalCompositeOperation = 'lighter'
  for (const [fx, fy, col, a] of [[0.24, 0.5, '#33e0ff', 0.16], [0.62, 0.62, '#ff3ea5', 0.15], [0.84, 0.42, '#ffd98a', 0.14]]) {
    c.save()
    c.translate(w * fx, S + (F - S) * fy)
    c.scale(1, 0.22)
    glow(b, 0, 0, u * 0.7, col, a)
    c.restore()
  }
  c.restore()
}

// ---------------------------------------------------------------------------------------------
// 12  Subway Station
// The train waiting in the tunnel, seen head on: its wheels sit on the rails at `y`, where half their
// gauge is `g`; `room` is the height free above the rails.
function subwayFront(b, x, y, g, room, bot, reach) {
  const { c } = b
  const hw = Math.min(g * 1.28, room / 2.25),
    H = hw * 2.1,
    top = y - H,
    base = y - H * 0.16
  const box = (bx, by, bw, bh, r, fill) => {
    c.fillStyle = fill
    c.beginPath()
    c.roundRect(bx, by, bw, bh, r)
    c.fill()
  }
  c.fillStyle = '#000000a0'
  c.beginPath()
  c.ellipse(x, y + 1, hw * 1.2, hw * 0.13, 0, 0, TAU)
  c.fill()
  // Wheels on the rails, the bogie between them, the dark underframe and the coupler.
  for (const s of [-1, 1]) {
    box(x + s * g - hw * 0.09, y - H * 0.14, hw * 0.18, H * 0.14, hw * 0.06, '#4a5462')
    box(x + s * g - hw * 0.09, y - H * 0.14, hw * 0.06, H * 0.14, 1, '#8a96a6')
  }
  box(x - g * 1.04, y - H * 0.1, g * 2.08, H * 0.04, 2, '#2e3743')
  box(x - hw * 0.84, base - 2, hw * 1.68, H * 0.075, 3, '#232b36')
  box(x - hw * 0.13, base + H * 0.02, hw * 0.26, H * 0.075, 2, '#5a6573')
  box(x - hw * 0.06, base + H * 0.04, hw * 0.12, H * 0.035, 1, '#12171e')
  // Body under a rounded roof.
  const r = [hw * 0.55, hw * 0.55, hw * 0.12, hw * 0.12]
  box(x - hw, top, hw * 2, base - top, r, b.linear(x - hw, 0, x + hw, 0, '#4e0a12', '#9c1f2c', '#aa2532', '#8a1824', '#46080f'))
  c.save()
  c.clip()
  c.fillStyle = b.linear(0, top, 0, top + H * 0.1, '#8d98a2', '#4a535d')
  c.fillRect(x - hw, top, hw * 2, H * 0.085)
  c.fillStyle = '#c9bfae'
  c.fillRect(x - hw, top + H * 0.58, hw * 2, H * 0.075)
  c.fillStyle = '#00000050'
  c.fillRect(x - hw, base - H * 0.05, hw * 2, H * 0.05)
  c.restore()
  // Destination sign: a line number and a row of lamps.
  box(x - hw * 0.5, top + H * 0.105, hw, H * 0.085, 3, '#0a0d12')
  const sy = top + H * 0.148
  c.fillStyle = '#d9a93a'
  c.beginPath()
  c.arc(x - hw * 0.34, sy, H * 0.028, 0, TAU)
  for (let i = 0; i < 5; i++) c.rect(x - hw * 0.14 + i * hw * 0.11, sy - 1.2, 2.4, 2.4)
  c.fill()
  // Windscreen with a slanting reflection.
  const wy = top + H * 0.23,
    wh = H * 0.31
  box(x - hw * 0.8, wy, hw * 1.6, wh, hw * 0.14, b.linear(0, wy, 0, wy + wh, '#070d16', '#15263a'))
  c.save()
  c.clip()
  c.fillStyle = '#bcd8ff24'
  for (const [from, wide] of [[-0.55, 0.22], [-0.24, 0.07], [0.3, 0.16]]) {
    c.beginPath()
    c.moveTo(x + hw * from, wy + wh)
    c.lineTo(x + hw * (from + wide), wy + wh)
    c.lineTo(x + hw * (from + wide + 0.34), wy)
    c.lineTo(x + hw * (from + 0.34), wy)
    c.fill()
  }
  c.restore()
  // The middle door.
  c.strokeStyle = '#2a0408'
  c.lineWidth = 1.2
  c.strokeRect(x - hw * 0.26, wy + wh + 3, hw * 0.52, base - wy - wh - H * 0.05)
  c.beginPath()
  c.moveTo(x, wy)
  c.lineTo(x, base - H * 0.02)
  c.stroke()
  // Headlights and their beams along the rails.
  const ly = top + H * 0.735
  c.save()
  c.globalCompositeOperation = 'lighter'
  for (const s of [-1, 1]) beam(b, x + s * hw * 0.64, ly, x + s * reach, bot, hw * 0.08, hw * 0.3, '#ffe6a8', 0.11)
  c.restore()
  for (const s of [-1, 1]) {
    const lx = x + s * hw * 0.64
    b.oval(lx, ly, hw * 0.13, hw * 0.13, '#1a1014')
    b.oval(lx, ly, hw * 0.085, hw * 0.085, '#ecd9a6')
    c.save()
    c.globalCompositeOperation = 'lighter'
    glow(b, lx, ly, hw * 0.3, '#ffdc90', 0.24)
    c.restore()
  }
}
function subwayWall(b, w, S, u, rnd) {
  const { c } = b
  const th = Math.max(11, S * 0.048)
  c.fillStyle = b.linear(0, 0, 0, S, '#0f7c58', '#0a6448', '#064434')
  c.fillRect(0, 0, w, S)
  // Tile mortar in running bond, plus a few off-tone tiles.
  for (let y = 0, r = 0; y < S; y += th, r++) {
    for (let x = (r % 2) * th; x < w; x += th * 2) {
      if (rnd() < 0.07) {
        c.fillStyle = rnd() > 0.5 ? '#7cffc040' : '#00201440'
        c.fillRect(x, y, th * 2, th)
      }
    }
  }
  c.strokeStyle = '#02281ccc'
  c.lineWidth = 1
  c.beginPath()
  for (let y = 0, r = 0; y < S; y += th, r++) {
    c.moveTo(0, y + 0.5)
    c.lineTo(w, y + 0.5)
    for (let x = (r % 2) * th; x < w; x += th * 2) {
      c.moveTo(x + 0.5, y)
      c.lineTo(x + 0.5, y + th)
    }
  }
  c.stroke()
  // Dark green dado and the line-colour stripe.
  const dado = S * 0.72
  c.fillStyle = b.linear(0, dado, 0, S, '#a86c0c', '#5c3404')
  c.fillRect(0, dado, w, S - dado)
  c.strokeStyle = '#5c3400aa'
  c.beginPath()
  for (let y = dado; y < S; y += th) {
    c.moveTo(0, y + 0.5)
    c.lineTo(w, y + 0.5)
  }
  c.stroke()
  c.fillStyle = '#ffe27a2c'
  for (let x = 0; x < w; x += th * 3) c.fillRect(x + 3, dado + 3, th * 1.4, S - dado - 6)
  c.fillStyle = '#ffc81c'
  c.fillRect(0, dado - th * 1.1, w, th * 0.75)
  c.fillStyle = '#ffffff55'
  c.fillRect(0, dado - th * 1.1, w, 1.6)
  c.fillStyle = '#4c2c00'
  c.fillRect(0, dado - th * 0.35, w, 2)
  // Tunnel mouth: a track bed with a train standing in it.
  const { tx, tw, top, cols, colW, free } = subwayPlan(w, S, u),
    bot = S
  const arch = () => {
    c.beginPath()
    c.moveTo(tx - tw / 2, bot)
    c.lineTo(tx - tw / 2, top + tw / 2)
    c.arc(tx, top + tw / 2, tw / 2, Math.PI, 0)
    c.lineTo(tx + tw / 2, bot)
  }
  c.save()
  arch()
  c.closePath()
  c.fillStyle = b.radial(tx, S * 0.62, 4, tx, S * 0.62, tw * 0.75, '#1a2c42', '#0a1220', '#03060d')
  c.fill()
  c.clip()
  // The bed runs to the vanishing point: ballast, sleepers, two rails.
  const vy = S * 0.62,
    gauge = (k) => 5 + (tw * 0.42 - 5) * k,
    at = (k) => vy + (bot - vy) * k
  const strip = (x0, y0, h0, x1, y1, h1, col) => {
    c.fillStyle = col
    c.beginPath()
    c.moveTo(x0 - h0, y0)
    c.lineTo(x0 + h0, y0)
    c.lineTo(x1 + h1, y1)
    c.lineTo(x1 - h1, y1)
    c.fill()
  }
  strip(tx, vy, 9, tx, bot, tw * 0.55, b.linear(0, vy, 0, bot, '#0a0f17', '#171c22'))
  speckle(c, rnd, tx - tw * 0.3, at(0.5), tw * 0.6, (bot - vy) * 0.5, 90, ['#ffffff14', '#00000060'], 1.6)
  for (let i = 1; i <= 11; i++) {
    const k = Math.pow(i / 11.4, 1.6),
      y = at(k),
      half = gauge(k) * 1.3,
      thick = 1 + k * (bot - vy) * 0.045
    c.fillStyle = '#48392c'
    c.fillRect(tx - half, y, half * 2, thick)
    c.fillStyle = '#ffffff28'
    c.fillRect(tx - half, y, half * 2, 1)
  }
  for (const s of [-1, 1]) {
    strip(tx + s * gauge(0), vy, 0.5, tx + s * gauge(1), bot, 3, '#5a6c84')
    strip(tx + s * gauge(0), vy, 0.2, tx + s * gauge(1) - 1, bot, 0.9, '#a8bcd4')
  }
  const stand = 0.56
  subwayFront(b, tx, at(stand), gauge(stand), at(stand) - top - 8, bot, gauge(0.96))
  c.restore()
  c.strokeStyle = '#2a3a3a'
  c.lineWidth = 7
  arch()
  c.stroke()
  c.strokeStyle = '#8fa09c'
  c.lineWidth = 1.5
  c.stroke()
  // The platform edge carries on across the mouth.
  const lip = Math.max(5, S * 0.018)
  c.fillStyle = '#00000080'
  c.fillRect(tx - tw / 2, bot - lip - 3, tw, 3)
  c.fillStyle = b.linear(0, bot - lip, 0, bot, '#8c9690', '#4c544e')
  c.fillRect(tx - tw / 2 - 4, bot - lip, tw + 8, lip)
  // Station signs and amber departure boards, on the bare wall between mouth and columns.
  for (const [x0, x1] of free) {
    const sw = Math.min(u * 0.32, x1 - x0 - 10),
      x = (x0 + x1) / 2,
      sy = S * 0.22
    if (sw < 44) continue
    c.fillStyle = '#0d2a46'
    c.beginPath()
    c.roundRect(x - sw / 2, sy, sw, S * 0.1, 3)
    c.fill()
    c.fillStyle = '#e9f2ff'
    c.fillRect(x - sw * 0.42, sy + S * 0.034, sw * 0.5, 3)
    c.fillRect(x - sw * 0.42, sy + S * 0.058, sw * 0.32, 2.2)
    c.fillStyle = '#ffb02e'
    c.beginPath()
    c.arc(x + sw * 0.3, sy + S * 0.05, Math.min(S * 0.022, sw * 0.14), 0, TAU)
    c.fill()
    c.strokeStyle = '#ffffff55'
    c.lineWidth = 1.2
    c.strokeRect(x - sw / 2 + 0.5, sy + 0.5, sw, S * 0.1)
  }
  // Tiled columns with dark glossy bases.
  for (const mid of cols) {
    const cx = mid - colW / 2
    c.fillStyle = tube(b, cx, 0, cx + colW, 0, '#0c5c44', '#5cd8a8', '#14805c', '#063428')
    c.fillRect(cx, 0, colW, S)
    c.fillStyle = '#a86408'
    c.fillRect(cx - 2, dado, colW + 4, S - dado)
    c.fillStyle = '#00000030'
    c.fillRect(cx + colW - 3, 0, 3, S)
  }
  // Ceiling fluorescents spilling light down the wall.
  const pitch = Math.max(u * 1.3, 300)
  c.save()
  c.globalCompositeOperation = 'lighter'
  for (let x = pitch * 0.25; x < w; x += pitch * 0.5) {
    beam(b, x, S * 0.02, x, S * 0.8, u * 0.06, u * 0.3, '#f4fff0', 0.16)
    c.fillStyle = '#ffffffd0'
    c.fillRect(x - u * 0.12, S * 0.012, u * 0.24, 4)
  }
  c.restore()
  c.fillStyle = b.linear(0, 0, 0, S * 0.12, '#14202055', '#14202000')
  c.fillRect(0, 0, w, S * 0.12)
}
function subwayFloor(b, w, h, S, F, u, rnd, mid) {
  const { c } = b
  c.fillStyle = b.linear(0, S, 0, h, '#3c5c4c', '#2c4438', '#1c2c24', '#101814')
  c.fillRect(0, S, w, h - S)
  mid()
  speckle(c, rnd, 0, S, w, h - S, Math.min(2800, w * 2.2), ['#00000024', '#ffffff1f', '#4a463c1c'], 1.4)
  floorGrid(c, w, h, S, 6, 9, w * 0.17, w * 0.5, '#0c1c1488', 1.4)
  // Platform-edge safety strip with tactile studs.
  const y = S + (F - S) * 0.5,
    sh = Math.max(8, S * 0.04)
  c.fillStyle = b.linear(0, y, 0, y + sh, '#f0c62e', '#d8a818')
  c.fillRect(0, y, w, sh)
  c.fillStyle = '#9a720a66'
  c.beginPath()
  for (let x = 4; x < w; x += 9) {
    c.moveTo(x + 1.6, y + sh * 0.5)
    c.arc(x, y + sh * 0.5, 1.6, 0, TAU)
  }
  c.fill()
  c.fillStyle = '#ffffff55'
  c.fillRect(0, y, w, 1.2)
  c.fillStyle = '#00000044'
  c.fillRect(0, y + sh, w, 2)
}

// ---------------------------------------------------------------------------------------------
// 13  Spaceship Lab
function spaceshipWall(b, w, S, u, rnd) {
  const { c } = b
  c.fillStyle = b.linear(0, 0, 0, S, '#1a2638', '#131c2c', '#0b121e')
  c.fillRect(0, 0, w, S)
  // Armour panels with bevels and rivets.
  const pw = Math.max(u * 0.46, 110),
    ph = S * 0.34
  const x00 = (w / 2) % pw
  for (let x = x00 - pw; x < w + pw; x += pw) {
    for (let y = 0; y < S; y += ph) {
      c.fillStyle = b.linear(x, y, x + pw, y + ph, '#2c3c56', '#1f2c44', '#17233a')
      c.beginPath()
      c.roundRect(x + 3, y + 3, pw - 6, ph - 6, 5)
      c.fill()
      c.strokeStyle = '#6b86ad66'
      c.lineWidth = 1
      c.beginPath()
      c.moveTo(x + 4, y + ph - 5)
      c.lineTo(x + 4, y + 4)
      c.lineTo(x + pw - 5, y + 4)
      c.stroke()
      c.strokeStyle = '#00000066'
      c.beginPath()
      c.moveTo(x + pw - 4, y + 5)
      c.lineTo(x + pw - 4, y + ph - 4)
      c.lineTo(x + 5, y + ph - 4)
      c.stroke()
      c.fillStyle = '#7f98bb88'
      for (const [dx, dy] of [[9, 9], [pw - 9, 9], [9, ph - 9], [pw - 9, ph - 9]]) {
        c.beginPath()
        c.arc(x + dx, y + dy, 1.5, 0, TAU)
        c.fill()
      }
      if (rnd() > 0.55) {
        c.fillStyle = '#ffffff0d'
        c.fillRect(x + 14, y + 14, pw * 0.4, 2)
        c.fillRect(x + 14, y + 20, pw * 0.25, 2)
      }
    }
  }
  // Glowing guide strip.
  const gy = S * 0.7
  c.save()
  c.globalCompositeOperation = 'lighter'
  c.fillStyle = b.linear(0, gy - 16, 0, gy + 16, '#35e0ff00', '#35e0ff40', '#35e0ff00')
  c.fillRect(0, gy - 16, w, 32)
  c.restore()
  c.fillStyle = '#baf4ff'
  c.fillRect(0, gy - 1.5, w, 3)
  c.fillStyle = '#0a1018'
  c.fillRect(0, gy + 4, w, 5)
  c.fillStyle = '#ffffff12'
  c.fillRect(0, gy + 4, w, 1)
  // Vertical conduits.
  for (const fx of [0.06, 0.2, 0.8, 0.94]) {
    const px = w * fx,
      pr = Math.max(7, u * 0.032)
    c.fillStyle = tube(b, px - pr, 0, px + pr, 0, '#0b1220', '#5a738f', '#2a3a52', '#0a101a')
    c.fillRect(px - pr, 0, pr * 2, S)
    c.fillStyle = '#10182a'
    for (const fy of [0.28, 0.58]) c.fillRect(px - pr - 3, S * fy, pr * 2 + 6, 7)
  }
  // Wall monitors.
  for (const [fx, fy, col] of [[0.3, 0.16, '#38e0ff'], [0.7, 0.16, '#58ff9a'], [0.34, 0.5, '#ff9a4a'], [0.66, 0.5, '#38e0ff']]) {
    const mw = u * 0.2,
      mh = S * 0.13,
      mx = w * fx - mw / 2,
      my = S * fy
    // The porthole sits mid-wall: skip any monitor that would overlap it.
    if (Math.abs(w * fx - w * 0.5) < Math.min(S * 0.27, w * 0.24) * 1.1 + mw / 2 && my < S * 0.36 + Math.min(S * 0.27, w * 0.24) * 1.1) continue
    c.fillStyle = '#05080f'
    c.beginPath()
    c.roundRect(mx - 3, my - 3, mw + 6, mh + 6, 4)
    c.fill()
    c.fillStyle = b.linear(0, my, 0, my + mh, al(col, 0.28), al(col, 0.08))
    c.fillRect(mx, my, mw, mh)
    c.strokeStyle = al(col, 0.9)
    c.lineWidth = 1.2
    c.beginPath()
    for (let i = 0; i <= 12; i++) {
      const x = mx + (mw * i) / 12,
        y = my + mh * (0.7 - 0.45 * rnd())
      i ? c.lineTo(x, y) : c.moveTo(x, y)
    }
    c.stroke()
    c.fillStyle = al(col, 0.6)
    for (let i = 0; i < 5; i++) c.fillRect(mx + 4 + i * (mw / 5.4), my + mh - 4, mw / 8, -mh * (0.15 + 0.3 * rnd()))
  }
  // Porthole onto deep space.
  const pr = Math.min(S * 0.27, w * 0.24),
    px = w * 0.5,
    py = S * 0.36
  c.save()
  c.beginPath()
  c.arc(px, py, pr, 0, TAU)
  c.fillStyle = '#02030a'
  c.fill()
  c.clip()
  c.fillStyle = b.radial(px + pr * 0.4, py - pr * 0.3, 2, px, py, pr * 1.3, '#27305e', '#0a0d24', '#02030a')
  c.fillRect(px - pr, py - pr, pr * 2, pr * 2)
  starfield(c, rnd, w, S, 60)
  // Ringed planet.
  const plx = px + pr * 0.28,
    ply = py + pr * 0.12,
    plr = pr * 0.4
  c.fillStyle = b.radial(plx - plr * 0.4, ply - plr * 0.4, 2, plx, ply, plr, '#ffd9a0', '#c9783a', '#4a2412')
  c.beginPath()
  c.arc(plx, ply, plr, 0, TAU)
  c.fill()
  c.save()
  c.translate(plx, ply)
  c.rotate(-0.35)
  c.scale(1, 0.26)
  c.strokeStyle = '#f2d9a6aa'
  c.lineWidth = plr * 0.16
  c.beginPath()
  c.arc(0, 0, plr * 1.65, 0, TAU)
  c.stroke()
  c.strokeStyle = '#a07a4a88'
  c.lineWidth = plr * 0.07
  c.beginPath()
  c.arc(0, 0, plr * 1.9, 0, TAU)
  c.stroke()
  c.restore()
  c.fillStyle = b.linear(px - pr, py - pr, px + pr * 0.4, py + pr, '#ffffff22', '#ffffff00')
  c.fillRect(px - pr, py - pr, pr * 2, pr * 2)
  c.restore()
  c.strokeStyle = b.linear(px - pr, py - pr, px + pr, py + pr, '#8aa2c4', '#2a3a58', '#0a1020')
  c.lineWidth = pr * 0.16
  c.beginPath()
  c.arc(px, py, pr * 1.08, 0, TAU)
  c.stroke()
  c.strokeStyle = '#00000088'
  c.lineWidth = 2
  c.beginPath()
  c.arc(px, py, pr * 1.01, 0, TAU)
  c.stroke()
  c.fillStyle = '#c7d6ec'
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU
    c.beginPath()
    c.arc(px + Math.cos(a) * pr * 1.08, py + Math.sin(a) * pr * 1.08, pr * 0.028, 0, TAU)
    c.fill()
  }
}
function spaceshipFloor(b, w, h, S, F, u, rnd, mid) {
  const { c } = b
  c.fillStyle = b.linear(0, S, 0, h, '#27344a', '#161f30', '#0a101b')
  c.fillRect(0, S, w, h - S)
  mid()
  floorGrid(c, w, h, S, 7, 9, w * 0.14, w * 0.5, '#000000aa', 1.8, 1.6)
  floorGrid(c, w, h, S, 7, 9, w * 0.14, w * 0.5, '#7fa0c825', 1, 1.6)
  // Cyan guide lights running toward the camera.
  c.save()
  c.globalCompositeOperation = 'lighter'
  for (const k of [-3, 3]) {
    const x0 = w * 0.5 + k * w * 0.03,
      x1 = w * 0.5 + k * w * 0.2
    c.strokeStyle = '#35e0ff28'
    c.lineWidth = 7
    c.beginPath()
    c.moveTo(x0, S)
    c.lineTo(x1, h)
    c.stroke()
    c.strokeStyle = '#c9f8ff70'
    c.lineWidth = 1.4
    c.stroke()
  }
  beam(b, w * 0.5, S * 0.1, w * 0.5, F + 20, u * 0.2, u * 0.9, '#8ad8ff', 0.18)
  c.restore()
}

// ---------------------------------------------------------------------------------------------
// 14  Ice Cave
function iceWall(b, w, S, u, rnd) {
  const { c } = b
  c.fillStyle = b.linear(0, 0, 0, S, '#04102c', '#062c4c', '#064854', '#0a5c5c')
  c.fillRect(0, 0, w, S)
  glow(b, w * 0.55, S * 0.78, Math.max(w * 0.4, S * 0.8), '#c9f6ff', 0.05)
  // Cavern walls made of faceted translucent ice slabs.
  for (const side of [-1, 1]) {
    const edge = side < 0 ? 0 : w,
      reach = Math.max(w * 0.2, u * 0.65)
    for (let i = 0; i < 16; i++) {
      const y = rnd() * S,
        dy = S * rr(rnd, 0.16, 0.4),
        dx = reach * rr(rnd, 0.35, 1) * (1 - Math.abs(y / S - 0.5) * 0.5)
      c.beginPath()
      c.moveTo(edge, y)
      c.lineTo(edge - side * dx, y + dy * rr(rnd, -0.2, 0.5))
      c.lineTo(edge - side * dx * rr(rnd, 0.5, 0.95), y + dy)
      c.lineTo(edge, y + dy * 1.2)
      c.closePath()
      const t = rnd()
      c.fillStyle = b.linear(edge, y, edge - side * dx, y + dy, al('#10467a', 0.9), al(t > 0.5 ? '#2a86bc' : '#0b3260', 0.9))
      c.fill()
      c.strokeStyle = '#bfeeff55'
      c.lineWidth = 1
      c.stroke()
    }
  }
  mottle(b, rnd, 0, 0, w, S, Math.round(w / 5), 10, u * 0.24, ['#04203c', '#e0f6ff', '#2c6c90'], 0.24)
  for (let i = 0; i < w / 14; i++) {
    const x = rnd() * w,
      y = rnd() * S,
      s = u * rr(rnd, 0.03, 0.12)
    c.beginPath()
    c.moveTo(x, y - s)
    c.lineTo(x + s * 0.5, y + s * rr(rnd, -0.2, 0.3))
    c.lineTo(x + s * 0.1, y + s)
    c.lineTo(x - s * 0.45, y + s * 0.2)
    c.closePath()
    c.fillStyle = al(rnd() > 0.5 ? '#d8f4ff' : '#06284a', 0.13)
    c.fill()
  }
  grain(c, 0, 0, w, S, 0.12, 2)
  // A woolly mammoth, frozen mid-thought, warm brown under the blue ice.
  const mr = Math.min(u * 0.26, S * 0.22, w * 0.17),
    mx = w * 0.42,
    my = S * 0.46
  glow(b, mx, my + mr * 0.2, mr * 2.4, '#ffa044', 0.3)
  c.fillStyle = b.linear(0, my - mr, 0, my + mr, '#b4642c', '#743414', '#3c1808')
  c.beginPath()
  c.ellipse(mx + mr * 0.35, my, mr * 1.05, mr * 0.78, 0.12, 0, TAU)
  c.ellipse(mx - mr * 0.66, my - mr * 0.22, mr * 0.56, mr * 0.62, 0, 0, TAU)
  c.fill()
  for (const k of [-0.34, 0.18, 0.66, 1.02]) {
    c.beginPath()
    c.roundRect(mx + mr * k - mr * 0.15, my + mr * 0.3, mr * 0.3, mr * 0.78, mr * 0.1)
    c.fill()
  }
  c.lineCap = 'round'
  c.strokeStyle = '#8c441c'
  c.lineWidth = mr * 0.22
  c.beginPath()
  c.moveTo(mx - mr * 1.02, my - mr * 0.1)
  c.bezierCurveTo(mx - mr * 1.45, my + mr * 0.5, mx - mr * 1.2, my + mr, mx - mr * 1.45, my + mr * 0.92)
  c.stroke()
  c.strokeStyle = '#ffe8bc'
  c.lineWidth = mr * 0.1
  c.beginPath()
  c.moveTo(mx - mr * 0.84, my + mr * 0.12)
  c.bezierCurveTo(mx - mr * 0.9, my + mr * 0.85, mx - mr * 1.62, my + mr * 0.75, mx - mr * 1.66, my + mr * 0.2)
  c.stroke()
  c.fillStyle = '#5c2808'
  c.beginPath()
  c.ellipse(mx - mr * 0.34, my - mr * 0.2, mr * 0.24, mr * 0.36, -0.3, 0, TAU)
  c.fill()
  c.strokeStyle = '#ffe8c4'
  c.lineWidth = Math.max(1.5, mr * 0.05)
  c.beginPath()
  c.arc(mx - mr * 0.78, my - mr * 0.26, mr * 0.08, 0.2, Math.PI - 0.2)
  c.stroke()
  // The ice over it.
  c.fillStyle = b.linear(mx - mr * 1.8, my - mr, mx + mr * 1.6, my + mr, '#bff4ff30', '#4cc8d418', '#bff4ff28')
  c.beginPath()
  c.moveTo(mx - mr * 1.9, my - mr * 0.5)
  c.lineTo(mx - mr * 0.6, my - mr * 1.25)
  c.lineTo(mx + mr * 1.25, my - mr)
  c.lineTo(mx + mr * 1.7, my + mr * 0.45)
  c.lineTo(mx + mr * 0.9, my + mr * 1.3)
  c.lineTo(mx - mr * 1.55, my + mr * 1.15)
  c.closePath()
  c.fill()
  c.strokeStyle = '#d8fbff70'
  c.lineWidth = 1.5
  c.stroke()
  // Frozen strata across the back wall.
  c.save()
  c.globalAlpha = 0.5
  for (let i = 0; i < 9; i++) {
    const y = S * (0.22 + i * 0.075),
      amp = S * 0.03
    c.beginPath()
    c.moveTo(0, y)
    for (let x = 0; x <= w; x += w / 10) c.lineTo(x, y + Math.sin(x * 0.011 + i) * amp)
    c.strokeStyle = i % 2 ? '#a9ecff33' : '#07245533'
    c.lineWidth = 2 + rnd() * 4
    c.stroke()
  }
  c.restore()
  // Skylight and its shaft of daylight.
  c.save()
  c.globalCompositeOperation = 'lighter'
  beam(b, w * 0.7, -S * 0.05, w * 0.58, S, u * 0.2, u * 0.8, '#e8fcff', 0.12)
  beam(b, w * 0.76, -S * 0.05, w * 0.74, S, u * 0.07, u * 0.3, '#ffffff', 0.18)
  glow(b, w * 0.7, 0, u * 0.5, '#ffffff', 0.5)
  c.restore()
  // Glowing crystals.
  for (const [fx, sc, col, c0, c1, c2] of [[0.14, 1.2, '#d048ff', '#7c1cc8cc', '#f4c8ff', '#c03ce8cc'], [0.3, 0.7, '#ff4cc0', '#b4147ccc', '#ffd0ec', '#f03c9ccc'], [0.84, 1.1, '#d048ff', '#7c1cc8cc', '#f4c8ff', '#c03ce8cc']]) {
    const x = w * fx,
      s = u * 0.1 * sc
    glow(b, x, S - s, s * 3.2, col, 0.38)
    for (const [dx, hh, ww] of [[-0.5, 1.6, 0.42], [0, 2.4, 0.5], [0.55, 1.3, 0.36]]) {
      c.beginPath()
      c.moveTo(x + dx * s - ww * s, S)
      c.lineTo(x + dx * s - ww * s * 0.45, S - hh * s * 0.84)
      c.lineTo(x + dx * s, S - hh * s)
      c.lineTo(x + dx * s + ww * s * 0.45, S - hh * s * 0.84)
      c.lineTo(x + dx * s + ww * s, S)
      c.closePath()
      c.fillStyle = b.linear(x + dx * s - ww * s, 0, x + dx * s + ww * s, 0, c0, c1, c2)
      c.fill()
      c.strokeStyle = '#ffffffaa'
      c.lineWidth = 1
      c.stroke()
    }
  }
  // Stalagmites and hanging icicles.
  for (let x = -10; x < w; x += rr(rnd, 8, u * 0.07)) {
    const hh = S * rr(rnd, 0.03, 0.14) * (rnd() > 0.85 ? 2.4 : 1),
      ww = rr(rnd, 5, u * 0.045)
    c.beginPath()
    c.moveTo(x, 0)
    c.lineTo(x + ww, 0)
    c.lineTo(x + ww * 0.5 + rr(rnd, -1, 1), hh)
    c.closePath()
    c.fillStyle = b.linear(0, 0, 0, hh, '#e8fbffee', '#8bd2eecc', '#58b4dc88')
    c.fill()
    c.fillStyle = '#ffffff99'
    c.fillRect(x + ww * 0.28, 0, 1, hh * 0.6)
  }
  for (const side of [0, 1]) {
    for (let i = 0; i < 7; i++) {
      const x = side ? w - rnd() * u * 0.5 : rnd() * u * 0.5,
        hh = S * rr(rnd, 0.06, 0.2),
        ww = rr(rnd, 8, u * 0.06)
      c.beginPath()
      c.moveTo(x - ww, S)
      c.lineTo(x + ww, S)
      c.lineTo(x + rr(rnd, -2, 2), S - hh)
      c.closePath()
      c.fillStyle = b.linear(0, S - hh, 0, S, '#d6f6ff', '#5cb0d8', '#2c78a8')
      c.fill()
      c.strokeStyle = '#ffffff66'
      c.stroke()
    }
  }
  speckle(c, rnd, 0, 0, w, S, Math.round(w * 0.25), ['#ffffffa0', '#bff4ff80', '#ffffff50'], 1.4)
  // Cold mist along the foot of the wall.
  c.fillStyle = b.linear(0, S * 0.8, 0, S, '#c9f6ff00', '#c9f6ff10')
  c.fillRect(0, S * 0.8, w, S * 0.2)
}
function iceFloor(b, w, h, S, F, u, rnd, mid) {
  const { c } = b
  c.fillStyle = b.linear(0, S, 0, h, '#1c6c70', '#0c4c58', '#0c4460', '#06243c')
  c.fillRect(0, S, w, h - S)
  mid()
  // Cracks radiating from the far wall.
  c.strokeStyle = '#ffffff66'
  c.lineWidth = 1
  c.beginPath()
  for (let i = 0; i < 18; i++) {
    let x = rnd() * w,
      y = S + 2
    c.moveTo(x, y)
    const n = 3 + ((rnd() * 4) | 0)
    for (let k = 0; k < n; k++) {
      x += rr(rnd, -0.07, 0.07) * w
      y += (h - S) * rr(rnd, 0.06, 0.2)
      c.lineTo(x, y)
    }
  }
  c.stroke()
  c.strokeStyle = '#0c3a5c55'
  c.stroke()
  speckle(c, rnd, 0, S, w, h - S, Math.min(1800, w * 1.4), ['#ffffff55', '#d8f8ff44'], 1.5)
  c.fillStyle = b.linear(0, S, 0, S + (h - S) * 0.35, '#d8f8ff38', '#d8f8ff00')
  c.fillRect(0, S, w, (h - S) * 0.35)
  c.save()
  c.globalCompositeOperation = 'lighter'
  glow(b, w * 0.6, S + (F - S) * 0.5, u * 1.0, '#e8fcff', 0.16)
  c.restore()
}

// ---------------------------------------------------------------------------------------------
// 15  Jungle Temple
function jungleWall(b, w, S, u, rnd) {
  const { c } = b
  c.fillStyle = b.linear(0, 0, 0, S, '#2b3a2c', '#4a5a45', '#3c4a37')
  c.fillRect(0, 0, w, S)
  // Mossy ashlar blocks in running courses.
  const rowH = S * 0.115,
    bw = Math.max(u * 0.34, 70)
  const stones = ['#667360', '#5a6857', '#707b66', '#4f5e4f', '#7a806c']
  for (let y = 0, r = 0; y < S; y += rowH, r++) {
    for (let x = -((r * 0.37 * bw) % bw); x < w; ) {
      const ww = bw * rr(rnd, 0.7, 1.4)
      c.fillStyle = b.linear(0, y, 0, y + rowH, pick(rnd, stones), al('#222c22', 0.45))
      c.beginPath()
      c.roundRect(x + 1.5, y + 1.5, ww - 3, rowH - 3, 3)
      c.fill()
      c.fillStyle = '#ffffff14'
      c.fillRect(x + 3, y + 2, ww - 6, 2)
      c.fillStyle = '#00000044'
      c.fillRect(x + 3, y + rowH - 4, ww - 6, 2)
      if (rnd() > 0.55) {
        c.fillStyle = al(pick(rnd, ['#4f8a3a', '#6aa04a', '#3b6a30']), 0.75)
        c.beginPath()
        const mx = x + rnd() * ww
        c.ellipse(mx, y + 3, ww * rr(rnd, 0.12, 0.3), rowH * 0.18, 0, 0, TAU)
        c.fill()
      }
      if (rnd() > 0.85) {
        c.strokeStyle = '#1a221a99'
        c.beginPath()
        const cx = x + rnd() * ww
        c.moveTo(cx, y + 2)
        c.lineTo(cx + rr(rnd, -8, 8), y + rowH * 0.5)
        c.lineTo(cx + rr(rnd, -8, 8), y + rowH - 2)
        c.stroke()
      }
      x += ww
    }
  }
  mottle(b, rnd, 0, 0, w, S, Math.round(w / 5), 6, u * 0.16, ['#101810', '#a8a488', '#4c6434', '#6c5c3c'], 0.3)
  grain(c, 0, 0, w, S, 0.24, 1.6)
  // Carved relief frieze: framed squares with spirals and stepped fret.
  const fy = S * 0.2,
    fh = rowH * 0.85
  c.fillStyle = '#2a352a99'
  c.fillRect(0, fy, w, fh)
  c.strokeStyle = '#b5c29a77'
  c.lineWidth = 1.6
  c.beginPath()
  const cell = fh * 1.25
  for (let x = 6, n = 0; x < w; x += cell, n++) {
    c.rect(x, fy + fh * 0.12, cell * 0.8, fh * 0.76)
    if (n % 3 === 0) {
      c.moveTo(x + cell * 0.1, fy + fh * 0.8)
      c.lineTo(x + cell * 0.1, fy + fh * 0.5)
      c.lineTo(x + cell * 0.4, fy + fh * 0.5)
      c.lineTo(x + cell * 0.4, fy + fh * 0.3)
      c.lineTo(x + cell * 0.7, fy + fh * 0.3)
    } else if (n % 3 === 1) {
      c.moveTo(x + cell * 0.55, fy + fh * 0.5)
      c.arc(x + cell * 0.4, fy + fh * 0.5, fh * 0.2, 0, TAU)
      c.moveTo(x + cell * 0.12, fy + fh * 0.5)
      c.lineTo(x + cell * 0.2, fy + fh * 0.5)
    } else {
      c.moveTo(x + cell * 0.1, fy + fh * 0.2)
      c.lineTo(x + cell * 0.4, fy + fh * 0.8)
      c.lineTo(x + cell * 0.7, fy + fh * 0.2)
    }
  }
  c.stroke()
  // Doorway into the temple with a warm glow deep inside.
  const dx = w * 0.5,
    dw = Math.max(u * 0.4, 84),
    dh = S * 0.7
  c.fillStyle = '#2a332a'
  c.fillRect(dx - dw * 0.72, S - dh - 8, dw * 1.44, dh + 8)
  c.fillStyle = b.radial(dx, S * 0.85, 3, dx, S * 0.8, dw, '#ffbc60', '#6a3a18', '#0a0806')
  c.beginPath()
  c.moveTo(dx - dw / 2, S)
  c.lineTo(dx - dw / 2, S - dh + dw * 0.35)
  c.lineTo(dx - dw * 0.3, S - dh)
  c.lineTo(dx + dw * 0.3, S - dh)
  c.lineTo(dx + dw / 2, S - dh + dw * 0.35)
  c.lineTo(dx + dw / 2, S)
  c.closePath()
  c.fill()
  c.strokeStyle = '#8c9a78'
  c.lineWidth = 3
  c.stroke()
  c.strokeStyle = '#00000066'
  c.lineWidth = 1
  c.stroke()
  // Hanging vines and leaves.
  const greens = ['#2f6a2c', '#3d8a38', '#245a28', '#58a848']
  for (let i = 0; i < Math.max(8, w / (u * 0.14)); i++) {
    const x = rnd() * w,
      len = S * rr(rnd, 0.18, 0.7),
      sw = rr(rnd, -14, 14)
    c.strokeStyle = '#1d3a1c'
    c.lineWidth = rr(rnd, 1.6, 3.2)
    c.beginPath()
    c.moveTo(x, -4)
    c.quadraticCurveTo(x + sw, len * 0.5, x + sw * 0.4, len)
    c.stroke()
    const leaves = 4 + ((len / 28) | 0)
    for (let k = 1; k <= leaves; k++) {
      const t = k / (leaves + 0.5)
      const lx = (1 - t) * (1 - t) * x + 2 * t * (1 - t) * (x + sw) + t * t * (x + sw * 0.4),
        ly = (1 - t) * (1 - t) * -4 + 2 * t * (1 - t) * (len * 0.5) + t * t * len
      c.fillStyle = pick(rnd, greens)
      c.beginPath()
      c.ellipse(lx + (k % 2 ? 5 : -5), ly, 6, 2.6, (k % 2 ? 0.6 : -0.6) + rr(rnd, -0.3, 0.3), 0, TAU)
      c.fill()
    }
  }
  // Ferns at the foot of the wall.
  for (let x = 0; x < w; x += rr(rnd, u * 0.05, u * 0.14)) {
    const n = 5 + ((rnd() * 4) | 0),
      fl = S * rr(rnd, 0.06, 0.16)
    c.strokeStyle = pick(rnd, ['#2a6a2a', '#38803a', '#1e5226'])
    c.lineWidth = 2
    for (let k = 0; k < n; k++) {
      const a = -Math.PI / 2 + (k / (n - 1) - 0.5) * 2.1
      c.beginPath()
      c.moveTo(x, S)
      c.quadraticCurveTo(x + Math.cos(a) * fl * 0.6, S + Math.sin(a) * fl * 0.9, x + Math.cos(a) * fl, S + Math.sin(a) * fl * 0.6 + fl * 0.3)
      c.stroke()
    }
  }
  // God rays and humid haze.
  c.save()
  c.globalCompositeOperation = 'lighter'
  for (const [fx, wd, a] of [[0.12, 0.2, 0.2], [0.34, 0.13, 0.15], [0.9, 0.16, 0.16]]) beam(b, w * fx, -S * 0.08, w * (fx + 0.22), S, u * 0.06, u * wd * 2.2, '#fff3b0', a)
  c.restore()
  c.fillStyle = b.linear(0, S * 0.6, 0, S, '#c8f0c800', '#c8f0c838')
  c.fillRect(0, S * 0.6, w, S * 0.4)
}
function jungleFloor(b, w, h, S, F, u, rnd, mid) {
  const { c } = b
  c.fillStyle = b.linear(0, S, 0, h, '#4e5e45', '#34402e', '#1a2418')
  c.fillRect(0, S, w, h - S)
  mid()
  // Irregular flagstones.
  c.strokeStyle = '#0a100a99'
  c.lineWidth = 1.6
  c.beginPath()
  for (let i = 1; i <= 6; i++) {
    const y = S + (h - S) * Math.pow(i / 6, 1.7)
    c.moveTo(0, y)
    for (let x = 0; x < w; x += w / 14) c.lineTo(x + w / 14, y + rr(rnd, -2, 2) * (1 + i * 0.4))
  }
  for (let k = -9; k <= 9; k++) {
    c.moveTo(w * 0.5 + k * w * 0.055, S)
    c.lineTo(w * 0.5 + k * w * 0.17 + rr(rnd, -8, 8), h)
  }
  c.stroke()
  speckle(c, rnd, 0, S, w, h - S, Math.min(2400, w * 1.8), ['#00000028', '#6aa04a30', '#ffffff10'], 1.8)
  // Moss patches and a puddle that mirrors the doorway glow.
  for (let i = 0; i < 26; i++) {
    c.fillStyle = al(pick(rnd, ['#4f8a3a', '#6aa04a', '#2f5a2a']), 0.5)
    c.beginPath()
    c.ellipse(rnd() * w, S + rnd() * (h - S), rr(rnd, 8, u * 0.12), rr(rnd, 2, 7), 0, 0, TAU)
    c.fill()
  }
  c.save()
  c.translate(w * 0.54, S + (F - S) * 0.55)
  c.scale(1, 0.2)
  c.fillStyle = b.radial(0, 0, 0, 0, 0, u * 0.5, '#9fd8c855', '#3a6a6a55', '#3a6a6a00')
  c.fillRect(-u * 0.5, -u * 0.5, u, u)
  c.restore()
}

// ---------------------------------------------------------------------------------------------
// 16  Ship Deck in a Storm
function shipWall(b, w, S, u, rnd) {
  const { c } = b
  const hz = S * 0.5
  c.fillStyle = b.linear(0, 0, 0, hz, '#08041c', '#141c4c', '#0c4c68', '#1c8478')
  c.fillRect(0, 0, w, hz)
  // Rolling storm clouds.
  for (let i = 0; i < 26; i++) {
    const x = rnd() * w,
      y = rnd() * hz * 0.9,
      rx = rr(rnd, u * 0.2, u * 0.55)
    c.save()
    c.translate(x, y)
    c.scale(1, rr(rnd, 0.16, 0.3))
    c.fillStyle = b.radial(0, 0, 0, 0, 0, rx, al(i % 3 ? '#0c0828' : '#34306c', 0.62), al('#18204c', 0.3), al('#18204c', 0))
    c.fillRect(-rx, -rx, rx * 2, rx * 2)
    c.restore()
  }
  c.fillStyle = b.linear(0, hz, 0, S, '#0c5c60', '#04222c')
  c.fillRect(0, hz, w, S - hz)
  // Seas in layered swells with foam.
  const seas = [
    ['#127468', '#093c44', 0.6, 0.012],
    ['#0c5854', '#062c38', 0.7, 0.02],
    ['#084440', '#031c28', 0.82, 0.032],
  ]
  seas.forEach(([c1, c2, f, amp], li) => {
    const y0 = S * f
    c.beginPath()
    c.moveTo(0, S)
    for (let x = 0; x <= w + 12; x += 12) {
      const y = y0 + Math.sin(x * (0.016 + li * 0.006) + li * 2) * S * amp * 3 + Math.sin(x * 0.05 + li) * S * amp
      c.lineTo(x, y)
    }
    c.lineTo(w, S)
    c.closePath()
    c.fillStyle = b.linear(0, y0 - S * 0.06, 0, S, c1, c2)
    c.fill()
    c.strokeStyle = li === 2 ? '#dbe8efaa' : '#b9ced866'
    c.lineWidth = 1 + li * 0.5
    c.beginPath()
    for (let x = 0; x <= w + 12; x += 12) {
      const y = y0 + Math.sin(x * (0.016 + li * 0.006) + li * 2) * S * amp * 3 + Math.sin(x * 0.05 + li) * S * amp
      if (rnd() > 0.45) {
        c.moveTo(x, y)
        c.lineTo(x + 10, y + 0.6)
      }
    }
    c.stroke()
  })
  // The lighthouse on its rock, throwing a long pale beam across the whole deck.
  const hx = w * 0.13,
    hh = Math.min(S * 0.34, u * 0.52),
    hy = hz + S * 0.1,
    ht = hy - hh
  c.save()
  c.globalCompositeOperation = 'lighter'
  beam(b, hx, ht, w, S * 0.12, 4, u * 0.2, '#c8e8ff', 0.4)
  glow(b, hx, ht, u * 0.3, '#d8f0ff', 0.7)
  c.restore()
  c.fillStyle = '#0a0c18'
  c.beginPath()
  c.ellipse(hx, hy + 6, hh * 0.45, hh * 0.13, 0, 0, TAU)
  c.fill()
  c.beginPath()
  c.moveTo(hx - hh * 0.15, hy + 4)
  c.lineTo(hx - hh * 0.08, ht + 6)
  c.lineTo(hx + hh * 0.08, ht + 6)
  c.lineTo(hx + hh * 0.15, hy + 4)
  c.closePath()
  c.fillStyle = b.linear(hx - hh * 0.15, 0, hx + hh * 0.15, 0, '#fff4e4', '#d8c8c0', '#6c5868')
  c.fill()
  c.fillStyle = '#d8242c'
  for (const k of [0.22, 0.6]) c.fillRect(hx - hh * (0.092 + 0.055 * k), ht + hh * k, hh * (0.184 + 0.11 * k), hh * 0.16)
  c.fillStyle = '#d8242c'
  c.fillRect(hx - hh * 0.11, ht - hh * 0.07, hh * 0.22, hh * 0.04)
  c.fillStyle = '#f0fbff'
  c.fillRect(hx - hh * 0.06, ht - hh * 0.03, hh * 0.12, hh * 0.09)
  // Mast with a furled sail, stays and a swinging lantern.
  const mx = w * 0.46,
    mr = Math.max(5, u * 0.022)
  c.strokeStyle = '#1a1612'
  c.lineWidth = 1.3
  c.beginPath()
  for (const dx of [-0.45, -0.28, 0.28, 0.45]) {
    c.moveTo(mx, S * 0.1)
    c.lineTo(mx + dx * w, S)
  }
  c.stroke()
  c.fillStyle = tube(b, mx - mr, 0, mx + mr, 0, '#1a1208', '#7a5a38', '#3a2814', '#100a04')
  c.fillRect(mx - mr, -4, mr * 2, S + 4)
  const yd = S * 0.14,
    yl = Math.max(u * 0.55, 150)
  c.fillStyle = '#2c2014'
  c.fillRect(mx - yl / 2, yd, yl, mr * 0.9)
  c.fillStyle = b.linear(0, yd, 0, yd + mr * 3, '#e83c34', '#84101c')
  c.beginPath()
  c.roundRect(mx - yl * 0.46, yd + mr * 0.5, yl * 0.92, mr * 2.2, mr)
  c.fill()
  c.strokeStyle = '#4a3a2488'
  c.lineWidth = 1
  c.beginPath()
  for (let k = -4; k <= 4; k++) {
    c.moveTo(mx + k * yl * 0.1, yd + mr * 0.5)
    c.lineTo(mx + k * yl * 0.1 + 3, yd + mr * 2.7)
  }
  c.stroke()
  const lx = mx + yl * 0.3,
    ly = S * 0.34
  c.strokeStyle = '#2a2014'
  c.lineWidth = 1.2
  c.beginPath()
  c.moveTo(lx, yd + mr)
  c.lineTo(lx, ly - 7)
  c.stroke()
  c.save()
  c.globalCompositeOperation = 'lighter'
  glow(b, lx, ly, u * 0.3, '#ffb85a', 0.6)
  c.restore()
  c.fillStyle = '#3a2a14'
  c.fillRect(lx - 4, ly - 7, 8, 3)
  c.fillStyle = '#ffe2a0'
  c.fillRect(lx - 3.2, ly - 4, 6.4, 9)
  c.fillStyle = '#3a2a14'
  c.fillRect(lx - 4, ly + 5, 8, 2.4)
  // Bulwark and railing.
  const rh = S * 0.3,
    top = S - rh
  c.fillStyle = b.linear(0, S - S * 0.12, 0, S, '#6a4a2c', '#3a2516')
  c.fillRect(0, S - S * 0.12, w, S * 0.12)
  c.strokeStyle = '#1a0f0888'
  c.lineWidth = 1
  c.beginPath()
  for (let y = S - S * 0.12 + 9; y < S; y += 9) {
    c.moveTo(0, y)
    c.lineTo(w, y)
  }
  c.stroke()
  c.fillStyle = b.linear(0, top, 0, top + S * 0.045, '#b08858', '#6a4a2c')
  c.fillRect(0, top, w, S * 0.045)
  c.fillStyle = '#ffffff33'
  c.fillRect(0, top, w, 1.4)
  for (let x = u * 0.08; x < w; x += u * 0.18) {
    c.fillStyle = tube(b, x - 4, 0, x + 4, 0, '#2a1a0c', '#8a6a42', '#2a1a0c')
    c.fillRect(x - 4, top + S * 0.045, 8, rh - S * 0.045 - S * 0.12 + 2)
  }
  c.fillStyle = '#7a5a36'
  c.fillRect(0, top + rh * 0.52, w, 3.4)
  c.strokeStyle = '#0a0a0a99'
  c.lineWidth = 1.6
  c.beginPath()
  c.moveTo(0, top + rh * 0.3)
  for (let x = 0; x <= w; x += u * 0.18) {
    c.quadraticCurveTo(x + u * 0.09, top + rh * 0.38, x + u * 0.18, top + rh * 0.3)
  }
  c.stroke()
  // Spray off the waves and the cold storm light.
  c.fillStyle = b.linear(0, S * 0.45, 0, S, '#c9dde800', '#c9dde82a')
  c.fillRect(0, S * 0.45, w, S * 0.55)
}
function shipFloor(b, w, h, S, F, u, rnd, mid) {
  const { c } = b
  c.fillStyle = b.linear(0, S, 0, h, '#7c3424', '#4c1c18', '#220a10')
  c.fillRect(0, S, w, h - S)
  mid()
  // Planks run into the distance.
  const vx = w * 0.5,
    cols = 14
  for (let k = -cols; k < cols; k++) {
    c.beginPath()
    c.moveTo(vx + k * w * 0.03, S)
    c.lineTo(vx + (k + 1) * w * 0.03, S)
    c.lineTo(vx + (k + 1) * w * 0.14, h)
    c.lineTo(vx + k * w * 0.14, h)
    c.closePath()
    c.fillStyle = k % 2 ? '#ffffff0a' : '#0000001c'
    c.fill()
  }
  c.strokeStyle = '#150c0699'
  c.lineWidth = 1.5
  c.beginPath()
  for (let k = -cols; k <= cols; k++) {
    c.moveTo(vx + k * w * 0.03, S)
    c.lineTo(vx + k * w * 0.14, h)
  }
  c.stroke()
  c.strokeStyle = '#150c0666'
  c.beginPath()
  for (let k = -cols; k < cols; k++) {
    for (let i = 1; i < 6; i++) {
      const t = Math.pow((i + ((k * 7) & 3) * 0.25) / 6.4, 1.8)
      const y = S + (h - S) * t,
        xa = vx + (k * (0.03 + 0.11 * t)) * w,
        xb = vx + ((k + 1) * (0.03 + 0.11 * t)) * w
      c.moveTo(xa, y)
      c.lineTo(xb, y)
    }
  }
  c.stroke()
  speckle(c, rnd, 0, S, w, h - S, Math.min(2000, w * 1.5), ['#00000026', '#ffd9a01a'], 1.4)
  // Wet sheen and the lantern's warm pool.
  c.save()
  c.globalCompositeOperation = 'lighter'
  c.fillStyle = b.linear(0, S, 0, h, '#aac8e022', '#aac8e000')
  c.fillRect(0, S, w, h - S)
  glow(b, w * 0.5, S + (F - S) * 0.5, u * 1.1, '#ffb05a', 0.16)
  c.restore()
}

// ---------------------------------------------------------------------------------------------
// 17  Neon Arcade
function neonStroke(b, draw, col, scale = 1) {
  const { c } = b
  c.save()
  c.lineCap = c.lineJoin = 'round'
  c.globalCompositeOperation = 'lighter'
  for (const [lw, a] of [[22, 0.04], [12, 0.08], [6, 0.18]]) {
    c.strokeStyle = al(col, a)
    c.lineWidth = lw * scale
    c.beginPath()
    draw()
    c.stroke()
  }
  c.globalCompositeOperation = 'source-over'
  c.strokeStyle = col
  c.lineWidth = 3 * scale
  c.beginPath()
  draw()
  c.stroke()
  c.strokeStyle = '#fff6f0b0'
  c.lineWidth = scale
  c.stroke()
  c.restore()
}
function arcadeCabinet(b, rnd, x, S, cw, ch, col) {
  const { c } = b
  const y0 = S - ch
  shade(b, x + cw * 0.62, S, cw * 0.85, cw * 0.14, 0.7)
  // Side panel gives the box its depth.
  const outline = (dx) => {
    c.beginPath()
    c.moveTo(x + dx + cw * 0.06, S)
    c.lineTo(x + dx + cw * 0.04, y0 + ch * 0.14)
    c.lineTo(x + dx + cw * 0.14, y0)
    c.lineTo(x + dx + cw * 0.86, y0)
    c.lineTo(x + dx + cw * 0.96, y0 + ch * 0.14)
    c.lineTo(x + dx + cw * 0.94, S)
    c.closePath()
  }
  outline(cw * 0.12)
  c.fillStyle = '#08070b'
  c.fill()
  outline(0)
  c.fillStyle = b.linear(x, 0, x + cw, 0, '#2c2832', '#1d1a22', '#121016')
  c.fill()
  c.strokeStyle = '#6a647855'
  c.lineWidth = 1
  c.stroke()
  // Backlit marquee.
  block(b, x + cw * 0.15, y0 + ch * 0.035, cw * 0.7, ch * 0.085, al(col, 0.75), { shadow: 0 })
  c.fillStyle = '#f4ecdcb0'
  c.fillRect(x + cw * 0.24, y0 + ch * 0.065, cw * 0.52 * rr(rnd, 0.6, 1), ch * 0.022)
  // CRT in a recessed bezel: a horizon, a few sprites, scanlines and glass glare.
  const sx = x + cw * 0.17,
    sy = y0 + ch * 0.19,
    sw = cw * 0.66,
    sh = ch * 0.3
  block(b, sx - cw * 0.06, sy - ch * 0.025, sw + cw * 0.12, sh + ch * 0.05, '#07060a', { r: 4, shadow: 0 })
  c.fillStyle = b.linear(0, sy, 0, sy + sh, '#131c30', al(col, 0.45), '#14121c')
  c.fillRect(sx, sy, sw, sh)
  c.fillStyle = '#e8e4d0c0'
  for (let k = 0; k < 6; k++) c.fillRect(sx + 3 + rnd() * (sw - 9), sy + 3 + rnd() * (sh * 0.55), 3 + rnd() * 3, 3)
  c.fillStyle = al(col, 0.8)
  c.fillRect(sx + sw * rr(rnd, 0.2, 0.7), sy + sh * 0.8, sw * 0.14, sh * 0.08)
  c.fillStyle = '#00000038'
  for (let yy = sy; yy < sy + sh; yy += 3) c.fillRect(sx, yy, sw, 1)
  c.fillStyle = b.linear(sx, sy, sx + sw, sy + sh, '#ffffff30', '#ffffff00', '#ffffff00')
  c.fillRect(sx, sy, sw, sh)
  // Control deck, joystick, buttons, coin door.
  block(b, x, y0 + ch * 0.56, cw, ch * 0.075, '#34303c', { r: 3, shadow: 0 })
  c.strokeStyle = '#b8bcc4'
  c.lineWidth = 2
  c.beginPath()
  c.moveTo(x + cw * 0.28, y0 + ch * 0.575)
  c.lineTo(x + cw * 0.27, y0 + ch * 0.535)
  c.stroke()
  b.oval(x + cw * 0.27, y0 + ch * 0.53, cw * 0.04, cw * 0.04, '#a84848')
  for (const [k, bc] of [[0.55, '#c4a458'], [0.67, '#5c8ca8'], [0.79, '#a85c78']]) b.oval(x + cw * k, y0 + ch * 0.59, cw * 0.035, cw * 0.022, bc)
  block(b, x + cw * 0.33, y0 + ch * 0.72, cw * 0.34, ch * 0.18, '#26232c', { r: 2, shadow: 0 })
  c.fillStyle = '#c89058'
  c.fillRect(x + cw * 0.41, y0 + ch * 0.76, cw * 0.035, ch * 0.04)
  c.fillRect(x + cw * 0.56, y0 + ch * 0.76, cw * 0.035, ch * 0.04)
  glow(b, x + cw / 2, sy + sh * 0.7, cw * 0.95, col, 0.26)
}
function arcadeWall(b, w, S, u, rnd) {
  const { c } = b
  masonry(b, rnd, 0, 0, w, S, u * 0.13, u * 0.05, ['#3a2c34', '#44323a', '#31262e', '#4a3840'], { grout: '#17121a', gap: 1.8, lit: 0.07 })
  mottle(b, rnd, 0, 0, w, S, Math.round(w / 14), 14, u * 0.22, ['#000000', '#8c6c80'], 0.2)
  grain(c, 0, 0, w, S, 0.16)
  c.fillStyle = b.linear(0, 0, 0, S, '#05040a98', '#05040a10', '#05040a30')
  c.fillRect(0, 0, w, S)
  const sc = Math.max(0.7, Math.min(1.3, u / 300))
  const signs = [
    [0.18, 0.25, '#c87098', (x, y) => { c.moveTo(x + 34 * sc, y); c.arc(x, y, 34 * sc, 0, TAU); c.moveTo(x + 18 * sc, y); c.arc(x, y, 18 * sc, 0, TAU) }],
    [0.38, 0.27, '#70a8bc', (x, y) => { const s = sc; c.moveTo(x - 6 * s, y - 34 * s); c.lineTo(x - 20 * s, y + 4 * s); c.lineTo(x - 2 * s, y + 4 * s); c.lineTo(x - 10 * s, y + 34 * s); c.lineTo(x + 20 * s, y - 8 * s); c.lineTo(x + 2 * s, y - 8 * s); c.closePath() }],
    [0.64, 0.25, '#c8a868', (x, y) => { const s = 32 * sc; for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * 2 * TAU) / 5; i ? c.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s) : c.moveTo(x + Math.cos(a) * s, y + Math.sin(a) * s) } c.closePath() }],
    [0.83, 0.28, '#78b098', (x, y) => { for (let i = 0; i <= 24; i++) { const px = x - 40 * sc + (80 * sc * i) / 24, py = y + Math.sin(i * 0.9) * 12 * sc; i ? c.lineTo(px, py) : c.moveTo(px, py) } }],
  ]
  for (const [fx, fy, col, draw] of signs) {
    glow(b, w * fx, S * fy, u * 0.48, col, 0.3)
    neonStroke(b, () => draw(w * fx, S * fy), col, sc * 0.9)
  }
  const cw = Math.max(u * 0.27, 60),
    ch = S * 0.56,
    gap = cw * 0.34
  const cols = ['#c05a84', '#4896b4', '#c89c4c', '#60a874', '#8c6cb4']
  let i = 0
  for (let x = (w % (cw + gap)) / 2 + gap / 2; x < w - cw * 0.5; x += cw + gap, i++) {
    arcadeCabinet(b, rnd, x, S, cw, ch * rr(rnd, 0.92, 1.04), cols[i % cols.length])
  }
  // Skirting board with a thin warm-pink strip light.
  block(b, -4, S - 7, w + 8, 7, '#17131c', { shadow: 0 })
  c.fillStyle = '#b86890'
  c.fillRect(0, S - 8, w, 1.6)
}
function arcadeFloor(b, w, h, S, F, u, rnd, mid) {
  const { c } = b
  c.fillStyle = b.linear(0, S, 0, h, '#2e2634', '#221c2a', '#100d16')
  c.fillRect(0, S, w, h - S)
  mid()
  // Classic arcade carpet: small muted shapes, larger toward the camera.
  const cols = ['#8c5474', '#54788c', '#a08454', '#5c7c68']
  for (let i = 0; i < Math.min(900, w * 0.8); i++) {
    const t = Math.pow(rnd(), 1.3),
      y = S + (h - S) * t,
      x = rnd() * w,
      s = 1.6 + 8 * t
    c.strokeStyle = al(pick(rnd, cols), 0.4)
    c.lineWidth = 0.6 + 1.6 * t
    c.beginPath()
    if (i % 3 === 0) c.ellipse(x, y, s, s * 0.35, 0, 0, TAU)
    else if (i % 3 === 1) {
      c.moveTo(x - s, y)
      c.lineTo(x - s * 0.3, y - s * 0.3)
      c.lineTo(x + s * 0.3, y + s * 0.1)
      c.lineTo(x + s, y - s * 0.2)
    } else {
      c.moveTo(x, y - s * 0.35)
      c.lineTo(x + s * 0.8, y + s * 0.3)
      c.lineTo(x - s * 0.8, y + s * 0.3)
      c.closePath()
    }
    c.stroke()
  }
  grain(c, 0, S, w, h - S, 0.22, 1.5, 1)
  pool(b, w * 0.3, S + (F - S) * 0.45, u * 1.0, u * 0.18, '#60b0d0', 0.24)
  pool(b, w * 0.7, S + (F - S) * 0.5, u * 1.0, u * 0.18, '#d86c9c', 0.24)
}

// ---------------------------------------------------------------------------------------------
// 18  Factory Floor
function factoryWall(b, w, S, u, rnd) {
  const { c } = b
  c.fillStyle = b.linear(0, 0, 0, S, '#2b3239', '#434c56', '#323a42')
  c.fillRect(0, 0, w, S)
  // Corrugated sheet metal.
  const rib = Math.max(8, u * 0.03)
  for (let x = 0, i = 0; x < w; x += rib, i++) {
    c.fillStyle = b.linear(x, 0, x + rib, 0, '#ffffff12', '#00000000', '#00000030')
    c.fillRect(x, 0, rib, S)
  }
  // Skylight window band with hazy daylight.
  const wy = S * 0.07,
    wh = S * 0.22,
    wpitch = Math.max(u * 0.75, 190)
  c.fillStyle = b.linear(0, wy, 0, wy + wh, '#e8f2ff', '#9ab8d0', '#6a8498')
  c.fillRect(0, wy, w, wh)
  c.fillStyle = '#12181e'
  c.fillRect(0, wy - 5, w, 6)
  c.fillRect(0, wy + wh, w, 6)
  for (let x = wpitch / 2; x < w + wpitch; x += wpitch) {
    c.fillRect(x - 3, wy, 6, wh)
  }
  c.fillStyle = '#12181e88'
  c.fillRect(0, wy + wh * 0.5 - 1, w, 2.4)
  // Heavy steel columns with hazard-striped feet.
  const colW = Math.max(u * 0.09, 22)
  for (let x = wpitch / 2 - colW / 2 - wpitch; x < w + wpitch; x += wpitch) {
    c.fillStyle = tube(b, x, 0, x + colW, 0, '#1a2026', '#6c7885', '#3c4650', '#11161b')
    c.fillRect(x, 0, colW, S)
    c.fillStyle = '#0d1115'
    c.fillRect(x - 3, 0, colW + 6, 5)
    for (const k of [0.2, 0.45]) c.fillRect(x - 3, S * k, colW + 6, 4)
    c.fillStyle = '#ffffff40'
    for (let y = 12; y < S * 0.6; y += 30) {
      c.fillRect(x + 4, S * 0.05 + y, 1.6, 1.6)
      c.fillRect(x + colW - 6, S * 0.05 + y, 1.6, 1.6)
    }
    const hz = colW * 1.2
    for (let k = 0; k * hz < S * 0.12 + hz; k++) {
      c.fillStyle = k % 2 ? '#101010' : '#f2c11a'
      c.fillRect(x - 2, S - (k + 1) * hz * 0.5, colW + 4, hz * 0.5)
    }
  }
  // Two runs of insulated pipe with flanges, valves and a gauge.
  for (const [fy, pr, col] of [[0.5, 0.034, '#8a96a2'], [0.6, 0.025, '#b0603a']]) {
    const py = S * fy,
      r = S * pr
    c.fillStyle = tube(b, 0, py - r, 0, py + r, '#12161a', col, '#4a525a', '#0d1013')
    c.fillRect(0, py - r, w, r * 2)
    for (let x = u * 0.2; x < w; x += u * 0.55) {
      c.fillStyle = '#1b2127'
      c.fillRect(x, py - r - 3, 8, r * 2 + 6)
      c.fillStyle = '#ffffff30'
      c.fillRect(x, py - r - 3, 2, r * 2 + 6)
    }
  }
  for (const fx of [0.3, 0.72]) {
    const vx = w * fx,
      vy = S * 0.5 - S * 0.034
    c.fillStyle = '#6a1a14'
    c.fillRect(vx - 2, vy - 16, 4, 16)
    c.strokeStyle = '#d83a2a'
    c.lineWidth = 3
    c.beginPath()
    c.arc(vx, vy - 20, 10, 0, TAU)
    c.moveTo(vx - 10, vy - 20)
    c.lineTo(vx + 10, vy - 20)
    c.moveTo(vx, vy - 30)
    c.lineTo(vx, vy - 10)
    c.stroke()
  }
  const gx = w * 0.14,
    gy = S * 0.4,
    gr = u * 0.06
  c.fillStyle = '#d6dadc'
  c.beginPath()
  c.arc(gx, gy, gr, 0, TAU)
  c.fill()
  c.strokeStyle = '#242b30'
  c.lineWidth = 3
  c.stroke()
  c.strokeStyle = '#d83a2a'
  c.lineWidth = 1.6
  c.beginPath()
  c.moveTo(gx, gy)
  c.lineTo(gx + gr * 0.6, gy - gr * 0.5)
  c.stroke()
  // Hanging sodium lamps with warm pools of light.
  c.save()
  c.globalCompositeOperation = 'lighter'
  for (const fx of [0.2, 0.52, 0.84]) {
    const lx = w * fx
    beam(b, lx, S * 0.31, lx, S, u * 0.05, u * 0.55, '#ffc66a', 0.22)
    glow(b, lx, S * 0.34, u * 0.34, '#ffb34a', 0.45)
  }
  c.restore()
  for (const fx of [0.2, 0.52, 0.84]) {
    const lx = w * fx
    c.strokeStyle = '#0a0d10'
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(lx, wy + wh + 6)
    c.lineTo(lx, S * 0.31)
    c.stroke()
    c.fillStyle = '#2a3036'
    c.beginPath()
    c.moveTo(lx - u * 0.07, S * 0.345)
    c.quadraticCurveTo(lx, S * 0.28, lx + u * 0.07, S * 0.345)
    c.closePath()
    c.fill()
    c.fillStyle = '#ffe4a8'
    c.fillRect(lx - u * 0.05, S * 0.343, u * 0.1, 3)
  }
  // Hazard-striped kerb along the foot of the wall.
  const hh = S * 0.045,
    sw = hh * 1.6
  c.save()
  c.beginPath()
  c.rect(0, S - hh, w, hh)
  c.clip()
  c.fillStyle = '#f2c11a'
  c.fillRect(0, S - hh, w, hh)
  c.fillStyle = '#14181c'
  for (let x = -hh; x < w + hh; x += sw) {
    c.beginPath()
    c.moveTo(x, S)
    c.lineTo(x + sw / 2, S)
    c.lineTo(x + sw / 2 + hh, S - hh)
    c.lineTo(x + hh, S - hh)
    c.fill()
  }
  c.fillStyle = b.linear(0, S - hh, 0, S, '#ffffff33', '#00000055')
  c.fillRect(0, S - hh, w, hh)
  c.restore()
  // Dust hanging in the light.
  speckle(c, rnd, 0, 0, w, S, Math.round(w * 0.12), ['#ffe9b840', '#ffffff30'], 1.6)
}
function factoryFloor(b, w, h, S, F, u, rnd, mid) {
  const { c } = b
  c.fillStyle = b.linear(0, S, 0, h, '#6a7076', '#4a5056', '#2c3034', '#18191c')
  c.fillRect(0, S, w, h - S)
  mid()
  speckle(c, rnd, 0, S, w, h - S, Math.min(3000, w * 2.4), ['#00000030', '#ffffff1c', '#3a3e4426'], 1.5)
  floorGrid(c, w, h, S, 3, 5, w * 0.22, w * 0.5, '#14161a77', 1.6, 1.5)
  // Oil stains and a painted safety lane.
  for (let i = 0; i < 7; i++) {
    c.save()
    c.translate(rnd() * w, S + (h - S) * rr(rnd, 0.15, 0.9))
    c.scale(1, 0.2)
    c.fillStyle = b.radial(0, 0, 0, 0, 0, rr(rnd, 20, u * 0.2), '#05060866', '#05060822', '#05060800')
    c.fillRect(-u * 0.3, -u * 0.3, u * 0.6, u * 0.6)
    c.restore()
  }
  const ly = S + (F - S) * 0.62
  c.fillStyle = '#f2c11ad0'
  c.fillRect(0, ly, w, Math.max(3, S * 0.014))
  c.fillStyle = '#00000040'
  c.fillRect(0, ly + Math.max(3, S * 0.014), w, 2)
  c.save()
  c.globalCompositeOperation = 'lighter'
  for (const fx of [0.2, 0.52, 0.84]) {
    c.save()
    c.translate(w * fx, S + (F - S) * 0.6)
    c.scale(1, 0.22)
    glow(b, 0, 0, u * 0.6, '#ffb34a', 0.3)
    c.restore()
  }
  c.restore()
}

// ---------------------------------------------------------------------------------------------
// 19  Moon Base
function moonWall(b, w, S, u, rnd) {
  const { c } = b
  c.fillStyle = b.linear(0, 0, 0, S, '#04021a', '#140a3c', '#2c1458')
  c.fillRect(0, 0, w, S)
  starfield(c, rnd, w, S * 0.92, Math.round(w * 0.35), 1)
  // Faint Milky Way band.
  c.save()
  c.translate(w * 0.3, S * 0.3)
  c.rotate(-0.4)
  c.scale(1, 0.12)
  c.fillStyle = b.radial(0, 0, 0, 0, 0, w * 0.6, '#ff7ad844', '#8c5cf028', '#5c3cd000')
  c.fillRect(-w, -w, w * 2, w * 2)
  c.restore()
  // Earth hanging in the black.
  const er = Math.min(S * 0.24, w * 0.24),
    ex = w * 0.72,
    ey = S * 0.28
  glow(b, ex, ey, er * 2.4, '#5aa0ff', 0.22)
  c.save()
  c.beginPath()
  c.arc(ex, ey, er, 0, TAU)
  c.clip()
  c.fillStyle = b.radial(ex - er * 0.4, ey - er * 0.3, er * 0.1, ex, ey, er, '#5aa8ff', '#2a64c8', '#0e2f78')
  c.fillRect(ex - er, ey - er, er * 2, er * 2)
  c.fillStyle = '#3f9a58cc'
  for (const [dx, dy, rx, ry, rot] of [[-0.3, -0.15, 0.32, 0.2, 0.5], [0.3, 0.2, 0.22, 0.32, -0.4], [-0.05, 0.5, 0.25, 0.1, 0.2]]) {
    c.beginPath()
    c.ellipse(ex + dx * er, ey + dy * er, rx * er, ry * er, rot, 0, TAU)
    c.fill()
  }
  c.strokeStyle = '#ffffffa0'
  c.lineCap = 'round'
  for (let i = 0; i < 7; i++) {
    c.lineWidth = er * rr(rnd, 0.03, 0.06)
    c.beginPath()
    const a0 = rr(rnd, 0, TAU),
      rr0 = er * rr(rnd, 0.2, 0.85)
    c.arc(ex + rr(rnd, -0.2, 0.2) * er, ey + rr(rnd, -0.2, 0.2) * er, rr0, a0, a0 + rr(rnd, 0.6, 1.6))
    c.stroke()
  }
  c.fillStyle = b.radial(ex + er * 0.65, ey + er * 0.1, er * 0.2, ex + er * 0.55, ey + er * 0.1, er * 1.35, '#00000000', '#00000099', '#000000ee')
  c.fillRect(ex - er, ey - er, er * 2, er * 2)
  c.restore()
  c.strokeStyle = '#9acaff88'
  c.lineWidth = 1.5
  c.beginPath()
  c.arc(ex, ey, er, Math.PI * 0.7, Math.PI * 1.55)
  c.stroke()
  // Jagged horizon ridges, sunlit from the left.
  for (const [y0, amp, c1, c2, k] of [[0.8, 0.12, '#5c4890', '#241844', 3], [0.9, 0.07, '#8c6c94', '#3c2850', 5]]) {
    c.beginPath()
    c.moveTo(0, S)
    let x = 0
    while (x < w + 40) {
      c.lineTo(Math.min(x, w), S * y0 - S * amp * Math.abs(Math.sin(x * 0.007 * k + k)) * rr(rnd, 0.5, 1))
      x += rr(rnd, 12, 38)
    }
    c.lineTo(w, S)
    c.closePath()
    c.fillStyle = b.linear(0, S * (y0 - amp), 0, S, c1, c2)
    c.fill()
  }
  // Habitat dome, solar array and relay dish.
  const dr = Math.min(u * 0.34, w * 0.26),
    dx = w * 0.12
  c.fillStyle = b.linear(dx, S - dr * 0.4, dx, S, '#c4cad0', '#6a727a')
  c.beginPath()
  c.roundRect(dx + dr * 0.8, S - dr * 0.4, dr * 1.5, dr * 0.4, [dr * 0.12, dr * 0.12, 0, 0])
  c.fill()
  c.fillStyle = '#2a3036'
  c.fillRect(dx + dr * 0.8, S - dr * 0.18, dr * 1.5, 2)
  c.fillStyle = '#ffd98a'
  for (const k of [0.95, 1.3, 1.65]) c.fillRect(dx + dr * k, S - dr * 0.32, dr * 0.14, dr * 0.08)
  c.beginPath()
  c.arc(dx, S, dr, Math.PI, 0)
  c.closePath()
  c.fillStyle = b.radial(dx - dr * 0.4, S - dr * 0.8, 2, dx, S, dr, '#f4f6f8', '#a9b0b8', '#40464e')
  c.fill()
  c.strokeStyle = '#2a3036'
  c.lineWidth = 1.4
  c.beginPath()
  for (let k = 1; k < 5; k++) {
    c.moveTo(dx - dr + (k * 2 * dr) / 5, S - Math.sqrt(Math.max(0, dr * dr - Math.pow(dr - (k * 2 * dr) / 5, 2))))
    c.lineTo(dx - dr + (k * 2 * dr) / 5, S)
  }
  c.moveTo(dx - dr, S - dr * 0.35)
  c.lineTo(dx + dr, S - dr * 0.35)
  c.stroke()
  c.fillStyle = '#ffd98a'
  for (const k of [-0.5, -0.1, 0.3]) c.fillRect(dx + k * dr, S - dr * 0.72, dr * 0.18, dr * 0.12)
  const sx = w * 0.9
  c.save()
  c.translate(sx, S)
  c.fillStyle = '#9aa0a8'
  c.fillRect(-2, -u * 0.12, 4, u * 0.12)
  c.rotate(-0.12)
  c.fillStyle = b.linear(-u * 0.14, -u * 0.2, u * 0.14, -u * 0.14, '#2a5ab0', '#16336e')
  c.fillRect(-u * 0.14, -u * 0.2 - u * 0.1, u * 0.28, u * 0.1)
  c.strokeStyle = '#8fb0e688'
  c.lineWidth = 1
  c.beginPath()
  for (let k = 1; k < 5; k++) {
    c.moveTo(-u * 0.14 + k * u * 0.056, -u * 0.3)
    c.lineTo(-u * 0.14 + k * u * 0.056, -u * 0.2)
  }
  c.moveTo(-u * 0.14, -u * 0.25)
  c.lineTo(u * 0.14, -u * 0.25)
  c.stroke()
  c.restore()
  // The lander, wrapped in teal foil, lit hard from the left.
  const lx = w * 0.42,
    ls = Math.min(u * 0.34, S * 0.34),
    ly = S - ls * 0.06
  glow(b, lx - ls * 0.6, ly - ls * 0.7, ls * 1.1, '#30e8d0', 0.2)
  c.strokeStyle = '#8cc8c4'
  c.lineWidth = Math.max(2, ls * 0.045)
  c.beginPath()
  for (const k of [-1, 1]) {
    c.moveTo(lx + k * ls * 0.3, ly - ls * 0.45)
    c.lineTo(lx + k * ls * 0.56, ly)
    c.moveTo(lx + k * ls * 0.68, ly)
    c.lineTo(lx + k * ls * 0.44, ly)
  }
  c.stroke()
  c.fillStyle = b.linear(lx - ls * 0.4, 0, lx + ls * 0.4, 0, '#a4fce8', '#18a494', '#064844')
  c.fillRect(lx - ls * 0.4, ly - ls * 0.56, ls * 0.8, ls * 0.34)
  c.strokeStyle = '#06484480'
  c.lineWidth = 1
  c.beginPath()
  for (let k = -3; k < 4; k++) {
    c.moveTo(lx + k * ls * 0.11, ly - ls * 0.56)
    c.lineTo(lx + (k + 0.8) * ls * 0.11, ly - ls * 0.22)
  }
  c.stroke()
  c.fillStyle = b.linear(lx - ls * 0.3, 0, lx + ls * 0.3, 0, '#f4f4fc', '#a8a4c0', '#44405c')
  c.beginPath()
  c.moveTo(lx - ls * 0.28, ly - ls * 0.56)
  c.lineTo(lx - ls * 0.18, ly - ls * 0.92)
  c.lineTo(lx + ls * 0.18, ly - ls * 0.92)
  c.lineTo(lx + ls * 0.28, ly - ls * 0.56)
  c.fill()
  b.oval(lx - ls * 0.05, ly - ls * 0.73, ls * 0.09, ls * 0.09, '#143c6c', 0, '#a4fce8', 2)
  c.strokeStyle = '#c8ccd2'
  c.lineWidth = 2
  c.beginPath()
  c.moveTo(lx + ls * 0.7, ly)
  c.lineTo(lx + ls * 0.7, ly - ls)
  c.stroke()
  c.fillStyle = '#e8283c'
  c.fillRect(lx + ls * 0.7, ly - ls, ls * 0.34, ls * 0.2)
  c.strokeStyle = '#c8ccd2'
  c.lineWidth = 2
  c.beginPath()
  c.moveTo(w * 0.5, S)
  c.lineTo(w * 0.5, S - u * 0.2)
  c.stroke()
  c.fillStyle = '#e4e8ec'
  c.beginPath()
  c.ellipse(w * 0.5, S - u * 0.22, u * 0.06, u * 0.025, -0.5, 0, TAU)
  c.fill()
  c.fillStyle = '#ff4a4a'
  c.fillRect(w * 0.5 - 1.5, S - u * 0.23 - 7, 3, 3)
}
function moonFloor(b, w, h, S, F, u, rnd, mid) {
  const { c } = b
  c.fillStyle = b.linear(0, S, 0, h, '#7c6c98', '#564874', '#342a50', '#1a1430')
  c.fillRect(0, S, w, h - S)
  mid()
  speckle(c, rnd, 0, S, w, h - S, Math.min(5000, w * 4), ['#00000030', '#ffffff30', '#6a686622', '#20202030'], 1.6)
  // Long shadows from the habitat and ridges.
  c.fillStyle = b.linear(0, S, 0, h, '#00000040', '#00000000')
  c.beginPath()
  c.moveTo(w * 0.04, S)
  c.lineTo(w * 0.56, S)
  c.lineTo(w * 0.8, h * 0.84)
  c.lineTo(w * 0.34, h * 0.84)
  c.fill()
  // Craters with lit rims.
  for (let i = 0; i < 22; i++) {
    const t = Math.pow(rnd(), 1.4),
      y = S + (h - S) * t,
      x = rnd() * w,
      rx = (10 + 70 * t) * rr(rnd, 0.6, 1.3) * (u / 300),
      ry = rx * 0.22
    c.save()
    c.translate(x, y)
    c.fillStyle = b.radial(rx * 0.2, -ry * 0.2, 0, 0, 0, rx, '#00000030', '#00000070', '#00000040')
    c.beginPath()
    c.ellipse(0, 0, rx, ry, 0, 0, TAU)
    c.fill()
    c.strokeStyle = '#ffffff55'
    c.lineWidth = 1.2
    c.beginPath()
    c.ellipse(0, 0, rx, ry, 0, Math.PI * 1.05, Math.PI * 1.95)
    c.stroke()
    c.restore()
  }
  // Boulders.
  for (let i = 0; i < 16; i++) {
    const t = Math.pow(rnd(), 1.2),
      y = S + (h - S) * t,
      x = rnd() * w,
      r = (3 + 16 * t) * rr(rnd, 0.6, 1.2) * (u / 300)
    c.fillStyle = b.radial(x - r * 0.4, y - r * 0.5, 0, x, y, r * 1.1, '#c9c7c4', '#6a6866', '#2a2a2a')
    c.beginPath()
    c.ellipse(x, y - r * 0.4, r, r * 0.7, 0, 0, TAU)
    c.fill()
    c.fillStyle = '#00000040'
    c.beginPath()
    c.ellipse(x + r * 0.8, y + r * 0.2, r * 1.1, r * 0.26, 0, 0, TAU)
    c.fill()
  }
  c.save()
  c.globalCompositeOperation = 'lighter'
  glow(b, w * 0.16, S + (F - S) * 0.4, u * 0.9, '#fff3d0', 0.14)
  c.restore()
}

// `sat` cuts the saturation of the older, brighter palettes once the room is composed.
export const NEW_ROOMS = [
  { wall: circusWall, floor: circusFloor, refl: 0.14, rd: 0.5, sat: 0.26 },
  { wall: rooftopWall, floor: rooftopFloor, refl: 0.3, rd: 0.55, sat: 0.24 },
  { wall: subwayWall, floor: subwayFloor, refl: 0.24, rd: 0.55 },
  { wall: spaceshipWall, floor: spaceshipFloor, refl: 0.38, rd: 0.6, sat: 0.18 },
  { wall: iceWall, floor: iceFloor, refl: 0.42, rd: 0.62 },
  { wall: jungleWall, floor: jungleFloor, refl: 0.16, rd: 0.45, sat: 0.2 },
  { wall: shipWall, floor: shipFloor, refl: 0.2, rd: 0.5 },
  { wall: arcadeWall, floor: arcadeFloor, refl: 0.36, rd: 0.6, sat: 0.08 },
  { wall: factoryWall, floor: factoryFloor, refl: 0.16, rd: 0.5, sat: 0.24 },
  { wall: moonWall, floor: moonFloor, refl: 0, rd: 0.5 },
  ...additionalRooms,
]

// Paint a code-painted room (4 and up) into context `c` (CSS pixel coordinates). `F` is the ground line the
// stickman stands on, `S` the wall/floor seam above it.
export function drawNewRoom(c, w, h, S, F, room) {
  const spec = room >= 40 ? HOME_ROOMS[room - 40] : room < 10 ? EARLY_ROOMS[room - 4] : NEW_ROOMS[room - 10]
  if (!spec) return
  const rnd = prng(room * 7919 + 1234)
  const u = Math.max(120, Math.min(S, w * 0.55))
  // Wall goes to an offscreen bitmap so the floor can mirror it.
  const k = c.getTransform ? c.getTransform().a || 1 : 1
  const off = document.createElement('canvas')
  off.width = Math.max(1, Math.ceil(w * k))
  off.height = Math.max(1, Math.ceil(S * k))
  const oc = off.getContext('2d')
  oc.setTransform(k, 0, 0, k, 0, 0)
  const ob = brushes(oc)
  spec.wall(ob, w, S, u, rnd)
  // Separate stream so the base art keeps its exact layout; the set dressing adds on top.
  ROOM_DETAIL[room - 10]?.(ob, w, S, u, prng(room * 104729 + 77))
  // Common finish: corner occlusion, so props sit in the same light.
  occlude(ob, w, S, room >= 20 || room < 10 ? 0.7 : 0.9)
  c.drawImage(off, 0, 0, w, S)
  const b = brushes(c)
  const mid = () => {
    if (!spec.refl) return
    // Mirror the bottom of the wall into the floor, fading with distance.
    const depth = Math.min(h - S, S * spec.rd * 0.9)
    const rf = document.createElement('canvas')
    rf.width = off.width
    rf.height = Math.max(1, Math.ceil(depth * k))
    const rc = rf.getContext('2d')
    rc.setTransform(k, 0, 0, k, 0, 0)
    rc.translate(0, 0)
    rc.scale(1, -spec.rd)
    rc.drawImage(off, 0, -S, w, S)
    rc.setTransform(1, 0, 0, 1, 0, 0)
    rc.globalCompositeOperation = 'destination-in'
    rc.fillStyle = b.linear(0, 0, 0, rf.height, '#000000ff', '#000000aa', '#00000000')
    rc.fillRect(0, 0, rf.width, rf.height)
    c.save()
    c.globalAlpha = spec.refl
    c.drawImage(rf, 0, S, w, depth)
    c.restore()
  }
  spec.floor(b, w, h, S, F, u, rnd, mid)
  // A soft contact shadow where the wall meets the floor.
  c.fillStyle = b.linear(0, S, 0, S + Math.max(10, S * 0.06), '#00000050', '#00000000')
  c.fillRect(0, S, w, Math.max(10, S * 0.06))
  if (spec.sat) {
    c.save()
    c.globalCompositeOperation = 'saturation'
    c.fillStyle = `rgba(128,128,128,${spec.sat})`
    c.fillRect(0, 0, w, h)
    c.restore()
  }
}
