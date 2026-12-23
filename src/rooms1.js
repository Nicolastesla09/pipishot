// Code-painted rooms 4-9. Same contract as rooms2.js: `wall` paints a w x S bitmap (also mirrored
// into the floor), `floor` paints below the seam. Painted once into the static backdrop.
import { brushes } from './paint.js'
import {
  TAU, al, rr, pick, glow, pool, shade, shaft, wash, mottle, speckle, grain, masonry, boards,
  cylinder, block, path, ridge, skyline, clouds, floor,
} from './materials.js'

// An arched opening as a path (clip or fill it afterwards).
function arch(c, x, y, w, h) {
  c.beginPath()
  c.moveTo(x - w / 2, y + h)
  c.lineTo(x - w / 2, y + w / 2)
  c.arc(x, y + w / 2, w / 2, Math.PI, 0)
  c.lineTo(x + w / 2, y + h)
  c.closePath()
}
function lantern(b, x, y, s) {
  const { c } = b
  c.strokeStyle = '#1b130c'
  c.lineWidth = 1.2
  c.beginPath()
  c.moveTo(x, 0)
  c.lineTo(x, y - s)
  c.stroke()
  glow(b, x, y, s * 5, '#ffb765', 0.3)
  path(c, [[x - s * 0.5, y - s], [x + s * 0.5, y - s], [x + s * 0.8, y - s * 0.4], [x + s * 0.55, y + s], [x - s * 0.55, y + s], [x - s * 0.8, y - s * 0.4]], '#3a2a18')
  wash(b, x - s * 0.45, y - s * 0.5, s * 0.9, s * 1.3, x, y - s * 0.5, x, y + s * 0.8, '#ffe2a8', '#f0a350')
  c.fillStyle = '#2a1d10'
  for (const k of [-0.45, 0, 0.38]) c.fillRect(x + k * s, y - s * 0.55, 1.2, s * 1.5)
}
function pot(b, x, y, s, col) {
  const { c } = b
  shade(b, x + s * 0.3, y, s * 1.2, s * 0.22, 0.5)
  c.beginPath()
  c.moveTo(x - s * 0.3, y - s * 1.7)
  c.bezierCurveTo(x - s * 0.25, y - s * 1.3, x - s, y - s * 1.2, x - s * 0.82, y - s * 0.55)
  c.quadraticCurveTo(x - s * 0.66, y - s * 0.05, x - s * 0.38, y)
  c.lineTo(x + s * 0.38, y)
  c.quadraticCurveTo(x + s * 0.66, y - s * 0.05, x + s * 0.82, y - s * 0.55)
  c.bezierCurveTo(x + s, y - s * 1.2, x + s * 0.25, y - s * 1.3, x + s * 0.3, y - s * 1.7)
  c.closePath()
  c.fillStyle = col
  c.fill()
  c.fillStyle = b.radial(x - s * 0.4, y - s, 0, x, y - s * 0.8, s * 1.3, '#ffe0b044', '#00000000', '#00000077')
  c.fill()
  c.fillStyle = col
  c.fillRect(x - s * 0.42, y - s * 1.8, s * 0.84, s * 0.14)
}

