// Rooms 40-42: the bamboo stilt house, the classic Japanese house and the haunted restroom. Same
// contract as rooms1.js: `wall` paints a w x S bitmap (mirrored into the floor), `floor` paints
// below the seam. Painted once into the static backdrop.
import {
  al, rr, pick, glow, pool, shade, shaft, wash, mottle, speckle, grain, masonry, boards,
  cylinder, block, path, ridge, clouds, foliage, frond, floor,
} from './materials.js'
import { bulbAt } from './hazardart.js'

const TAU = Math.PI * 2
function line(c, x0, y0, x1, y1, col, lw) {
  c.strokeStyle = col
  c.lineWidth = lw
  c.beginPath()
  c.moveTo(x0, y0)
  c.lineTo(x1, y1)
  c.stroke()
}
function clipRect(c, x, y, w, h, paint) {
  c.save()
  c.beginPath()
  c.rect(x, y, w, h)
  c.clip()
  paint()
  c.restore()
}

// ---- 40  Bamboo stilt house at dusk --------------------------------------------------------------
function culm(b, rnd, x, y, w, h, base = '#a8843f') {
  cylinder(b, x, y, w, h, base, 'v', 0.35)
  for (let ny = y + rr(rnd, 10, 40); ny < y + h; ny += rr(rnd, w * 4, w * 7)) {
    b.c.fillStyle = '#3f2c12aa'
    b.c.fillRect(x - 1, ny, w + 2, 2)
    b.c.fillStyle = '#f0d89a66'
    b.c.fillRect(x - 1, ny - 1.5, w + 2, 1.5)
  }
}
// Split-bamboo matting: blocks of strips laid alternately across and upright.
function weave(b, rnd, x, y, w, h, cell) {
  const { c } = b
  const tones = ['#9c7a43', '#8d6c38', '#a8864c', '#7f6031', '#947440']
  clipRect(c, x, y, w, h, () => {
    c.fillStyle = '#3a2a14'
    c.fillRect(x, y, w, h)
    const strip = cell / 4
    for (let j = 0; y + j * cell < y + h; j++)
      for (let i = 0; x + i * cell < x + w; i++) {
        const cx = x + i * cell,
          cy = y + j * cell,
          flat = (i + j) % 2 === 0
        for (let k = 0; k < 4; k++) {
          c.fillStyle = pick(rnd, tones)
          if (flat) c.fillRect(cx, cy + k * strip, cell, strip - 0.8)
          else c.fillRect(cx + k * strip, cy, strip - 0.8, cell)
          c.fillStyle = '#ffe2a822'
          if (flat) c.fillRect(cx, cy + k * strip, cell, 1)
          else c.fillRect(cx + k * strip, cy, 1, cell)
        }
        // Each block dips under its neighbour.
        c.fillStyle = flat
          ? b.linear(cx, 0, cx + cell, 0, '#00000055', '#00000000', '#00000055')
          : b.linear(0, cy, 0, cy + cell, '#00000055', '#00000000', '#00000055')
        c.fillRect(cx, cy, cell, cell)
      }
  })
}
function straw(b, rnd, x0, x1, y, len, n) {
  const { c } = b
  for (let i = 0; i < n; i++) {
    const x = rr(rnd, x0, x1),
      top = y - rnd() * len * 0.5,
      l = len * rr(rnd, 0.5, 1.1)
    line(c, x, top, x + rr(rnd, -5, 5), top + l, pick(rnd, ['#6e5526', '#8a6c31', '#a5854a', '#4d3a19', '#bc9c5c']), rr(rnd, 0.8, 2.2))
  }
}
function bambooWall(b, w, S, u, rnd) {
  const { c } = b
  weave(b, rnd, 0, 0, w, S, Math.max(14, u * 0.085))
  wash(b, 0, 0, w, S, 0, 0, 0, S, '#1a0f06b0', '#1a0f0640', '#1a0f0600', '#1a0f0660')
  // Wide open window onto paddies, hills and a low evening sun.
  const wx = w * 0.3,
    ww = w * 0.46,
    wy = S * 0.27,
    wh = S * 0.38
  clipRect(c, wx, wy, ww, wh, () => {
    wash(b, wx, wy, ww, wh, 0, wy, 0, wy + wh, '#4f5d7e', '#b5767a', '#eea25c', '#f6c878')
    const sx = wx + ww * 0.66,
      sy = wy + wh * 0.56
    glow(b, sx, sy, u * 0.5, '#ffd08a', 0.6)
    b.oval(sx, sy, u * 0.055, u * 0.055, '#ffe6b4')
    clouds(b, rnd, w, wy, wh * 0.35, 14, u * 0.12, u * 0.35, '#7c5a70', 0.55)
    ridge(b, rnd, wx, wx + ww, wy + wh * 0.68, wh * 0.18, wy + wh, '#7a5a66', { step: 0.22, smooth: true, rough: 0.08 })
    ridge(b, rnd, wx, wx + ww, wy + wh * 0.76, wh * 0.14, wy + wh, '#4c4650', { step: 0.18, smooth: true, rough: 0.12 })
    wash(b, wx, wy + wh * 0.76, ww, wh * 0.24, 0, wy + wh * 0.76, 0, wy + wh, '#6d6a3c', '#2c3420')
    for (let i = 1; i < 5; i++) line(c, wx, wy + wh * (0.76 + i * i * 0.012), wx + ww, wy + wh * (0.76 + i * i * 0.012), '#f4b86a55', 1)
    // Coconut palms against the light.
    for (const [px, ph, lean] of [[0.14, 0.72, 0.07], [0.27, 0.5, -0.05], [0.9, 0.62, -0.08]]) {
      const x = wx + ww * px,
        tx = x + ww * lean,
        ty = wy + wh * (1 - ph)
      c.strokeStyle = '#1e1a16'
      c.lineWidth = Math.max(2, u * 0.016)
      c.beginPath()
      c.moveTo(x, wy + wh)
      c.quadraticCurveTo(x, wy + wh * 0.6, tx, ty)
      c.stroke()
      for (let k = 0; k < 8; k++) frond(b, rnd, tx, ty, -Math.PI * 0.5 + (k - 3.5) * 0.62, wh * 0.26, '#1c2318', 0.55)
    }
  })
  // Window frame, sill, propped-up shutter and railing.
  const post = Math.max(7, u * 0.045)
  culm(b, rnd, wx - post, wy - post, post, wh + post * 2)
  culm(b, rnd, wx + ww, wy - post, post, wh + post * 2)
  culm(b, rnd, wx + ww * 0.5 - post * 0.3, wy, post * 0.6, wh, '#86672f')
  cylinder(b, wx - post * 2, wy - post, ww + post * 4, post, '#a8843f', 'h', 0.35)
  cylinder(b, wx - post * 2, wy + wh, ww + post * 4, post * 1.2, '#9c7838', 'h', 0.35)
  for (let x = wx + post; x < wx + ww - post; x += post * 2.2) cylinder(b, x, wy + wh * 0.8, post * 0.45, wh * 0.2, '#6c5124')
  cylinder(b, wx, wy + wh * 0.78, ww, post * 0.55, '#8a6a30', 'h')
  shaft(b, wx + ww * 0.62, wy + wh * 0.4, wx + ww * 0.3, S, ww * 0.18, ww * 0.34, '#ffb76a', 0.2)
  // Thatch eave hanging over the room, on a heavy bamboo beam.
  wash(b, 0, 0, w, S * 0.15, 0, 0, 0, S * 0.15, '#3a2a12', '#5a431f')
  straw(b, rnd, 0, w, S * 0.1, S * 0.11, Math.round(w * 1.4))
  cylinder(b, 0, S * 0.2, w, Math.max(8, u * 0.055), '#94712f', 'h', 0.3)
  for (let x = u * 0.2; x < w; x += u * 0.55) {
    c.strokeStyle = '#2c1c0a'
    c.lineWidth = 2
    for (let k = 0; k < 3; k++) line(c, x + k * 3, S * 0.2 - 2, x + k * 3 + 2, S * 0.2 + Math.max(8, u * 0.055) + 2, '#3a2810', 1.6)
  }
  for (const x of [w * 0.045, w * 0.955]) culm(b, rnd, x - post, 0, post * 2, S)
  // Paper lantern.
  const lx = w * 0.82,
    ly = S * 0.38,
    r = u * 0.075
  line(c, lx, S * 0.2, lx, ly - r * 1.3, '#24170a', 1.4)
  glow(b, lx, ly, u * 0.7, '#ff9d45', 0.42)
  b.oval(lx, ly, r, r * 1.25, b.radial(lx - r * 0.2, ly, 0, lx, ly, r * 1.3, '#fff0c4', '#f7b45a', '#a8561e'))
  for (const k of [-0.6, -0.2, 0.25, 0.65]) b.oval(lx, ly + r * k, r * Math.sqrt(1 - k * k * 0.6), r * 0.07, '#7a3c1255')
  block(b, lx - r * 0.5, ly - r * 1.45, r, r * 0.25, '#2c1a0c', { shadow: 0 })
  block(b, lx - r * 0.5, ly + r * 1.18, r, r * 0.22, '#2c1a0c', { shadow: 0 })
  // Conical hat on a peg.
  const hx = w * 0.17,
    hy = S * 0.42
  shade(b, hx + 6, hy + u * 0.03, u * 0.17, u * 0.07, 0.45)
  path(c, [[hx, hy - u * 0.09], [hx + u * 0.16, hy + u * 0.04], [hx - u * 0.16, hy + u * 0.04]], b.linear(hx - u * 0.16, 0, hx + u * 0.16, 0, '#e8cc88', '#c09c58', '#7c5e2e'), '#4a3618', 1.2)
  for (let k = -5; k <= 5; k++) line(c, hx, hy - u * 0.09, hx + (k / 5) * u * 0.155, hy + u * 0.038, '#6e522855', 1)
  b.oval(hx, hy + u * 0.042, u * 0.16, u * 0.018, '#7c5e2e')
  // Clay water jar with a coconut ladle, and a stack of woven baskets.
  const jx = w * 0.64,
    js = u * 0.11
  shade(b, jx, S, js * 1.6, js * 0.3, 0.6)
  c.beginPath()
  c.moveTo(jx - js * 0.5, S - js * 2.1)
  c.bezierCurveTo(jx - js * 1.4, S - js * 1.6, jx - js * 1.3, S - js * 0.3, jx - js * 0.6, S)
  c.lineTo(jx + js * 0.6, S)
  c.bezierCurveTo(jx + js * 1.3, S - js * 0.3, jx + js * 1.4, S - js * 1.6, jx + js * 0.5, S - js * 2.1)
  c.closePath()
  c.fillStyle = b.radial(jx - js * 0.5, S - js * 1.5, 0, jx, S - js, js * 2, '#c9855a', '#8a4e30', '#3c1f12')
  c.fill()
  b.oval(jx, S - js * 2.1, js * 0.55, js * 0.14, '#2a160c', 0, '#b87850', 2)
  line(c, jx + js * 0.1, S - js * 2.1, jx + js * 1.2, S - js * 2.7, '#5a3c1c', 3)
  for (let k = 0; k < 3; k++) {
    const bw = u * (0.24 - k * 0.04),
      by = S - k * u * 0.07,
      bx = w * 0.14
    path(c, [[bx - bw / 2, by - u * 0.075], [bx + bw / 2, by - u * 0.075], [bx + bw * 0.4, by], [bx - bw * 0.4, by]], k % 2 ? '#8a6a34' : '#a5834a', '#3a2810', 1.2)
    for (let x = bx - bw * 0.36; x < bx + bw * 0.4; x += 6) line(c, x, by - u * 0.072, x + 2, by - 2, '#4a341866', 1.4)
  }
  grain(c, 0, 0, w, S, 0.1)
}
function bambooFloor(b, w, h, S, F, u, rnd, mid) {
  floor(b, w, h, S, rnd, mid, { cols: ['#8a6a38', '#664c28', '#2c1f10'], kind: 'plank', tint: 0.3, joint: '#1c1206f0', pitch: 0.055, rows: 5 })
  pool(b, w * 0.42, S + (F - S) * 0.5, u * 1.1, u * 0.2, '#ffb060', 0.24)
}

