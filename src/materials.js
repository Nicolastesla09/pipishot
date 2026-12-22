// Materials and lighting for the code-painted backdrops. Everything runs once, when the static
// backdrop layer is painted: seeded noise, gradients and paths only (no filters, no shadowBlur).
import { prng } from './paint.js'

export const TAU = Math.PI * 2
export const al = (col, a) =>
  col.slice(0, 7) + Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0')
export const pick = (rnd, list) => list[Math.floor(rnd() * list.length) % list.length]
export const rr = (rnd, a, b) => a + (b - a) * rnd()

// ---- Grain ---------------------------------------------------------------------------------------
// One tile of black/white noise, shared by surface texture and the final film grain.
let noiseTile
function noise() {
  if (noiseTile) return noiseTile
  const n = 192
  noiseTile = document.createElement('canvas')
  noiseTile.width = noiseTile.height = n
  const g = noiseTile.getContext('2d')
  const d = g.createImageData(n, n)
  const rnd = prng(90210)
  for (let i = 0; i < d.data.length; i += 4) {
    const v = rnd() + rnd() - 1
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v > 0 ? 255 : 0
    d.data[i + 3] = Math.round(Math.abs(v) * 255)
  }
  g.putImageData(d, 0, 0)
  return noiseTile
}
// Surface grain over a rectangle. `sx`/`sy` stretch the noise: a tall sy gives vertical wood or
// brushed-metal streaks.
export function grain(c, x, y, w, h, a, sx = 1, sy = sx) {
  if (w <= 0 || h <= 0) return
  c.save()
  c.beginPath()
  c.rect(x, y, w, h)
  c.clip()
  c.globalAlpha = a * 0.7
  c.translate(x, y)
  c.scale(sx, sy)
  c.fillStyle = c.createPattern(noise(), 'repeat')
  c.fillRect(0, 0, w / sx, h / sy)
  c.restore()
}
// Fine film grain in device pixels, baked over the whole finished backdrop.
export function filmGrain(c, a) {
  c.save()
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.globalAlpha = a
  c.fillStyle = c.createPattern(noise(), 'repeat')
  c.fillRect(0, 0, c.canvas.width, c.canvas.height)
  c.restore()
}

// ---- Light ---------------------------------------------------------------------------------------
// Soft round glow (additive by default): light sources bloom without neon outlines.
export function glow(b, x, y, r, col, a = 1, add = true) {
  const { c } = b
  c.save()
  if (add) c.globalCompositeOperation = 'lighter'
  c.fillStyle = b.radial(x, y, 0, x, y, r, al(col, a), al(col, a * 0.55), al(col, a * 0.18), al(col, 0))
  c.fillRect(x - r, y - r, r * 2, r * 2)
  c.restore()
}
// Elliptical pool of light (or shadow) lying on a surface.
export function pool(b, x, y, rx, ry, col, a, add = true) {
  const { c } = b
  c.save()
  c.translate(x, y)
  c.scale(1, ry / rx)
  glow(b, 0, 0, rx, col, a, add)
  c.restore()
}
export const shade = (b, x, y, rx, ry, a = 0.45) => pool(b, x, y, rx, ry, '#000000', a, false)
// Feathered light shaft from a narrow opening to a wide landing.
export function shaft(b, x0, y0, x1, y1, h0, h1, col, a) {
  const { c } = b
  c.save()
  c.globalCompositeOperation = 'lighter'
  for (const k of [1, 0.74, 0.5, 0.28]) {
    c.beginPath()
    c.moveTo(x0 - h0 * k, y0)
    c.lineTo(x0 + h0 * k, y0)
    c.lineTo(x1 + h1 * k, y1)
    c.lineTo(x1 - h1 * k, y1)
    c.closePath()
    c.fillStyle = b.linear(x0, y0, x1, y1, al(col, a * 0.34), al(col, a * 0.14), al(col, 0))
    c.fill()
  }
  c.restore()
}
export function wash(b, x, y, w, h, x0, y0, x1, y1, ...cols) {
  b.c.fillStyle = b.linear(x0, y0, x1, y1, ...cols)
  b.c.fillRect(x, y, w, h)
}
// Ambient occlusion where a wall meets the ceiling, the floor and the side corners.
export function occlude(b, w, S, strength = 1) {
  const k = strength
  wash(b, 0, 0, w, S * 0.2, 0, 0, 0, S * 0.2, al('#05070a', 0.5 * k), al('#05070a', 0.14 * k), al('#05070a', 0))
  wash(b, 0, S * 0.86, w, S * 0.14, 0, S * 0.86, 0, S, al('#05070a', 0), al('#05070a', 0.1 * k), al('#05070a', 0.42 * k))
  const cw = Math.min(w * 0.14, S * 0.45)
  wash(b, 0, 0, cw, S, 0, 0, cw, 0, al('#05070a', 0.4 * k), al('#05070a', 0))
  wash(b, w - cw, 0, cw, S, w, 0, w - cw, 0, al('#05070a', 0.4 * k), al('#05070a', 0))
}