// ---- 4  Sandstorm Desert: an adobe loggia looking out on hazy dunes ------------------------------
function desertWall(b, w, S, u, rnd) {
  const { c } = b
  // Sky and dunes, seen through the arches: far layers pale and low in contrast.
  wash(b, 0, 0, w, S, 0, 0, 0, S, '#9a8a7c', '#c8a983', '#d9b78c')
  const sx = w * 0.64,
    sy = S * 0.36
  glow(b, sx, sy, u * 0.6, '#fff0cc', 0.5)
  b.oval(sx, sy, u * 0.05, u * 0.05, '#fbeed2')
  ridge(b, rnd, 0, w, S * 0.62, S * 0.09, S, '#bd9a76', { step: 0.2, smooth: true, rough: 0.06 })
  ridge(b, rnd, 0, w, S * 0.72, S * 0.11, S, b.linear(0, S * 0.6, 0, S, '#b0825a', '#9a6c46'), { step: 0.24, smooth: true, rough: 0.06 })
  ridge(b, rnd, 0, w, S * 0.86, S * 0.1, S, b.linear(0, S * 0.75, 0, S, '#a9734a', '#7c5032'), { step: 0.3, smooth: true, rough: 0.05 })
  clouds(b, rnd, w, S * 0.45, S * 0.3, 16, u * 0.2, u * 0.7, '#e3c59c', 0.34)
  // Wall with arched openings: paint it on its own layer and punch the arches out.
  const pitch = Math.max(u * 0.95, 180),
    ow = pitch * 0.68,
    top = S * 0.17
  const t = c.getTransform().a
  const layer = document.createElement('canvas')
  layer.width = c.canvas.width
  layer.height = c.canvas.height
  const g = layer.getContext('2d')
  g.setTransform(t, 0, 0, t, 0, 0)
  const lb = brushes(g)
  wash(lb, 0, 0, w, S, 0, 0, w, S, '#a57b56', '#946a48', '#6e4b33')
  mottle(lb, rnd, 0, 0, w, S, Math.round(w / 7), 10, u * 0.2, ['#d2a878', '#5a3a24', '#c49468'], 0.22)
  grain(g, 0, 0, w, S, 0.16, 1.5)
  speckle(g, rnd, 0, 0, w, S, Math.round(w), ['#3a241455', '#f0d0a040'], 1.4)
  const xs = []
  for (let x = w / 2 - Math.ceil(w / 2 / pitch) * pitch; x < w + pitch; x += pitch) xs.push(x)
  for (const x of xs) {
    g.globalCompositeOperation = 'destination-out'
    arch(g, x, top, ow, S)
    g.fillStyle = '#000'
    g.fill()
    g.globalCompositeOperation = 'source-over'
    // Deep reveal: shaded inner side and lit sill side give the wall its thickness.
    g.save()
    arch(g, x, top, ow, S)
    g.clip()
    g.strokeStyle = '#4a3020'
    g.lineWidth = ow * 0.12
    arch(g, x - ow * 0.02, top, ow, S)
    g.stroke()
    g.strokeStyle = '#cfa274aa'
    g.lineWidth = 2
    arch(g, x + ow * 0.04, top + 4, ow * 0.9, S)
    g.stroke()
    g.restore()
    // Arch stones.
    g.strokeStyle = '#4e321f88'
    g.lineWidth = 1
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI + (i / 10) * Math.PI,
        cy = top + ow / 2
      g.beginPath()
      g.moveTo(x + Math.cos(a) * ow * 0.5, cy + Math.sin(a) * ow * 0.5)
      g.lineTo(x + Math.cos(a) * ow * 0.6, cy + Math.sin(a) * ow * 0.6)
      g.stroke()
    }
  }
  c.drawImage(layer, 0, 0, w, S)
  // Low parapet across the openings.
  masonry(b, rnd, 0, S * 0.84, w, S * 0.16, u * 0.22, S * 0.08, ['#9a704c', '#a67a54', '#8d6444'], { grout: '#5a3c26' })
  wash(b, 0, S * 0.84, w, 6, 0, S * 0.84, 0, S * 0.84 + 6, '#e8c49a', '#8a604000')
  for (const x of xs) {
    lantern(b, x + pitch * 0.5, S * 0.4, u * 0.03)
    pot(b, x + pitch * 0.5 - u * 0.05, S, u * 0.085, '#8a5236')
    pot(b, x + pitch * 0.5 + u * 0.08, S, u * 0.055, '#9a6a48')
  }
  // Sunlight raking in from the right, dust in the air.
  shaft(b, w * 0.72, 0, w * 0.45, S, u * 0.12, u * 0.5, '#ffdca0', 0.3)
  speckle(c, rnd, 0, S * 0.1, w, S * 0.8, Math.round(w * 0.3), ['#ffe8c070', '#f0d0a048'], 1.2)
}
function desertFloor(b, w, h, S, F, u, rnd, mid) {
  floor(b, w, h, S, rnd, mid, { cols: ['#8a5a3c', '#70452e', '#3c241a'], tint: 0.14, joint: '#3a2014cc', pitch: 0.13 })
  mottle(b, rnd, 0, S, w, (h - S) * 0.7, 20, 20, u * 0.3, ['#d8b084'], 0.2)
  pool(b, w * 0.55, S + (F - S) * 0.6, u * 1.1, u * 0.18, '#ffc884', 0.22)
}