// ---- 41  Japanese house at night -----------------------------------------------------------------
const WOOD = '#3a281b'
function beamH(b, x, y, w, h) {
  block(b, x, y, w, h, WOOD, { shadow: 0, r: 1 })
  grain(b.c, x, y, w, h, 0.22, 14, 1)
}
function beamV(b, x, y, w, h) {
  block(b, x, y, w, h, WOOD, { shadow: 0, r: 1 })
  grain(b.c, x, y, w, h, 0.22, 1, 14)
}
function shoji(b, rnd, x, y, w, h, lamp) {
  const { c } = b
  wash(b, x, y, w, h, x, y, x, y + h, '#c9b990', '#e8d6a8', '#b9a47c')
  clipRect(c, x, y, w, h, () => {
    glow(b, x + w * lamp, y + h * 0.62, Math.max(w, h) * 0.7, '#ffc473', 0.55)
    mottle(b, rnd, x, y, w, h, 30, 6, 26, ['#ffffff', '#8a7450'], 0.1)
  })
  grain(c, x, y, w, h, 0.12)
  const cols = Math.max(2, Math.round(w / 26)),
    rows = Math.max(4, Math.round((h * 0.78) / 30))
  for (let i = 0; i <= cols; i++) line(c, x + (w * i) / cols, y, x + (w * i) / cols, y + h * 0.78, '#4a3320cc', 1.6)
  for (let j = 0; j <= rows; j++) line(c, x, y + (h * 0.78 * j) / rows, x + w, y + (h * 0.78 * j) / rows, '#4a3320cc', 1.6)
  // Wooden kick panel and frame.
  beamH(b, x, y + h * 0.78, w, h * 0.22)
  c.strokeStyle = '#1e130b'
  c.lineWidth = 4
  c.strokeRect(x + 2, y + 2, w - 4, h - 4)
}
function japanWall(b, w, S, u, rnd) {
  const { c } = b
  // Earthen plaster.
  wash(b, 0, 0, w, S, 0, 0, 0, S, '#5d5647', '#8a7f68', '#7a705c')
  mottle(b, rnd, 0, 0, w, S, Math.round(w / 8), 8, u * 0.14, ['#2e2a20', '#c8bc9c'], 0.14)
  grain(c, 0, 0, w, S, 0.16)
  const top = S * 0.25,
    post = Math.max(8, u * 0.055)
  // Open engawa on the right: moonlit stone garden.
  const gx = w * 0.62,
    gw = w - gx,
    gh = S - top
  clipRect(c, gx, top, gw, gh, () => {
    wash(b, gx, top, gw, gh, 0, top, 0, top + gh * 0.55, '#0d1630', '#24365a', '#45607c')
    const mx = gx + gw * 0.6,
      my = top + gh * 0.14
    glow(b, mx, my, u * 0.34, '#cfe0ff', 0.45)
    b.oval(mx, my, u * 0.052, u * 0.052, '#eef2f6')
    ridge(b, rnd, gx, w, top + gh * 0.38, gh * 0.12, S, '#1d2c44', { step: 0.3, smooth: true, rough: 0.1 })
    // Garden wall with a tiled cap.
    wash(b, gx, top + gh * 0.4, gw, gh * 0.14, 0, top + gh * 0.4, 0, top + gh * 0.54, '#4c5560', '#2e3640')
    for (let x = gx; x < w; x += 11) b.oval(x, top + gh * 0.4, 7, 5, '#20272f')
    // Pine leaning over the wall.
    const tx = gx + gw * 0.86
    line(c, tx, top + gh * 0.66, tx - gw * 0.1, top + gh * 0.34, '#10151a', Math.max(4, u * 0.03))
    for (const [dx, dy, r] of [[-0.14, 0.3, 0.2], [0.02, 0.25, 0.17], [-0.26, 0.38, 0.14]])
      foliage(b, rnd, tx + gw * dx, top + gh * dy, gw * r, gh * 0.055, 160, ['#0e1c1c', '#17302c', '#24453c'], Math.max(4, u * 0.026))
    // Raked gravel.
    wash(b, gx, top + gh * 0.54, gw, gh * 0.46, 0, top + gh * 0.54, 0, S, '#59687a', '#8f9ba6')
    for (let i = 0; i < 11; i++) {
      const y = top + gh * 0.56 + i * i * gh * 0.0036 + i * 2
      c.strokeStyle = '#2f3b4a88'
      c.lineWidth = 1.2
      c.beginPath()
      for (let x = gx; x <= w; x += 8) c.lineTo(x, y + Math.sin(x * 0.045 + i * 0.5) * 2.4)
      c.stroke()
      c.strokeStyle = '#e4ecf433'
      c.beginPath()
      for (let x = gx; x <= w; x += 8) c.lineTo(x, y + 1.6 + Math.sin(x * 0.045 + i * 0.5) * 2.4)
      c.stroke()
    }
    // Rocks with moss.
    for (const [px, py, r] of [[0.3, 0.72, 0.13], [0.43, 0.75, 0.07], [0.82, 0.84, 0.1]]) {
      const x = gx + gw * px,
        y = top + gh * py,
        rw = gw * r
      shade(b, x + 4, y + 2, rw * 1.5, rw * 0.35, 0.55)
      path(c, [[x - rw, y], [x - rw * 0.7, y - rw * 0.7], [x - rw * 0.05, y - rw * 0.95], [x + rw * 0.65, y - rw * 0.55], [x + rw, y]], b.linear(x - rw, y - rw, x + rw, y, '#8b95a0', '#454f5a', '#232a32'))
      pool(b, x - rw * 0.2, y - rw * 0.75, rw * 0.45, rw * 0.16, '#56704a', 0.75, false)
    }
    // Stone lantern.
    const sx = gx + gw * 0.62,
      sy = top + gh * 0.72,
      s = u * 0.05
    shade(b, sx, sy, s * 2.4, s * 0.5, 0.5)
    const stone = '#69727a'
    block(b, sx - s * 0.9, sy - s * 0.4, s * 1.8, s * 0.4, stone, { shadow: 0 })
    block(b, sx - s * 0.4, sy - s * 2.2, s * 0.8, s * 1.8, stone, { shadow: 0 })
    block(b, sx - s * 0.9, sy - s * 3.3, s * 1.8, s * 1.1, stone, { shadow: 0 })
    c.fillStyle = '#ffd28a'
    c.fillRect(sx - s * 0.4, sy - s * 3.05, s * 0.8, s * 0.6)
    glow(b, sx, sy - s * 2.75, s * 5, '#ffb75e', 0.4)
    path(c, [[sx - s * 1.5, sy - s * 3.3], [sx, sy - s * 4.3], [sx + s * 1.5, sy - s * 3.3]], '#515a62')
  })
  // Engawa boards under the opening.
  wash(b, gx, S - gh * 0.07, gw, gh * 0.07, 0, S - gh * 0.07, 0, S, '#6a4b30', '#34231a')
  for (let x = gx; x < w; x += u * 0.1) line(c, x, S - gh * 0.07, x - 6, S, '#1c1209aa', 1.2)
  // Tokonoma alcove, centre: scroll, shelf and ikebana.
  const ax = w * 0.34,
    aw = w * 0.27
  wash(b, ax, top, aw, gh, ax, 0, ax + aw, 0, '#3d382c', '#6c634f', '#4a4335')
  wash(b, ax, top, aw, gh * 0.2, 0, top, 0, top + gh * 0.2, '#000000a0', '#00000000')
  const sw = Math.min(aw * 0.46, u * 0.3),
    sx = ax + aw * 0.5 - sw / 2,
    sy = top + gh * 0.08,
    sh = gh * 0.56
  line(c, sx + sw * 0.5, top, sx + 4, sy, '#1a120b', 1)
  line(c, sx + sw * 0.5, top, sx + sw - 4, sy, '#1a120b', 1)
  block(b, sx - 3, sy, sw + 6, sh, '#5c4a3a', { shadow: 0 })
  wash(b, sx + 3, sy + sh * 0.13, sw - 6, sh * 0.72, 0, sy, 0, sy + sh, '#e6dcc2', '#cbbf9f')
  // Ink circle and a small seal.
  c.strokeStyle = '#1d1b19'
  c.lineCap = 'round'
  for (let i = 0; i < 3; i++) {
    c.lineWidth = sw * (0.075 - i * 0.022)
    c.beginPath()
    c.arc(sx + sw * 0.5, sy + sh * 0.42, sw * (0.25 + i * 0.008), -1.2 + i * 0.5, 4.3 + i * 0.3)
    c.stroke()
  }
  c.fillStyle = '#93382a'
  c.fillRect(sx + sw * 0.64, sy + sh * 0.68, sw * 0.12, sw * 0.12)
  cylinder(b, sx - 7, sy + sh - 2, sw + 14, 5, '#2a1b10', 'h')
  beamH(b, ax, S - gh * 0.16, aw, gh * 0.05)
  wash(b, ax, S - gh * 0.11, aw, gh * 0.11, 0, S - gh * 0.11, 0, S, '#241a10', '#3c2c1c')
  const vx = ax + aw * 0.76,
    vy = S - gh * 0.16,
    vs = u * 0.045
  path(c, [[vx - vs, vy], [vx - vs * 1.25, vy - vs * 1.3], [vx - vs * 0.45, vy - vs * 2.2], [vx + vs * 0.45, vy - vs * 2.2], [vx + vs * 1.25, vy - vs * 1.3], [vx + vs, vy]], b.linear(vx - vs, 0, vx + vs, 0, '#5d7a72', '#33504a', '#16262a'))
  c.strokeStyle = '#2a1c10'
  c.lineWidth = 1.8
  c.beginPath()
  c.moveTo(vx, vy - vs * 2.2)
  c.quadraticCurveTo(vx - vs, vy - vs * 4.4, vx - vs * 3, vy - vs * 4.8)
  c.moveTo(vx - vs * 0.6, vy - vs * 3.5)
  c.quadraticCurveTo(vx + vs * 0.6, vy - vs * 4.6, vx + vs * 0.7, vy - vs * 5.8)
  c.stroke()
  for (const [dx, dy] of [[-3, -4.8], [-2.2, -4.5], [-1.4, -4.3], [0.7, -5.8], [0.35, -5]]) {
    for (let k = 0; k < 5; k++) b.oval(vx + vs * dx + Math.cos(k * 1.26) * 2.6, vy + vs * dy + Math.sin(k * 1.26) * 2.6, 2.4, 2.4, '#e8c4c0')
    b.oval(vx + vs * dx, vy + vs * dy, 1.4, 1.4, '#c4883c')
  }
  // Shoji screens with a lamp behind them, on the left.
  const jw = ax - post
  shoji(b, rnd, 0, top, jw * 0.52, gh, 0.9)
  shoji(b, rnd, jw * 0.52, top, jw * 0.48, gh, 0.15)
  // Timber frame: ranma transom, lintel and posts.
  wash(b, 0, S * 0.1, w, top - S * 0.1, 0, S * 0.1, 0, top, '#2a1d12', '#4a3524')
  for (let x = 4; x < w; x += Math.max(9, u * 0.045)) line(c, x, S * 0.12, x, top - 3, '#b9935a88', 2.4)
  line(c, 0, (S * 0.1 + top) / 2, w, (S * 0.1 + top) / 2, '#b9935a66', 2)
  beamH(b, -4, S * 0.075, w + 8, S * 0.035)
  beamH(b, -4, top - S * 0.02, w + 8, S * 0.03)
  wash(b, 0, 0, w, S * 0.075, 0, 0, 0, S * 0.075, '#170f08', '#35261a')
  for (const x of [ax - post, ax + aw, w - post]) beamV(b, x, top, post, gh)
  // Andon floor lamp.
  const lx = w * 0.1,
    lw = u * 0.14,
    lh = u * 0.24
  shade(b, lx, S, lw, lw * 0.22, 0.55)
  glow(b, lx, S - lh * 0.65, u * 0.75, '#ffb25a', 0.44)
  wash(b, lx - lw / 2, S - lh, lw, lh * 0.82, lx - lw / 2, 0, lx + lw / 2, 0, '#e7b86a', '#fff0c4', '#d89a4c')
  c.strokeStyle = '#2a190c'
  c.lineWidth = 2.4
  c.strokeRect(lx - lw / 2, S - lh, lw, lh * 0.82)
  line(c, lx, S - lh, lx, S - lh * 0.18, '#2a190c', 1.4)
  for (const k of [-0.5, 0.5]) line(c, lx + lw * k, S - lh * 1.08, lx + lw * k * 1.15, S, '#2a190c', 3)
}
function japanFloor(b, w, h, S, F, u, rnd, mid) {
  const { c } = b
  wash(b, 0, S, w, h - S, 0, S, 0, h, '#8d8558', '#6c653f', '#302c1a')
  mid()
  // Tatami: perspective mats with woven ribs and dark cloth borders.
  const d = h - S,
    vx = w / 2,
    rows = [0, 0.09, 0.22, 0.4, 0.66, 1],
    pw = Math.max(110, w * 0.34)
  const X = (k, y) => vx + k * pw * (0.42 + 0.58 * ((y - S) / d))
  for (let r = 0; r < rows.length - 1; r++) {
    const y0 = S + d * rows[r],
      y1 = S + d * rows[r + 1],
      off = r % 2 ? 0.5 : 0
    for (let k = -6; k < 6; k++) {
      const quad = [[X(k + off, y0), y0], [X(k + 1 + off, y0), y0], [X(k + 1 + off, y1), y1], [X(k + off, y1), y1]]
      path(c, quad, al((k + r) % 2 ? '#e8dfa8' : '#2a2a10', 0.1))
      for (let y = y0 + 2.5; y < y1; y += 3.2) line(c, X(k + off, y), y, X(k + 1 + off, y), y, '#3f3a1e22', 1)
      line(c, quad[0][0], y0, quad[3][0], y1, '#1f2a2cee', Math.max(2, 4 * rows[r + 1] + 1.5))
      line(c, quad[0][0] + 3, y0, quad[3][0] + 4, y1, '#c8b87a55', 1)
    }
    line(c, 0, y0, w, y0, '#1f2a2ccc', 1.6)
  }
  speckle(c, rnd, 0, S, w, d, Math.min(1200, Math.round((w * d) / 300)), ['#00000030', '#fff4c022'], 1.2)
  grain(c, 0, S, w, d, 0.12, 5, 1)
  pool(b, w * 0.16, S + (F - S) * 0.45, u * 0.8, u * 0.16, '#ffb45c', 0.32)
  pool(b, w * 0.82, S + (F - S) * 0.4, u * 0.8, u * 0.16, '#8fb0e0', 0.2)
}