// ---- Surfaces ------------------------------------------------------------------------------------
// Uneven plaster, concrete, stone: many faint soft blotches.
export function mottle(b, rnd, x, y, w, h, n, r0, r1, cols, a = 0.12) {
  const { c } = b
  c.save()
  c.beginPath()
  c.rect(x, y, w, h)
  c.clip()
  for (let i = 0; i < n; i++) {
    const px = x + rnd() * w,
      py = y + rnd() * h,
      r = rr(rnd, r0, r1),
      col = pick(rnd, cols)
    c.fillStyle = b.radial(px, py, 0, px, py, r, al(col, a), al(col, a * 0.5), al(col, 0))
    c.fillRect(px - r, py - r, r * 2, r * 2)
  }
  c.restore()
}
export function speckle(c, rnd, x, y, w, h, n, cols, size = 1.3) {
  for (let i = 0; i < n; i++) {
    c.fillStyle = cols[i % cols.length]
    const s = size * (0.5 + rnd())
    c.fillRect(x + rnd() * w, y + rnd() * h, s, s)
  }
}
// Masonry / tiling in running bond: each unit has its own tone, a lit top edge and a shaded foot.
export function masonry(b, rnd, x, y, w, h, tw, th, tones, { grout = '#1c1a18', gap = 1.5, bond = 0.5, jitter = 0, lit = 0.12, dark = 0.2, r = 1 } = {}) {
  const { c } = b
  c.save()
  c.beginPath()
  c.rect(x, y, w, h)
  c.clip()
  c.fillStyle = grout
  c.fillRect(x, y, w, h)
  for (let yy = y, row = 0; yy < y + h; yy += th, row++) {
    for (let xx = x - tw * (1 - ((row * bond) % 1)); xx < x + w; ) {
      const ww = tw * (1 + rr(rnd, -jitter, jitter))
      c.fillStyle = pick(rnd, tones)
      c.beginPath()
      c.roundRect(xx + gap / 2, yy + gap / 2, ww - gap, th - gap, r)
      c.fill()
      c.fillStyle = al('#ffffff', lit * (0.5 + rnd()))
      c.fillRect(xx + gap / 2 + r, yy + gap / 2, ww - gap - r * 2, 1)
      c.fillStyle = al('#000000', dark * (0.5 + rnd()))
      c.fillRect(xx + gap / 2 + r, yy + th - gap / 2 - 1.4, ww - gap - r * 2, 1.4)
      xx += ww
    }
  }
  c.restore()
}
// Vertical timber boards with grain, seams and the odd knot.
export function boards(b, rnd, x, y, w, h, bw, tones, { seam = '#120a05' } = {}) {
  const { c } = b
  for (let xx = x; xx < x + w; ) {
    const ww = bw * rr(rnd, 0.8, 1.2)
    const tone = pick(rnd, tones)
    c.fillStyle = b.linear(xx, 0, xx + ww, 0, tone, tone, al('#000000', 0.55))
    c.fillStyle = tone
    c.fillRect(xx, y, ww, h)
    wash(b, xx, y, ww, h, xx, 0, xx + ww, 0, '#ffffff0d', '#00000000', '#00000030')
    c.lineWidth = 1
    for (let k = 0; k < 5; k++) {
      const gx = xx + rr(rnd, 0.1, 0.9) * ww
      c.strokeStyle = al(rnd() > 0.4 ? '#1a0d04' : '#ffd9a0', rr(rnd, 0.08, 0.2))
      c.beginPath()
      c.moveTo(gx, y)
      c.bezierCurveTo(gx + rr(rnd, -4, 4), y + h * 0.33, gx + rr(rnd, -4, 4), y + h * 0.66, gx + rr(rnd, -3, 3), y + h)
      c.stroke()
    }
    if (rnd() > 0.6) {
      const kx = xx + ww * rr(rnd, 0.25, 0.75),
        ky = y + h * rnd()
      b.oval(kx, ky, ww * 0.09, ww * 0.2, '#2a150888')
      b.oval(kx, ky, ww * 0.18, ww * 0.42, null, 0, '#2a150844', 1)
    }
    c.fillStyle = al(seam, 0.85)
    c.fillRect(xx, y, 1.6, h)
    c.fillStyle = '#ffffff14'
    c.fillRect(xx + 1.6, y, 1, h)
    xx += ww
  }
  grain(c, x, y, w, h, 0.1, 1, 9)
}
// A cylinder shaded across its width (pipes, posts, rails). `dir` 'v' = upright, 'h' = lying.
export function cylinder(b, x, y, w, h, base, dir = 'v', gloss = 0.3) {
  const { c } = b
  c.fillStyle = base
  c.fillRect(x, y, w, h)
  const g = dir === 'v' ? b.linear(x, 0, x + w, 0, '#00000099', al('#ffffff', gloss), '#00000000', '#00000066', '#000000b0')
    : b.linear(0, y, 0, y + h, '#00000077', al('#ffffff', gloss), '#00000000', '#00000077', '#000000bb')
  c.fillStyle = g
  c.fillRect(x, y, w, h)
}
// A lit box: front face with a top highlight, a darker right side and a contact shadow.
export function block(b, x, y, w, h, col, { r = 2, shadow = 0.45, side = 0.3 } = {}) {
  const { c } = b
  if (shadow) shade(b, x + w * 0.55, y + h, w * 0.75, Math.max(5, w * 0.1), shadow)
  c.fillStyle = col
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fill()
  c.fillStyle = b.linear(x, y, x + w, y + h, '#ffffff1f', '#ffffff00', al('#000000', side))
  c.fill()
  c.fillStyle = '#ffffff30'
  c.fillRect(x + r, y, w - r * 2, 1.2)
}
export function path(c, pts, fill, stroke, lw = 1) {
  c.beginPath()
  for (const [x, y] of pts) c.lineTo(x, y)
  if (fill) {
    c.closePath()
    c.fillStyle = fill
    c.fill()
  }
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = lw
    c.stroke()
  }
}