// ---- 5  Misty Alpine Peak: a timber bathhouse with a picture window ------------------------------
function pine(c, x, y, h, col) {
  c.fillStyle = col
  c.beginPath()
  c.moveTo(x, y - h)
  for (let i = 1; i <= 4; i++) {
    c.lineTo(x + h * 0.06 * i + h * 0.03, y - h + (h * i) / 4.4)
    c.lineTo(x + h * 0.035 * i, y - h + (h * i) / 4.6)
  }
  c.lineTo(x + 1, y)
  c.lineTo(x - 1, y)
  for (let i = 4; i >= 1; i--) {
    c.lineTo(x - h * 0.035 * i, y - h + (h * i) / 4.6)
    c.lineTo(x - h * 0.06 * i - h * 0.03, y - h + (h * i) / 4.4)
  }
  c.fill()
}
function alpineWall(b, w, S, u, rnd) {
  const { c } = b
  wash(b, 0, 0, w, S, 0, 0, 0, S, '#1c2264', '#5c3c8c', '#cc6458')
  clouds(b, rnd, w, 0, S * 0.35, 14, u * 0.25, u * 0.8, '#ff9c88', 0.4)
  const peaks = ridge(b, rnd, 0, w, S * 0.56, S * 0.3, S, '#4a3a80', { step: 0.14 })
  // Snow on the far summits.
  c.save()
  path(c, [...peaks, [w, S], [0, S]], '#00000000')
  c.clip()
  wash(b, 0, S * 0.2, w, S * 0.2, 0, S * 0.26, 0, S * 0.42, '#ff9474e8', '#ff947400')
  c.restore()
  wash(b, 0, S * 0.38, w, S * 0.3, 0, S * 0.38, 0, S * 0.64, '#c46c8c00', '#c46c8c70')
  ridge(b, rnd, 0, w, S * 0.66, S * 0.2, S, '#3c2c6c', { step: 0.18 })
  wash(b, 0, S * 0.5, w, S * 0.28, 0, S * 0.5, 0, S * 0.74, '#a45c8c00', '#a45c8c58')
  for (const [y, hh, col, step] of [[0.78, 0.13, '#155c5c', 0.035], [0.9, 0.2, '#08393c', 0.055]]) {
    for (let x = 0; x < w; x += u * rr(rnd, step * 0.6, step * 1.6)) {
      pine(c, x, S * (y + 0.05 * Math.sin(x * 0.013 + y * 9)) + rr(rnd, 0, 6), S * hh * rr(rnd, 0.6, 1.25), col)
    }
    c.fillStyle = col
    c.fillRect(0, S * (y + 0.04), w, S)
    wash(b, 0, S * (y - 0.08), w, S * 0.2, 0, S * (y - 0.08), 0, S * (y + 0.1), '#8c5c9c00', '#8c5c9c38', '#8c5c9c00')
  }
  // Timber frame around the picture window.
  const timber = ['#7c2c20', '#6a2018', '#8c3824']
  const mw = Math.max(10, u * 0.055),
    pitch = Math.max(u * 0.95, 190)
  for (let x = w / 2 - pitch * 0.5 - Math.ceil(w / pitch) * pitch; x < w + pitch; x += pitch) {
    boards(b, rnd, x - mw / 2, 0, mw, S, mw, timber)
    wash(b, x + mw / 2, 0, 5, S, x + mw / 2, 0, x + mw / 2 + 5, 0, '#00000055', '#00000000')
  }
  for (const [y, t] of [[0.2, 0.04], [0.78, 0.035]]) {
    block(b, -4, S * y, w + 8, S * t, '#6a2018', { shadow: 0 })
    grain(c, 0, S * y, w, S * t, 0.16, 14, 1)
  }
  boards(b, rnd, 0, S * 0.84, w, S * 0.16, u * 0.11, timber)
  block(b, -4, S * 0.82, w + 8, S * 0.035, '#9c5444', { shadow: 0 })
  // Cedar soaking tubs and a warm lamp.
  for (const x of [w * 0.14, w * 0.86]) {
    const tw = u * 0.3,
      th = u * 0.18
    shade(b, x, S - 1, tw * 0.7, u * 0.035, 0.55)
    boards(b, rnd, x - tw / 2, S - th, tw, th, tw / 7, ['#8a5c38', '#7a5030', '#946642'])
    wash(b, x - tw / 2, S - th, tw, th, x - tw / 2, 0, x + tw / 2, 0, '#00000066', '#ffe0b020', '#00000088')
    for (const k of [0.25, 0.75]) cylinder(b, x - tw / 2, S - th * k, tw, 3, '#4a4e52', 'h', 0.5)
    b.oval(x, S - th, tw / 2, u * 0.022, '#8fa6ac', 0, '#a8754c', 3)
    for (let i = 0; i < 9; i++) pool(b, x + rr(rnd, -tw, tw) * 0.4, S - th - rr(rnd, 0, u * 0.2), u * 0.07, u * 0.05, '#f0f4f2', 0.14, false)
  }
  // A stag on the ledge, black against the last of the light, looking out over the valley.
  const dx = w * 0.56,
    dh = Math.min(u * 0.3, S * 0.27),
    df = S * 0.79
  glow(b, dx, df - dh * 0.6, dh * 1.5, '#ff7c9c', 0.4)
  c.fillStyle = '#12081e'
  c.strokeStyle = '#12081e'
  c.lineCap = 'round'
  c.beginPath()
  c.ellipse(dx, df - dh * 0.5, dh * 0.36, dh * 0.18, -0.06, 0, TAU)
  c.fill()
  path(c, [[dx + dh * 0.18, df - dh * 0.6], [dx + dh * 0.4, df - dh * 0.98], [dx + dh * 0.54, df - dh * 0.9], [dx + dh * 0.36, df - dh * 0.44]], '#12081e')
  path(c, [[dx + dh * 0.38, df - dh * 1.02], [dx + dh * 0.7, df - dh * 0.9], [dx + dh * 0.68, df - dh * 0.82], [dx + dh * 0.42, df - dh * 0.84]], '#12081e')
  c.lineWidth = dh * 0.055
  c.beginPath()
  for (const [a, k] of [[-0.3, -0.34], [-0.18, -0.22], [0.18, 0.24], [0.3, 0.3]]) {
    c.moveTo(dx + dh * a, df - dh * 0.46)
    c.lineTo(dx + dh * k, df)
  }
  c.stroke()
  // Antlers.
  c.lineWidth = dh * 0.035
  c.beginPath()
  for (const s of [-1, 1]) {
    const ax = dx + dh * 0.46,
      ay = df - dh * 1.0
    c.moveTo(ax, ay)
    c.quadraticCurveTo(ax + s * dh * 0.3, ay - dh * 0.12, ax + s * dh * 0.3, ay - dh * 0.46)
    c.moveTo(ax + s * dh * 0.22, ay - dh * 0.13)
    c.lineTo(ax + s * dh * 0.44, ay - dh * 0.24)
    c.moveTo(ax + s * dh * 0.3, ay - dh * 0.28)
    c.lineTo(ax + s * dh * 0.14, ay - dh * 0.42)
  }
  c.stroke()
  lantern(b, w * 0.3, S * 0.36, u * 0.028)
  lantern(b, w * 0.7, S * 0.36, u * 0.028)
}
function alpineFloor(b, w, h, S, F, u, rnd, mid) {
  floor(b, w, h, S, rnd, mid, { cols: ['#4c4668', '#352f50', '#1a1630'], tint: 0.16, joint: '#161b1ecc', pitch: 0.17, gloss: 0.3 })
  pool(b, w * 0.5, S + (F - S) * 0.45, u * 1.2, u * 0.16, '#ff9c7c', 0.2)
}