// ---- 42  Haunted restroom ------------------------------------------------------------------------
function crack(c, rnd, x, y, len, angle, depth = 2) {
  c.strokeStyle = '#0f120fdd'
  c.lineWidth = depth * 0.8
  c.beginPath()
  c.moveTo(x, y)
  for (let i = 0; i < 6; i++) {
    angle += rr(rnd, -0.7, 0.7)
    x += Math.cos(angle) * len * 0.17
    y += Math.sin(angle) * len * 0.17
    c.lineTo(x, y)
  }
  c.stroke()
  if (depth > 1) crack(c, rnd, x - Math.cos(angle) * len * 0.5, y - Math.sin(angle) * len * 0.5, len * 0.55, angle + 1.1, depth - 1)
}
function drip(b, rnd, x, y, len, width, col) {
  const { c } = b
  c.save()
  for (let i = 0; i < 5; i++) {
    const dx = x + rr(rnd, -width, width),
      l = len * rr(rnd, 0.4, 1),
      lw = rr(rnd, 1.5, width * 0.6)
    c.fillStyle = b.linear(0, y, 0, y + l, al(col, 0.55), al(col, 0.28), al(col, 0))
    c.fillRect(dx - lw / 2, y, lw, l)
  }
  pool(b, x, y, width * 1.6, width * 0.9, col, 0.5, false)
  c.restore()
}
function hauntedWall(b, w, S, u, rnd) {
  const { c } = b
  const tile = Math.max(17, u * 0.1)
  wash(b, 0, 0, w, S, 0, 0, 0, S, '#3d463f', '#515a50', '#444b42')
  mottle(b, rnd, 0, 0, w, S * 0.3, 40, 10, u * 0.2, ['#141a14', '#6a6f58'], 0.22)
  masonry(b, rnd, 0, S * 0.3, w, S * 0.7, tile, tile, ['#8a958a', '#7f8b80', '#939c8e', '#747f74', '#868d7c'], { grout: '#2b2e24', gap: 2, bond: 0, lit: 0.1, dark: 0.24 })
  // Missing and broken tiles.
  for (let i = 0; i < 9; i++) {
    const x = Math.floor(rr(rnd, 0, w / tile)) * tile,
      y = S * 0.3 + Math.floor(rr(rnd, 0, (S * 0.6) / tile)) * tile
    path(c, [[x + 2, y + 2], [x + tile - 2, y + 2], [x + tile - 2, y + tile * rr(rnd, 0.35, 0.9)], [x + 2, y + tile - 2]], '#3a3b30')
  }
  block(b, -4, S * 0.285, w + 8, S * 0.025, '#4e584c', { shadow: 0 })
  mottle(b, rnd, 0, S * 0.3, w, S * 0.7, 46, 10, u * 0.22, ['#3b3a1c', '#1c2418', '#6a5228'], 0.3)
  speckle(c, rnd, 0, S * 0.3, w, S * 0.7, Math.round(w * 2), ['#14180e88', '#4a3c1c66'], 1.8)
  grain(c, 0, 0, w, S, 0.2)
  for (const [x, y, l] of [[0.16, 0.31, 0.4], [0.47, 0.31, 0.24], [0.73, 0.31, 0.5], [0.92, 0.31, 0.3]])
    drip(b, rnd, w * x, S * y, S * l, u * 0.05, '#5a3c14')
  crack(c, rnd, w * 0.06, S * 0.36, u * 0.55, 0.9, 3)
  crack(c, rnd, w * 0.8, S * 0.3, u * 0.6, 2.0, 3)
  crack(c, rnd, w * 0.5, S * 0.72, u * 0.35, 0.3, 2)
  // Exposed pipe with a leaking joint.
  const pt = Math.max(6, u * 0.035)
  cylinder(b, 0, S * 0.17, w, pt, '#5c4a3a', 'h', 0.2)
  cylinder(b, w * 0.9, S * 0.17, pt, S * 0.83, '#574636', 'v', 0.2)
  for (const x of [w * 0.12, w * 0.4, w * 0.9]) block(b, x - pt * 0.3, S * 0.17 - 2, pt * 1.6, pt + 4, '#3a2c20', { shadow: 0 })
  mottle(b, rnd, 0, S * 0.16, w, pt * 2, 40, 2, 8, ['#8a4a20'], 0.5)
  drip(b, rnd, w * 0.4, S * 0.19, S * 0.3, u * 0.025, '#54280c')
  // Clouded, broken mirror.
  const mw = u * 0.34,
    mh = u * 0.42,
    mx = w * 0.24,
    my = S * 0.36
  shade(b, mx + 6, my + mh * 0.6, mw * 0.8, mh * 0.6, 0.5)
  block(b, mx - mw / 2 - 5, my - 5, mw + 10, mh + 10, '#2c251c', { shadow: 0 })
  wash(b, mx - mw / 2, my, mw, mh, mx - mw / 2, my, mx + mw / 2, my + mh, '#5d6f6c', '#2c3a3a', '#48585a', '#1c2626')
  clipRect(c, mx - mw / 2, my, mw, mh, () => {
    mottle(b, rnd, mx - mw / 2, my, mw, mh, 16, 6, mw * 0.3, ['#8a7a4a', '#0a100e'], 0.35)
    path(c, [[mx - mw * 0.1, my + mh * 0.45], [mx + mw * 0.2, my + mh], [mx - mw * 0.02, my + mh]], '#0b0f0e')
    const cx = mx - mw * 0.1,
      cy = my + mh * 0.45
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + rr(rnd, -0.2, 0.2)
      line(c, cx, cy, cx + Math.cos(a) * mw, cy + Math.sin(a) * mw, '#c8d8d0aa', 1)
    }
  })
  // Stall partition with its door ajar onto black.
  const dx = w * 0.69,
    dw = Math.max(u * 0.34, w * 0.16),
    dy = S * 0.4
  c.fillStyle = '#060807'
  c.fillRect(dx, dy, dw, S - dy - 6)
  boards(b, rnd, dx + dw * 0.3, dy, dw * 0.7, S - dy - 10, dw * 0.24, ['#3f544a', '#384b42', '#465a4e'])
  mottle(b, rnd, dx + dw * 0.3, dy, dw * 0.7, S - dy, 22, 6, dw * 0.3, ['#5a3a18', '#10160f'], 0.4)
  b.oval(dx + dw * 0.4, dy + (S - dy) * 0.45, 3, 3, '#8a7a58')
  cylinder(b, dx - 5, dy - 8, 6, S - dy + 8, '#3c463e')
  cylinder(b, dx + dw, dy - 8, 6, S - dy + 8, '#3c463e')
  cylinder(b, dx - 5, dy - 8, dw + 11, 6, '#465048', 'h')
  // The bare bulb on its cord.
  const [lx, ly] = bulbAt(w, S)
  line(c, lx, 0, lx, ly - u * 0.045, '#0c0c0a', 1.8)
  block(b, lx - u * 0.016, ly - u * 0.055, u * 0.032, u * 0.04, '#3c3830', { shadow: 0 })
  glow(b, lx, ly, u * 0.9, '#d9e0a0', 0.34)
  glow(b, lx, ly, u * 0.16, '#fff6c8', 0.8)
  b.oval(lx, ly, u * 0.028, u * 0.036, '#fffbe0')
  // Cobwebs in the corners.
  for (const [x, dir] of [[0, 1], [w, -1]]) {
    const r = u * 0.45
    c.strokeStyle = '#d8ded055'
    c.lineWidth = 0.8
    for (let i = 0; i <= 5; i++) line(c, x, 0, x + dir * Math.cos((i / 5) * 1.57) * r, Math.sin((i / 5) * 1.57) * r, '#d8ded04d', 0.8)
    for (let k = 1; k < 6; k++) {
      c.beginPath()
      for (let i = 0; i <= 5; i++) {
        const a = (i / 5) * 1.57,
          rad = (r * k) / 6 - (i % 2) * 3
        c.lineTo(x + dir * Math.cos(a) * rad, Math.sin(a) * rad)
      }
      c.stroke()
    }
  }
  wash(b, 0, S * 0.8, w, S * 0.2, 0, S * 0.8, 0, S, '#10140c00', '#10140caa')
}
function hauntedFloor(b, w, h, S, F, u, rnd, mid) {
  const { c } = b
  floor(b, w, h, S, rnd, mid, { cols: ['#56584a', '#3c3e32', '#161710'], tint: 0.24, joint: '#0e100add', pitch: 0.09, rows: 6, rough: 0.24 })
  mottle(b, rnd, 0, S, w, h - S, 30, 12, u * 0.25, ['#2a2008', '#0a0c06', '#4a1e0a'], 0.3)
  for (const [x, k, r] of [[0.66, 0.5, 0.42], [0.36, 1.25, 0.3], [0.9, 0.2, 0.22]]) {
    pool(b, w * x, S + (F - S) * k, u * r, u * r * 0.16, '#05100c', 0.75, false)
    pool(b, w * x + u * r * 0.2, S + (F - S) * k - 2, u * r * 0.4, u * r * 0.04, '#bfd8c0', 0.3)
  }
  for (let i = 0; i < 6; i++) crack(c, rnd, rnd() * w, S + rnd() * (h - S) * 0.5, u * 0.22, rr(rnd, -0.4, 0.4), 1)
  // Floor drain.
  const dx = w * 0.46,
    dy = S + (F - S) * 0.72
  b.oval(dx, dy, u * 0.075, u * 0.02, '#14150f', 0, '#6a6c5a', 2)
  for (let k = -2; k <= 2; k++) line(c, dx + k * u * 0.022, dy - u * 0.014, dx + k * u * 0.022, dy + u * 0.014, '#6a6c5a', 1)
}

const room = (wall, floorFn, refl, rd = 0.5) => ({ wall, floor: floorFn, refl, rd })
export const HOME_ROOMS = [
  room(bambooWall, bambooFloor, 0.1),
  room(japanWall, japanFloor, 0.1),
  room(hauntedWall, hauntedFloor, 0.18, 0.55),
]