// ---- Distance ------------------------------------------------------------------------------------
// Jagged ridge (mountains, dunes, cliffs) filled down to `foot`. Returns the crest points.
export function ridge(b, rnd, x0, x1, y, amp, foot, fill, { step = 0.09, rough = 0.28, smooth = false } = {}) {
  const { c } = b
  const span = x1 - x0,
    pts = []
  const dx = Math.max(14, span * step)
  let up = rnd() > 0.5
  for (let x = x0 - dx; x < x1 + dx * 2; x += dx * rr(rnd, 0.6, 1.3)) {
    up = !up
    pts.push([x, y - amp * (up ? rr(rnd, 0.6, 1) : rr(rnd, 0, 0.35))])
  }
  const fine = []
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i],
      [bx, by] = pts[i + 1]
    for (let k = 0; k < 5; k++) {
      const t = k / 5,
        s = smooth ? (1 - Math.cos(t * Math.PI)) / 2 : t
      fine.push([ax + (bx - ax) * t, ay + (by - ay) * s + (k ? rr(rnd, -1, 1) * amp * rough * 0.2 : 0)])
    }
  }
  path(c, [...fine, [x1 + dx * 2, foot], [x0 - dx, foot]], fill)
  return fine
}
// City skyline layer with window rows; haze comes from the colours the caller picks.
export function skyline(b, rnd, w, base, foot, hMin, hMax, wMin, wMax, body, win, lit, ws) {
  const { c } = b
  for (let x = -6; x < w; ) {
    const bw = rr(rnd, wMin, wMax),
      bh = rr(rnd, hMin, hMax),
      by = base - bh
    c.fillStyle = body
    c.fillRect(x, by, bw, foot - by)
    if (rnd() > 0.6) c.fillRect(x + bw * 0.25, by - bh * 0.1, bw * 0.5, bh * 0.1)
    if (rnd() > 0.75) c.fillRect(x + bw * 0.5, by - bh * 0.28, 1.4, bh * 0.28)
    wash(b, x, by, bw, foot - by, x, 0, x + bw, 0, '#ffffff14', '#ffffff00', '#00000030')
    if (lit) {
      for (let wy = by + ws; wy < base - ws; wy += ws * 1.8) {
        const floorLit = rnd() > 0.8 ? 0.3 : 0
        for (let wx = x + ws * 0.7; wx < x + bw - ws; wx += ws * 1.4) {
          if (rnd() < lit + floorLit) {
            c.fillStyle = al(win, rr(rnd, 0.25, 0.85))
            c.fillRect(wx, wy, ws * 0.7, ws)
          }
        }
      }
    }
    x += bw + rr(rnd, -bw * 0.1, bw * 0.2)
  }
}
// Soft cloud bank built from flattened radial puffs.
export function clouds(b, rnd, w, y, h, n, r0, r1, col, a) {
  for (let i = 0; i < n; i++) {
    const x = rnd() * w,
      py = y + rnd() * h,
      r = rr(rnd, r0, r1)
    pool(b, x, py, r, r * rr(rnd, 0.16, 0.3), col, a * rr(rnd, 0.5, 1), false)
  }
}
// A clump of leaves: a plant made of many small tilted blades.
export function foliage(b, rnd, x, y, rx, ry, n, cols, leaf) {
  const { c } = b
  for (let i = 0; i < n; i++) {
    const a = rnd() * TAU,
      d = Math.sqrt(rnd())
    c.fillStyle = cols[Math.min(cols.length - 1, Math.floor((i / n) * cols.length))]
    c.beginPath()
    c.ellipse(x + Math.cos(a) * d * rx, y + Math.sin(a) * d * ry, leaf * rr(rnd, 0.7, 1.4), leaf * rr(rnd, 0.25, 0.45), rr(rnd, -1.2, 1.2), 0, TAU)
    c.fill()
  }
}
// Long arching frond (palm, fern).
export function frond(b, rnd, x, y, angle, len, col, droop = 0.5) {
  const { c } = b
  const ex = x + Math.cos(angle) * len,
    ey = y + Math.sin(angle) * len + len * droop * 0.6,
    mx = x + Math.cos(angle) * len * 0.55,
    my = y + Math.sin(angle) * len * 0.75
  c.strokeStyle = col
  c.lineCap = 'round'
  c.lineWidth = Math.max(1, len * 0.018)
  c.beginPath()
  c.moveTo(x, y)
  c.quadraticCurveTo(mx, my, ex, ey)
  c.stroke()
  c.lineWidth = Math.max(1, len * 0.022)
  c.beginPath()
  for (let i = 2; i < 18; i++) {
    const t = i / 18,
      px = (1 - t) * (1 - t) * x + 2 * t * (1 - t) * mx + t * t * ex,
      py = (1 - t) * (1 - t) * y + 2 * t * (1 - t) * my + t * t * ey,
      l = len * 0.2 * Math.sin(t * Math.PI) * rr(rnd, 0.8, 1.15)
    c.moveTo(px, py)
    c.lineTo(px + Math.cos(angle) * l * 0.6, py + l)
    c.moveTo(px, py)
    c.lineTo(px + Math.cos(angle) * l * 0.9 + l * 0.25 * Math.sin(angle), py - l * 0.45)
  }
  c.stroke()
}