// ---- 6  Arctic Ice Chamber: cut snow blocks around an opening onto the aurora --------------------
function arcticWall(b, w, S, u, rnd) {
  const { c } = b
  masonry(b, rnd, 0, 0, w, S, u * 0.27, S * 0.11, ['#1c6c94', '#24789c', '#155c84', '#2c84a4'], { grout: '#0c3c5c', gap: 2, jitter: 0.25, r: 5, lit: 0.3, dark: 0.16 })
  mottle(b, rnd, 0, 0, w, S, Math.round(w / 12), 14, u * 0.2, ['#bff4ff', '#062c4c', '#4cc0d8'], 0.18)
  grain(c, 0, 0, w, S, 0.12, 2)
  // Cold daylight falls from above, deep blue pools toward the edges.
  wash(b, 0, 0, w, S, 0, 0, 0, S, '#06121fd8', '#0a1c2e70', '#0a1c2e10')
  const cx = w * 0.5,
    ow = Math.min(w * 0.86, u * 2.3),
    oy = S * 0.2
  c.save()
  arch(c, cx, oy, ow, S)
  c.clip()
  wash(b, cx - ow / 2, oy, ow, S - oy, 0, oy, 0, S, '#050a2c', '#14205c', '#1c4c74')
  for (let i = 0; i < ow * 0.25; i++) {
    c.fillStyle = al('#dce8ff', rr(rnd, 0.2, 0.8))
    c.fillRect(cx - ow / 2 + rnd() * ow, oy + rnd() * S * 0.4, 1.1, 1.1)
  }
  // Aurora: soft vertical curtains along a wandering band.
  c.globalCompositeOperation = 'lighter'
  for (let x = cx - ow / 2; x < cx + ow / 2; x += 3) {
    const t = (x - cx) / ow,
      foot = S * 0.47 + Math.sin(t * 7) * S * 0.06 + Math.sin(t * 19) * S * 0.015,
      tall = S * (0.2 + 0.09 * Math.sin(t * 31) + 0.05 * rnd())
    wash(b, x, foot - tall, 3.2, tall + 6, 0, foot - tall, 0, foot + 6, '#e83cb800', '#d038c84c', '#3cf09c70', '#3cf09c00')
  }
  c.globalCompositeOperation = 'source-over'
  ridge(b, rnd, cx - ow / 2, cx + ow / 2, S * 0.72, S * 0.18, S, '#285478', { step: 0.14 })
  ridge(b, rnd, cx - ow / 2, cx + ow / 2, S * 0.86, S * 0.14, S, b.linear(0, S * 0.7, 0, S, '#306890', '#1c4468'), { step: 0.2 })
  wash(b, cx - ow / 2, S * 0.84, ow, S * 0.16, 0, S * 0.84, 0, S, '#8cc4dc00', '#8cc4dc30')
  c.restore()
  // A penguin with a storm lantern, waiting its turn.
  const px = cx + ow * 0.05,
    ph = Math.min(u * 0.34, S * 0.36),
    foot = S - ph * 0.04
  shade(b, px, foot, ph * 0.55, ph * 0.09, 0.5)
  b.oval(px, foot - ph * 0.42, ph * 0.29, ph * 0.43, '#0a0e1c')
  b.oval(px - ph * 0.03, foot - ph * 0.38, ph * 0.19, ph * 0.33, '#e4f0f8')
  b.oval(px, foot - ph * 0.8, ph * 0.19, ph * 0.18, '#0a0e1c')
  for (const k of [-0.09, 0.05]) {
    b.oval(px + ph * k, foot - ph * 0.83, ph * 0.04, ph * 0.045, '#ffffff')
    b.oval(px + ph * (k - 0.008), foot - ph * 0.825, ph * 0.018, ph * 0.022, '#0a0e1c')
  }
  path(c, [[px - ph * 0.08, foot - ph * 0.76], [px - ph * 0.3, foot - ph * 0.71], [px - ph * 0.05, foot - ph * 0.69]], '#ff9a1c')
  for (const k of [-0.13, 0.13]) b.oval(px + ph * k, foot - ph * 0.01, ph * 0.1, ph * 0.035, '#ff9a1c')
  const lx = px - ph * 0.45
  glow(b, lx, foot - ph * 0.18, ph * 0.9, '#40f0a0', 0.5)
  block(b, lx - ph * 0.09, foot - ph * 0.3, ph * 0.18, ph * 0.28, '#1c7c6c', { r: 3, shadow: 0 })
  wash(b, lx - ph * 0.055, foot - ph * 0.25, ph * 0.11, ph * 0.16, 0, foot - ph * 0.25, 0, foot - ph * 0.09, '#eafff4', '#5cf0b0')
  c.strokeStyle = '#d8ecf688'
  c.lineWidth = 3
  arch(c, cx, oy, ow, S)
  c.stroke()
  c.strokeStyle = '#0c2234aa'
  c.lineWidth = u * 0.03
  arch(c, cx, oy - u * 0.02, ow + u * 0.035, S)
  c.stroke()
  // Icicles and drifts.
  for (let x = rnd() * 10; x < w; x += u * rr(rnd, 0.025, 0.09)) {
    const len = u * (0.03 + rnd() * rnd() * 0.24),
      bw = u * rr(rnd, 0.008, 0.02)
    path(c, [[x - bw, 0], [x + bw, 0], [x + rr(rnd, -1, 1), len]], b.linear(x - bw, 0, x + bw, 0, '#cfe6f2c0', '#7fa9c2a0', '#406882a0'))
  }
  for (let x = -20; x < w; x += u * 0.3) {
    pool(b, x + rr(rnd, 0, 40), S, u * rr(rnd, 0.18, 0.34), u * rr(rnd, 0.04, 0.08), '#e6f2f8', 0.9, false)
  }
  glow(b, cx, S * 0.55, u * 1.3, '#5cf0b0', 0.2)
}
function arcticFloor(b, w, h, S, F, u, rnd, mid) {
  const { c } = b
  wash(b, 0, S, w, h - S, 0, S, 0, h, '#24688c', '#144468', '#0a2c4c')
  mid()
  mottle(b, rnd, 0, S, w, h - S, 50, 14, u * 0.35, ['#ffffff', '#35607e'], 0.22)
  speckle(c, rnd, 0, S, w, h - S, Math.min(1600, w * 1.2), ['#ffffffa0', '#2a506c50'], 1.2)
  c.strokeStyle = '#e8f6ff50'
  c.lineWidth = 0.8
  c.beginPath()
  for (let i = 0; i < 14; i++) {
    let x = rnd() * w,
      y = S + rnd() * (h - S) * 0.5
    c.moveTo(x, y)
    for (let k = 0; k < 4; k++) {
      x += rr(rnd, -0.04, 0.04) * w
      y += rr(rnd, 6, 24)
      c.lineTo(x, y)
    }
  }
  c.stroke()
  pool(b, w * 0.5, S + (F - S) * 0.4, u * 1.3, u * 0.2, '#c8ece8', 0.18)
}