// ---- Floors --------------------------------------------------------------------------------------
// Perspective floor. `mid` paints the faded wall reflection between the base colour and the joints.
export function floor(b, w, h, S, rnd, mid, o) {
  const { c } = b
  const { cols, kind = 'tile', pitch = 0.16, rows = 7, joint = '#05060799', tint = 0.07, gloss = 0, rough = 0.14 } = o
  wash(b, 0, S, w, h - S, 0, S, 0, h, ...cols)
  mid()
  const vx = w * 0.5,
    d = h - S,
    top = 0.34,
    pw = Math.max(44, w * pitch),
    n = Math.ceil(w / 2 / (pw * top)) + 1
  const rowY = (i) => S + d * Math.pow(i / rows, 1.6)
  const colX = (k, y) => vx + k * pw * (top + (1 - top) * ((y - S) / d))
  if (kind === 'tile' || kind === 'slab' || kind === 'plank') {
    for (let k = -n; k < n; k++) {
      let i = 0
      const off = kind === 'plank' ? rnd() : 0
      while (i < rows) {
        const step = kind === 'plank' ? 2 : 1
        const y0 = rowY(Math.max(0, i - off)),
          y1 = rowY(Math.min(rows, i + step - off))
        const v = rnd() * 2 - 1
        path(c, [[colX(k, y0), y0], [colX(k + 1, y0), y0], [colX(k + 1, y1), y1], [colX(k, y1), y1]], al(v > 0 ? '#ffffff' : '#000000', Math.abs(v) * tint * 0.55))
        if (kind !== 'slab' || i % 2 === 0) {
          c.fillStyle = joint
          c.fillRect(colX(k, y0), y0, colX(k + 1, y0) - colX(k, y0), 1)
        }
        i += step
      }
      if (kind === 'plank') {
        c.strokeStyle = al('#000000', 0.16)
        c.lineWidth = 1
        for (let j = 1; j < 4; j++) {
          c.beginPath()
          c.moveTo(colX(k + j / 4, S), S)
          c.lineTo(colX(k + j / 4 + rr(rnd, -0.08, 0.08), h), h)
          c.stroke()
        }
      }
    }
    c.strokeStyle = joint
    c.lineWidth = 1.4
    c.beginPath()
    for (let k = -n; k <= n; k++) {
      c.moveTo(colX(k, S), S)
      c.lineTo(colX(k, h), h)
    }
    c.stroke()
    c.strokeStyle = '#ffffff12'
    c.lineWidth = 1
    c.beginPath()
    for (let k = -n; k <= n; k++) {
      c.moveTo(colX(k, S) + 1.4, S)
      c.lineTo(colX(k, h) + 2, h)
    }
    c.stroke()
  }
  // Wear, stains and grit.
  mottle(b, rnd, 0, S, w, d, 26, 18, Math.max(40, w * 0.08), ['#000000', '#000000', '#ffffff'], 0.08)
  speckle(c, rnd, 0, S, w, d, Math.min(1500, Math.round((w * d) / 260)), ['#00000040', '#ffffff1c'], 1.3)
  grain(c, 0, S, w, d, rough, 2, 1)
  if (gloss) wash(b, 0, S, w, d * 0.3, 0, S, 0, S + d * 0.3, al('#dfe8ee', gloss), al('#dfe8ee', 0))
}