// ---- 7  Volcanic Sauna: cedar boards, a stone heater and benches ---------------------------------
function saunaWall(b, w, S, u, rnd) {
  const { c } = b
  boards(b, rnd, 0, 0, w, S, u * 0.11, ['#86563a', '#7a4c32', '#935f40', '#714530'])
  wash(b, 0, 0, w, S, 0, 0, 0, S, '#140804c8', '#20100840', '#00000000')
  // Small porthole with a view of the dim volcano.
  const px = w * 0.5,
    py = S * 0.33,
    pr = u * 0.17
  c.save()
  c.beginPath()
  c.arc(px, py, pr, 0, TAU)
  c.clip()
  wash(b, px - pr, py - pr, pr * 2, pr * 2, 0, py - pr, 0, py + pr, '#2c3342', '#8a5a50', '#c08060')
  path(c, [[px - pr, py + pr * 0.6], [px - pr * 0.15, py - pr * 0.25], [px + pr * 0.12, py - pr * 0.22], [px + pr, py + pr * 0.5], [px + pr, py + pr], [px - pr, py + pr]], '#241a1c')
  glow(b, px, py - pr * 0.25, pr * 0.5, '#ff8a48', 0.5)
  clouds(b, rnd, pr * 2, py - pr, pr * 0.8, 7, pr * 0.3, pr, '#4a4048', 0.5)
  c.restore()
  c.strokeStyle = '#3a2214'
  c.lineWidth = u * 0.035
  c.beginPath()
  c.arc(px, py, pr * 1.05, 0, TAU)
  c.stroke()
  c.strokeStyle = '#c08a5866'
  c.lineWidth = 1.5
  c.beginPath()
  c.arc(px, py, pr * 1.14, 0, TAU)
  c.stroke()
  // Two tiers of slatted benches along the side walls.
  for (const [y, t] of [[0.66, 0.06], [0.84, 0.07]]) {
    for (const [x0, x1] of [[-10, w * 0.34], [w * 0.66, w + 10]]) {
      wash(b, x0, S * (y + t), x1 - x0, S * 0.08, 0, S * (y + t), 0, S * (y + t + 0.08), '#00000090', '#00000000')
      for (let k = 0; k < 3; k++) {
        block(b, x0, S * y + (k * S * t) / 3, x1 - x0, S * t * 0.28, ['#b07c50', '#a0704a', '#8c603e'][k], { shadow: 0 })
      }
      grain(c, x0, S * y, x1 - x0, S * t, 0.2, 14, 1)
      for (let x = x0 + u * 0.15; x < x1; x += u * 0.4) block(b, x, S * (y + t), u * 0.035, S * (1 - y - t), '#5a3822', { shadow: 0 })
    }
  }
  // Stone heater with glowing coals.
  const hx = w * 0.5,
    hw = u * 0.44,
    hh = u * 0.25
  shade(b, hx, S, hw * 0.8, u * 0.05, 0.6)
  block(b, hx - hw / 2, S - hh, hw, hh, '#23201f', { shadow: 0, r: 4 })
  wash(b, hx - hw * 0.28, S - hh * 0.5, hw * 0.56, hh * 0.32, 0, S - hh * 0.5, 0, S - hh * 0.18, '#ffb060', '#c4461a', '#5a160a')
  c.fillStyle = '#171312'
  for (let x = hx - hw * 0.28; x < hx + hw * 0.28; x += hw * 0.07) c.fillRect(x, S - hh * 0.5, 3, hh * 0.32)
  for (let i = 0; i < 46; i++) {
    const t = rnd(),
      x = hx + (rnd() - 0.5) * hw * (0.95 - t * 0.35),
      y = S - hh - t * u * 0.085,
      r = u * rr(rnd, 0.018, 0.034)
    b.oval(x, y, r, r * 0.75, b.radial(x - r * 0.3, y - r * 0.5, 0, x, y, r * 1.3, pick(rnd, ['#8a8078', '#706660', '#9a8a7c']), '#2a2420'), rr(rnd, -0.5, 0.5))
  }
  glow(b, hx, S - hh * 0.35, u * 0.75, '#ff6a28', 0.28)
  for (let i = 0; i < 14; i++) pool(b, hx + rr(rnd, -0.2, 0.2) * u, S - hh - rr(rnd, 0.1, 0.55) * u, u * 0.14, u * 0.09, '#f0d8c8', 0.07, false)
  // Bucket and wall lamps.
  const bx = w * 0.7,
    by = S * 0.66
  boards(b, rnd, bx - u * 0.055, by - u * 0.09, u * 0.11, u * 0.09, u * 0.022, ['#b48458', '#a47448'])
  cylinder(b, bx - u * 0.055, by - u * 0.065, u * 0.11, 3, '#6a6460', 'h', 0.5)
  for (const x of [w * 0.2, w * 0.8]) {
    glow(b, x, S * 0.34, u * 0.55, '#ffb468', 0.38)
    block(b, x - u * 0.04, S * 0.3, u * 0.08, u * 0.11, '#e8b478', { shadow: 0, side: 0.15 })
    c.fillStyle = '#4a2c18'
    for (let k = 0; k <= 3; k++) c.fillRect(x - u * 0.045, S * 0.3 + k * u * 0.036, u * 0.09, u * 0.008)
  }
}
function saunaFloor(b, w, h, S, F, u, rnd, mid) {
  floor(b, w, h, S, rnd, mid, { cols: ['#4a3a34', '#352924', '#181210'], tint: 0.18, joint: '#100a08cc', pitch: 0.12 })
  pool(b, w * 0.5, S + (F - S) * 0.3, u * 1.1, u * 0.2, '#ff7a38', 0.2)
}

// ---- 8  Gale Rooftop: storm light over a layered city --------------------------------------------
function galeWall(b, w, S, u, rnd) {
  const { c } = b
  wash(b, 0, 0, w, S, 0, 0, 0, S, '#1c1a54', '#5c2870', '#b8442c', '#dc7c24')
  clouds(b, rnd, w, 0, S * 0.3, 40, u * 0.2, u * 0.7, '#2c1450', 0.7)
  clouds(b, rnd, w, S * 0.14, S * 0.26, 24, u * 0.15, u * 0.55, '#ffb050', 0.4)
  glow(b, w * 0.14, S * 0.56, u * 1.1, '#ffa42c', 0.55)
  b.oval(w * 0.14, S * 0.56, u * 0.075, u * 0.075, '#ffe490')
  const ws = Math.max(2, u * 0.008)
  skyline(b, rnd, w, S * 0.66, S, S * 0.05, S * 0.26, u * 0.07, u * 0.16, '#8c3c60', '#ffd070', 0.02, ws)
  wash(b, 0, S * 0.45, w, S * 0.3, 0, S * 0.45, 0, S * 0.72, '#d0642c00', '#d0642c70')
  skyline(b, rnd, w, S * 0.77, S, S * 0.06, S * 0.34, u * 0.09, u * 0.2, '#4c2460', '#ffb83c', 0.07, ws * 1.2)
  wash(b, 0, S * 0.6, w, S * 0.25, 0, S * 0.6, 0, S * 0.82, '#8c344c00', '#8c344c60')
  skyline(b, rnd, w, S * 0.9, S, S * 0.06, S * 0.24, u * 0.14, u * 0.3, '#241440', '#ffc850', 0.14, ws * 1.6)
  // Concrete parapet, rooftop plant and a glass balustrade.
  const py = S * 0.86
  wash(b, 0, py, w, S - py, 0, py, 0, S, '#8c5448', '#683c3c', '#3c2430')
  grain(c, 0, py, w, S - py, 0.22, 2)
  mottle(b, rnd, 0, py, w, S - py, Math.round(w / 30), 8, u * 0.12, ['#2a2c2e', '#c8c4b8'], 0.2)
  block(b, -4, py - S * 0.022, w + 8, S * 0.028, '#e89448', { shadow: 0 })
  for (const x of [w * 0.12, w * 0.83]) {
    const aw = u * 0.3,
      ah = u * 0.18
    block(b, x - aw / 2, S - ah, aw, ah, '#8f9496', { r: 3 })
    b.oval(x - aw * 0.18, S - ah / 2, ah * 0.36, ah * 0.36, '#2c3134', 0, '#5a6064', 2)
    c.fillStyle = '#4a5054'
    for (let k = 0; k < 6; k++) c.fillRect(x + aw * 0.08, S - ah * 0.82 + k * ah * 0.12, aw * 0.34, 2)
    grain(c, x - aw / 2, S - ah, aw, ah, 0.15)
  }
  cylinder(b, w * 0.24, S - u * 0.3, u * 0.045, u * 0.3, '#7c8084')
  block(b, w * 0.24 - u * 0.012, S - u * 0.33, u * 0.07, u * 0.04, '#5c6064', { shadow: 0 })
  const rt = S * 0.73
  wash(b, 0, rt, w, py - rt, 0, rt, w, py, '#cfe0e82c', '#cfe0e808', '#cfe0e822', '#cfe0e80a')
  for (let x = u * 0.2; x < w; x += u * 0.42) cylinder(b, x, rt, 4, py - rt, '#8a9096', 'v', 0.5)
  cylinder(b, 0, rt - 4, w, 5, '#9aa0a6', 'h', 0.5)
  // The old water tower, freshly painted: teal tank, red roof, a gold band; lit from the low sun.
  const tx = w * 0.56,
    tw = Math.min(u * 0.5, w * 0.34),
    top = S * 0.27,
    th = Math.min(tw * 0.85, S * 0.28)
  for (const k of [-0.4, 0.4]) {
    cylinder(b, tx + tw * k - u * 0.014, top + th, u * 0.028, py - top - th, '#3c1c2c', 'v', 0.3)
  }
  c.strokeStyle = '#3c1c2c'
  c.lineWidth = Math.max(2, u * 0.012)
  c.beginPath()
  for (let y = top + th; y < py - th * 0.3; y += th * 0.45) {
    c.moveTo(tx - tw * 0.4, y)
    c.lineTo(tx + tw * 0.4, y + th * 0.45)
    c.moveTo(tx + tw * 0.4, y)
    c.lineTo(tx - tw * 0.4, y + th * 0.45)
  }
  c.stroke()
  wash(b, tx - tw / 2, top, tw, th, tx - tw / 2, 0, tx + tw / 2, 0, '#48e0c0', '#12847c', '#083c48')
  c.fillStyle = '#00000038'
  for (let k = 1; k < 9; k++) c.fillRect(tx - tw / 2 + (tw * k) / 9, top, 1.5, th)
  wash(b, tx - tw / 2, top + th * 0.38, tw, th * 0.24, tx - tw / 2, 0, tx + tw / 2, 0, '#fff4ec', '#c8bcc8', '#5c4c6c')
  b.oval(tx, top + th * 0.5, th * 0.17, th * 0.17, '#c42c24', 0, '#fff4ec', 2)
  path(c, [[tx - tw * 0.58, top], [tx, top - th * 0.48], [tx + tw * 0.58, top]], b.linear(tx - tw * 0.58, 0, tx + tw * 0.58, 0, '#ff6c3c', '#c42c24', '#6c141c'))
  for (const k of [0, 1]) cylinder(b, tx - tw * 0.54, top + th * k - 3, tw * 1.08, 6, '#3c1c2c', 'h', 0.4)
  // Windsock straining in the gale.
  const mx = w * 0.82,
    my = S * 0.46
  cylinder(b, mx, my, 3, py - my, '#5c6268')
  for (let i = 0; i < 5; i++) {
    const x0 = mx + 3 + i * u * 0.04,
      r0 = u * (0.03 - i * 0.0038)
    path(c, [[x0, my + 2 - r0 * 0.2 + i], [x0 + u * 0.04, my + 4 + i * 2 - r0 * 0.6], [x0 + u * 0.04, my + 4 + i * 2 + r0 * 1.1], [x0, my + 2 + r0 * 2 + i]], i % 2 ? '#d8d2c6' : '#a8583c')
  }
}
function galeFloor(b, w, h, S, F, u, rnd, mid) {
  floor(b, w, h, S, rnd, mid, { cols: ['#80504c', '#54343c', '#2a1a28'], tint: 0.13, joint: '#1c1e22cc', pitch: 0.2, rows: 6, gloss: 0.3 })
  for (let i = 0; i < 7; i++) pool(b, rnd() * w, S + (h - S) * rr(rnd, 0.1, 0.5), u * rr(rnd, 0.15, 0.45), u * 0.035, '#ffa848', 0.24, false)
}

// ---- 9  Underground Pool Hall --------------------------------------------------------------------
function billiardWall(b, w, S, u, rnd) {
  const { c } = b
  masonry(b, rnd, 0, 0, w, S * 0.6, u * 0.13, u * 0.05, ['#6b3d30', '#744535', '#5e362b', '#7a4c39', '#553229'], { grout: '#2c211c', gap: 2, lit: 0.08 })
  mottle(b, rnd, 0, 0, w, S * 0.6, Math.round(w / 14), 14, u * 0.2, ['#000000', '#c89878'], 0.18)
  grain(c, 0, 0, w, S * 0.6, 0.18)
  // Green-painted panelled wainscot.
  wash(b, 0, S * 0.6, w, S * 0.4, 0, S * 0.6, 0, S, '#25443a', '#1a3029')
  const pw = Math.max(u * 0.34, 80)
  for (let x = (w / 2) % pw - pw; x < w; x += pw) {
    block(b, x + 6, S * 0.66, pw - 12, S * 0.28, '#274a3e', { shadow: 0, side: 0.4 })
    c.strokeStyle = '#00000066'
    c.lineWidth = 2
    c.strokeRect(x + 12, S * 0.66 + 6, pw - 24, S * 0.28 - 12)
  }
  grain(c, 0, S * 0.6, w, S * 0.4, 0.1, 1, 6)
  block(b, -4, S * 0.585, w + 8, S * 0.03, '#6a4026', { shadow: 0 })
  wash(b, 0, S * 0.615, w, 8, 0, S * 0.615, 0, S * 0.615 + 8, '#00000080', '#00000000')
  wash(b, 0, 0, w, S, 0, 0, 0, S, '#05060ac0', '#05060a50', '#05060a60')
  // Framed prints and a cue rack.
  for (const [x, y, fw, fh] of [[w * 0.3, S * 0.3, u * 0.22, u * 0.16], [w * 0.7, S * 0.28, u * 0.15, u * 0.2]]) {
    shade(b, x + 5, y + fh * 0.55, fw * 0.7, fh * 0.65, 0.5)
    block(b, x - fw / 2, y, fw, fh, '#3c2616', { shadow: 0 })
    wash(b, x - fw * 0.4, y + fh * 0.1, fw * 0.8, fh * 0.8, 0, y, 0, y + fh, '#9a9078', '#5c5644')
    c.save()
    c.beginPath()
    c.rect(x - fw * 0.4, y + fh * 0.1, fw * 0.8, fh * 0.8)
    c.clip()
    ridge(b, rnd, x - fw * 0.4, x + fw * 0.4, y + fh * 0.65, fh * 0.2, y + fh, '#4a4a3a', { step: 0.3 })
    c.restore()
    grain(c, x - fw * 0.4, y + fh * 0.1, fw * 0.8, fh * 0.8, 0.2)
  }
  const rx = w * 0.88,
    rw = u * 0.3
  block(b, rx - rw / 2, S * 0.3, rw, u * 0.03, '#5a361e', { shadow: 0 })
  block(b, rx - rw / 2, S * 0.3 + u * 0.4, rw, u * 0.035, '#5a361e', { shadow: 0 })
  for (let i = 0; i < 6; i++) {
    const x = rx - rw * 0.42 + i * rw * 0.168
    path(c, [[x - 1.3, S * 0.3 - u * 0.05], [x + 1.3, S * 0.3 - u * 0.05], [x + 3, S * 0.3 + u * 0.4], [x - 3, S * 0.3 + u * 0.4]], '#c49a66')
    wash(b, x - 3, S * 0.3 + u * 0.22, 6, u * 0.18, 0, 0, 0, 1, '#2c160c', '#2c160c')
  }
  // The table: turned legs, rail, cloth edge and a few balls.
  const tx = w * 0.5,
    tw = Math.max(u * 1.05, 210),
    ty = S - u * 0.3
  shade(b, tx, S, tw * 0.6, u * 0.07, 0.65)
  for (const k of [-0.42, 0.42, -0.3, 0.3]) cylinder(b, tx + tw * k - u * 0.025, ty, u * 0.05, S - ty, Math.abs(k) > 0.35 ? '#4a2a16' : '#2c180c')
  block(b, tx - tw / 2, ty - u * 0.01, tw, u * 0.1, '#53301a', { shadow: 0, r: 4 })
  grain(c, tx - tw / 2, ty, tw, u * 0.09, 0.2, 14, 1)
  block(b, tx - tw / 2 - 3, ty - u * 0.04, tw + 6, u * 0.035, '#6a4022', { shadow: 0 })
  path(c, [[tx - tw * 0.46, ty - u * 0.04], [tx + tw * 0.46, ty - u * 0.04], [tx + tw * 0.42, ty - u * 0.07], [tx - tw * 0.42, ty - u * 0.07]], '#2e6a4a')
  for (const [k, col] of [[-0.2, '#d8c25a'], [-0.14, '#8c2c24'], [0.08, '#e8e4d8'], [0.24, '#27407a'], [0.3, '#1a1a1c']]) {
    const r = u * 0.018,
      x = tx + tw * k,
      y = ty - u * 0.055
    b.oval(x, y, r, r, b.radial(x - r * 0.4, y - r * 0.5, 0, x, y, r * 1.4, '#ffffff', col, '#101010'))
  }
  // Pendant lamps over the table.
  for (const k of [-0.28, 0.28]) {
    const lx = tx + tw * k,
      ly = S * 0.3
    cylinder(b, lx - 1, 0, 2, ly, '#2a2420')
    shaft(b, lx, ly + u * 0.03, lx, ty, u * 0.08, u * 0.36, '#ffd89a', 0.34)
    path(c, [[lx - u * 0.035, ly - u * 0.04], [lx + u * 0.035, ly - u * 0.04], [lx + u * 0.12, ly + u * 0.035], [lx - u * 0.12, ly + u * 0.035]], b.linear(lx - u * 0.12, 0, lx + u * 0.12, 0, '#2c3c30', '#5a7462', '#1a261e'))
    c.fillStyle = '#ffefc8'
    c.fillRect(lx - u * 0.1, ly + u * 0.035, u * 0.2, 2.5)
    glow(b, lx, ly + u * 0.05, u * 0.3, '#ffd58a', 0.4)
  }
  pool(b, tx, ty - u * 0.05, tw * 0.6, u * 0.1, '#ffe4a8', 0.3)
}
function billiardFloor(b, w, h, S, F, u, rnd, mid) {
  floor(b, w, h, S, rnd, mid, { cols: ['#5a3a26', '#432a1c', '#1f130c'], kind: 'plank', tint: 0.2, joint: '#150c07cc', pitch: 0.075, rows: 6 })
  pool(b, w * 0.5, S + (F - S) * 0.5, u * 1.2, u * 0.2, '#ffcf88', 0.2)
}

export const EARLY_ROOMS = [
  { wall: desertWall, floor: desertFloor, refl: 0.12, rd: 0.5 },
  { wall: alpineWall, floor: alpineFloor, refl: 0.3, rd: 0.55 },
  { wall: arcticWall, floor: arcticFloor, refl: 0.34, rd: 0.55 },
  { wall: saunaWall, floor: saunaFloor, refl: 0.14, rd: 0.5 },
  { wall: galeWall, floor: galeFloor, refl: 0.3, rd: 0.55 },
  { wall: billiardWall, floor: billiardFloor, refl: 0.2, rd: 0.5 },
]
