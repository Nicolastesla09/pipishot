// Code-painted rooms 20-39. Same contract as rooms2.js: `wall` paints a w x S bitmap (also mirrored
// into the floor), `floor` paints below the seam. Painted once into the static backdrop.
import {
  TAU, al, rr, pick, glow, pool, shade, shaft, wash, mottle, speckle, grain, masonry, boards,
  cylinder, block, path, ridge, skyline, clouds, foliage, frond, floor,
} from './materials.js'

// Repeat positions centred on the room, so the middle of the composition is the same at any width.
const across = (w, pitch, offset = 0) => {
  const out = []
  for (let x = ((w / 2 + offset * pitch) % pitch) - pitch; x < w + pitch; x += pitch) out.push(x)
  return out
}
function line(c, x0, y0, x1, y1, col, lw) {
  c.strokeStyle = col
  c.lineWidth = lw
  c.beginPath()
  c.moveTo(x0, y0)
  c.lineTo(x1, y1)
  c.stroke()
}
// A recessed ceiling light panel and the soft fall-off it throws down the wall.
function panelLight(b, x, y, pw, col, a) {
  const { c } = b
  c.fillStyle = col
  c.fillRect(x - pw / 2, y, pw, 5)
  pool(b, x, y + 4, pw, pw * 0.5, col, a)
  shaft(b, x, y, x, y + pw * 3, pw * 0.45, pw * 1.3, col, a * 0.5)
}
// A pane of glass: diagonal sky reflections.
function gloss(b, x, y, w, h, a = 0.14) {
  wash(b, x, y, w, h, x, y, x + w, y + h * 0.7, al('#ffffff', 0), al('#ffffff', a), al('#ffffff', 0), al('#ffffff', 0), al('#ffffff', a * 0.5), al('#ffffff', 0))
}
function rivets(c, x0, x1, y, step, r = 1.4) {
  for (let x = x0; x <= x1; x += step) {
    c.fillStyle = '#00000080'
    c.beginPath()
    c.arc(x + 0.7, y + 0.9, r, 0, TAU)
    c.fill()
    c.fillStyle = '#ffffff55'
    c.beginPath()
    c.arc(x, y, r * 0.8, 0, TAU)
    c.fill()
  }
}
function crate(b, x, y, s, col, label = '#d8d0bc') {
  const { c } = b
  block(b, x, y - s * 0.78, s, s * 0.78, col, { r: 2, shadow: 0.4 })
  c.fillStyle = '#00000030'
  c.fillRect(x, y - s * 0.6, s, 1.5)
  c.fillStyle = al(label, 0.7)
  c.fillRect(x + s * 0.12, y - s * 0.45, s * 0.34, s * 0.18)
}

// ---- 20 / 25 / 26  Office washrooms --------------------------------------------------------------
function washroom(o) {
  return (b, w, S, u, rnd) => {
    const { c } = b
    masonry(b, rnd, 0, 0, w, S, u * o.tile[0], u * o.tile[1], o.tones, { grout: o.grout, gap: 1.6, bond: o.bond, lit: 0.18, dark: 0.12 })
    mottle(b, rnd, 0, 0, w, S, Math.round(w / 40), 30, u * 0.35, ['#ffffff', '#20282c'], 0.07)
    grain(c, 0, 0, w, S, 0.07)
    // Ceiling soffit.
    wash(b, 0, 0, w, S * 0.09, 0, 0, 0, S * 0.09, o.soffit, o.soffit)
    wash(b, 0, S * 0.09, w, S * 0.06, 0, S * 0.09, 0, S * 0.15, '#00000066', '#00000000')
    // Mirror with its vanity counter in the middle.
    const vw = Math.min(w * 0.6, u * 1.35),
      vx = w * 0.5 - vw / 2,
      mt = S * 0.3,
      mb = S * 0.68,
      ct = S * 0.74
    shade(b, w * 0.5 + 8, (mt + mb) / 2 + 10, vw * 0.6, (mb - mt) * 0.62, 0.3)
    block(b, vx - 4, mt - 4, vw + 8, mb - mt + 8, '#5a6268', { shadow: 0 })
    wash(b, vx, mt, vw, mb - mt, 0, mt, vw * 0.5, mb, ...o.mirror)
    // Soft reflection of the stalls opposite.
    for (let i = 0; i < 4; i++) {
      c.fillStyle = al('#1c2830', 0.18)
      c.fillRect(vx + vw * (0.06 + i * 0.24), mt + (mb - mt) * 0.22, vw * 0.17, (mb - mt) * 0.78)
      c.fillStyle = al('#ffffff', 0.2)
      c.fillRect(vx + vw * (0.06 + i * 0.24), mt + (mb - mt) * 0.22, 2, (mb - mt) * 0.78)
    }
    gloss(b, vx, mt, vw, mb - mt, 0.22)
    // Light strip above the mirror.
    c.fillStyle = o.lamp
    c.fillRect(vx + vw * 0.04, mt - S * 0.05, vw * 0.92, 5)
    pool(b, w * 0.5, mt - S * 0.04, vw * 0.62, S * 0.14, o.lamp, o.lampA)
    // Stone counter, basins and taps.
    wash(b, vx - 8, ct + u * 0.05, vw + 16, S - ct, 0, ct, 0, S, '#00000080', '#00000018')
    block(b, vx - 10, ct, vw + 20, u * 0.055, o.counter, { shadow: 0 })
    speckle(c, rnd, vx - 10, ct, vw + 20, u * 0.055, Math.round(vw * 0.8), ['#00000050', '#ffffff50'], 1)
    for (const k of [0.2, 0.5, 0.8]) {
      const x = vx + vw * k
      c.fillStyle = b.linear(0, ct, 0, ct + u * 0.1, '#eef0ee', '#9aa2a4')
      c.beginPath()
      c.ellipse(x, ct + u * 0.052, vw * 0.09, u * 0.06, 0, 0, Math.PI)
      c.fill()
      c.strokeStyle = '#c8d0d4'
      c.lineWidth = Math.max(2, u * 0.012)
      c.beginPath()
      c.moveTo(x, ct)
      c.lineTo(x, ct - u * 0.055)
      c.quadraticCurveTo(x, ct - u * 0.085, x + u * 0.035, ct - u * 0.06)
      c.stroke()
      block(b, x - vw * 0.13, ct - u * 0.085, u * 0.028, u * 0.085, '#d8d4c8', { shadow: 0 })
      cylinder(b, x - 2, ct + u * 0.11, 4, S - ct - u * 0.14, '#9ca4a8', 'v', 0.6)
    }
    // Toilet stalls on either side.
    const sw = Math.max(u * 0.34, 74),
      st = S * 0.2,
      sb = S * 0.93
    const edge = (w - vw) / 2 - u * 0.14
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const x = side < 0 ? edge - (i + 1) * sw : w - edge + i * sw
        if (x + sw < 0 || x > w) continue
        block(b, x, st, sw - 3, sb - st, o.stall, { shadow: 0, side: 0.22 })
        grain(c, x, st, sw, sb - st, 0.05, 1, 4)
        c.strokeStyle = '#00000055'
        c.lineWidth = 1.5
        c.strokeRect(x + sw * 0.1, st + 6, sw * 0.77, sb - st - 12)
        line(c, x + sw * 0.1 + 1.5, st + 8, x + sw * 0.1 + 1.5, sb - 8, '#ffffff25', 1)
        cylinder(b, x + sw * 0.74, S * 0.55, 4, u * 0.07, '#b8c0c4', 'v', 0.7)
        b.oval(x + sw * 0.745, S * 0.52, 3, 3, i % 2 ? '#8a4a40' : '#5a7a5e')
        cylinder(b, x - 3, st - 6, 6, S - st + 6, '#8e969a', 'v', 0.6)
      }
      wash(b, side < 0 ? 0 : w - edge, sb, Math.max(0, edge), S - sb, 0, sb, 0, S, '#000000aa', '#00000060')
    }
    // Paper towel dispenser, bin, wall clock or window.
    const dx = vx - u * 0.09
    block(b, dx - u * 0.04, S * 0.42, u * 0.08, u * 0.13, '#b8bec2', { shadow: 0 })
    c.fillStyle = '#eeeae0'
    c.fillRect(dx - u * 0.02, S * 0.42 + u * 0.13, u * 0.04, u * 0.03)
    block(b, dx - u * 0.045, S - u * 0.2, u * 0.09, u * 0.2, '#848c92')
    cylinder(b, dx - u * 0.045, S - u * 0.2, u * 0.09, u * 0.2, '#848c92')
    o.extra(b, w, S, u, rnd)
    for (const x of across(w, Math.max(u * 1.1, 220), 0.5)) panelLight(b, x, S * 0.085, u * 0.3, o.lamp, o.lampA * 0.7)
  }
}
function washFloor(o) {
  return (b, w, h, S, F, u, rnd, mid) => {
    floor(b, w, h, S, rnd, mid, { cols: o.floor, tint: 0.09, joint: '#20242899', pitch: 0.12, gloss: 0.25, rough: 0.08 })
    pool(b, w * 0.5, S + (F - S) * 0.45, u * 1.2, u * 0.18, o.lamp, o.lampA * 0.5)
  }
}
const noon = {
  tile: [0.34, 0.17], bond: 0.5, grout: '#9a968c', tones: ['#d8d3c6', '#d2ccbe', '#dcd8cc', '#cdc7b9'],
  soffit: '#b9b6ac', mirror: ['#8fa4ac', '#bccbce', '#7c9098'], lamp: '#fff4dc', lampA: 0.28, counter: '#4a4744',
  stall: '#7b8a8c', floor: ['#989186', '#7c766c', '#46423c'],
  extra(b, w, S, u) {
    // Frosted daylight window high on the wall.
    for (const x of [w * 0.5 - u * 0.62, w * 0.5 + u * 0.62]) {
      block(b, x - u * 0.2, S * 0.13, u * 0.4, S * 0.13, '#8a8880', { shadow: 0 })
      wash(b, x - u * 0.18, S * 0.14, u * 0.36, S * 0.11, 0, S * 0.14, 0, S * 0.25, '#e8f4fa', '#c0d8e0')
      glow(b, x, S * 0.2, u * 0.4, '#d8ecf4', 0.3)
      b.c.fillStyle = '#8a8880'
      b.c.fillRect(x - 1.5, S * 0.13, 3, S * 0.13)
    }
    shaft(b, w * 0.5 - u * 0.62, S * 0.25, w * 0.5 - u * 0.2, S, u * 0.18, u * 0.42, '#e8f2f4', 0.22)
  },
}
const blue = {
  tile: [0.17, 0.075], bond: 0.5, grout: '#c8ccc8', tones: ['#5d7f8c', '#658794', '#557684', '#6a8b95'],
  soffit: '#b4bcbc', mirror: ['#9ab0b8', '#cad8da', '#7a929c'], lamp: '#f2f8f6', lampA: 0.24, counter: '#d6d4cc',
  stall: '#8c8d86', floor: ['#7c858a', '#5e676d', '#30363b'],
  extra(b, w, S, u) {
    // Hand dryer and a small framed notice.
    const x = w * 0.5 + Math.min(w * 0.3, u * 0.675) + u * 0.09
    block(b, x - u * 0.05, S * 0.5, u * 0.1, u * 0.12, '#c4cacc', { r: 8, shadow: 0 })
    shade(b, x, S * 0.5 + u * 0.14, u * 0.06, u * 0.02, 0.4)
    block(b, x - u * 0.05, S * 0.27, u * 0.1, u * 0.14, '#e4e2da', { shadow: 0 })
    for (let k = 0; k < 5; k++) {
      b.c.fillStyle = '#3a4a54aa'
      b.c.fillRect(x - u * 0.035, S * 0.27 + u * (0.025 + k * 0.02), u * (0.07 - (k % 2) * 0.02), 2)
    }
  },
}
const night = {
  tile: [0.24, 0.12], bond: 0, grout: '#22242a', tones: ['#474a52', '#42454d', '#4d5058', '#3d4048'],
  soffit: '#2a2c32', mirror: ['#3a4452', '#66727e', '#2c343e'], lamp: '#ffd9a4', lampA: 0.24, counter: '#6a645e',
  stall: '#4c4440', floor: ['#4a4a50', '#36363c', '#18181c'],
  extra(b, w, S, u, rnd) {
    // Window onto the sleeping city, and a wet-floor sign.
    const x = w * 0.5 - u * 0.62,
      ww = u * 0.38,
      y = S * 0.11,
      wh = S * 0.17
    block(b, x - ww / 2 - 4, y - 4, ww + 8, wh + 8, '#1c1e22', { shadow: 0 })
    b.c.save()
    b.c.beginPath()
    b.c.rect(x - ww / 2, y, ww, wh)
    b.c.clip()
    wash(b, x - ww / 2, y, ww, wh, 0, y, 0, y + wh, '#0b1424', '#26334c')
    b.c.translate(x - ww / 2, 0)
    skyline(b, rnd, ww, y + wh * 0.9, y + wh, wh * 0.2, wh * 0.7, ww * 0.1, ww * 0.2, '#10192a', '#ffd690', 0.2, Math.max(1.5, u * 0.007))
    b.c.restore()
    gloss(b, x - ww / 2, y, ww, wh, 0.1)
    const sx = w * 0.5 + u * 0.72
    path(b.c, [[sx - u * 0.05, S], [sx, S - u * 0.17], [sx + u * 0.05, S]], '#b89438')
    b.c.fillStyle = '#20201c'
    b.c.fillRect(sx - 2, S - u * 0.11, 4, u * 0.045)
  },
}

// ---- 21  Skybridge -------------------------------------------------------------------------------
function skybridgeWall(b, w, S, u, rnd) {
  const { c } = b
  wash(b, 0, 0, w, S, 0, 0, 0, S, '#8ea6bc', '#bccbd6', '#e2ddd2')
  clouds(b, rnd, w, 0, S * 0.35, 22, u * 0.2, u * 0.8, '#eef1f2', 0.6)
  glow(b, w * 0.2, S * 0.3, u * 0.9, '#fff0d4', 0.35)
  const ws = Math.max(2, u * 0.008)
  skyline(b, rnd, w, S * 0.7, S, S * 0.1, S * 0.34, u * 0.06, u * 0.14, '#adbac4', '#ffffff', 0.05, ws)
  wash(b, 0, S * 0.4, w, S * 0.4, 0, S * 0.4, 0, S * 0.75, '#d8dcdc00', '#d8dcdc90')
  skyline(b, rnd, w, S * 0.82, S, S * 0.08, S * 0.38, u * 0.08, u * 0.18, '#7b8e9e', '#e8f0f4', 0.14, ws * 1.2)
  wash(b, 0, S * 0.65, w, S * 0.3, 0, S * 0.65, 0, S * 0.88, '#c4cccc00', '#c4cccc70')
  skyline(b, rnd, w, S * 0.95, S, S * 0.06, S * 0.26, u * 0.12, u * 0.26, '#53677a', '#cfe0ea', 0.22, ws * 1.5)
  // Glazing with mullions and the big steel diagonals of the bridge truss.
  const pitch = Math.max(u * 0.75, 150)
  const xs = across(w, pitch, 0.5)
  for (const x of xs) gloss(b, x, 0, pitch, S * 0.84, 0.16)
  for (const [i, x] of xs.entries()) {
    const flip = i % 2
    line(c, x, flip ? S * 0.84 : S * 0.08, x + pitch, flip ? S * 0.08 : S * 0.84, '#3b4750', u * 0.045)
    line(c, x - 2, (flip ? S * 0.84 : S * 0.08) - 2, x + pitch - 2, (flip ? S * 0.08 : S * 0.84) - 2, '#8c9aa4', u * 0.012)
  }
  for (const x of xs) {
    cylinder(b, x - u * 0.03, 0, u * 0.06, S, '#56626c', 'v', 0.35)
    for (const y of [S * 0.08, S * 0.84]) {
      block(b, x - u * 0.065, y - u * 0.05, u * 0.13, u * 0.1, '#47525c', { shadow: 0 })
      rivets(c, x - u * 0.045, x + u * 0.05, y - u * 0.025, u * 0.03)
      rivets(c, x - u * 0.045, x + u * 0.05, y + u * 0.025, u * 0.03)
    }
  }
  cylinder(b, 0, 0, w, S * 0.09, '#46515a', 'h', 0.25)
  cylinder(b, 0, S * 0.84, w, S * 0.05, '#5a656e', 'h', 0.4)
  wash(b, 0, S * 0.89, w, S * 0.11, 0, S * 0.89, 0, S, '#6e767c', '#484e54')
  for (let x = 6; x < w; x += 14) {
    c.fillStyle = '#00000055'
    c.fillRect(x, S * 0.92, 7, S * 0.05)
  }
  // Handrail.
  for (const x of across(w, u * 0.34)) cylinder(b, x, S * 0.71, 3, S * 0.13, '#aab2b8', 'v', 0.6)
  cylinder(b, 0, S * 0.7, w, Math.max(4, u * 0.016), '#c0c6ca', 'h', 0.7)
  grain(c, 0, S * 0.84, w, S * 0.16, 0.14)
}
function skybridgeFloor(b, w, h, S, F, u, rnd, mid) {
  floor(b, w, h, S, rnd, mid, { cols: ['#8c8d88', '#6e706d', '#3a3c3c'], tint: 0.08, joint: '#2a2c2c99', pitch: 0.15, gloss: 0.3 })
  speckle(b.c, rnd, 0, S, w, h - S, Math.min(1400, w), ['#e8e4d8a0', '#302e2a90', '#a08060a0'], 1.4)
  for (const x of across(w, Math.max(u * 0.75, 150), 0.5)) {
    path(b.c, [[x + u * 0.05, S], [x + u * 0.45, S], [x + u * 0.85, h], [x + u * 0.25, h]], '#fff2d816')
  }
}

// ---- 22  Sandstone Ruins -------------------------------------------------------------------------
function column(b, rnd, x, S, cw, top, stone) {
  const { c } = b
  shade(b, x + cw * 0.7, S, cw * 1.6, cw * 0.28, 0.55)
  block(b, x - cw * 0.72, S - cw * 0.42, cw * 1.44, cw * 0.42, stone, { shadow: 0 })
  const h = S - cw * 0.42 - top
  cylinder(b, x - cw / 2, top, cw, h, stone, 'v', 0.3)
  for (let k = -2; k <= 2; k++) line(c, x + k * cw * 0.17, top, x + k * cw * 0.19, S - cw * 0.42, '#00000030', 2)
  for (let y = top + cw * 0.7; y < S - cw; y += cw * rr(rnd, 0.75, 1.05)) line(c, x - cw / 2, y, x + cw / 2, y + rr(rnd, -2, 2), '#3a241080', 1.5)
  // Broken crown.
  const pts = [[x - cw / 2, top + 1]]
  for (let k = 0; k <= 5; k++) pts.push([x - cw / 2 + (cw * k) / 5, top - rnd() * cw * 0.45])
  pts.push([x + cw / 2, top + 1])
  path(c, pts, stone)
  path(c, pts, '#ffe0b022')
  mottle(b, rnd, x - cw / 2, top - cw * 0.3, cw, h, 14, 4, cw * 0.4, ['#4a2c14', '#f0d0a0'], 0.25)
  grain(c, x - cw / 2, top, cw, h, 0.2)
}
function ruinsWall(b, w, S, u, rnd) {
  const { c } = b
  wash(b, 0, 0, w, S, 0, 0, 0, S, '#7e96ac', '#b4bfc2', '#e0cdaa')
  clouds(b, rnd, w, S * 0.05, S * 0.3, 12, u * 0.2, u * 0.7, '#f4ead8', 0.45)
  glow(b, w * 0.16, S * 0.3, u * 0.8, '#ffe6b8', 0.45)
  ridge(b, rnd, 0, w, S * 0.62, S * 0.16, S, '#bea58a', { step: 0.1, rough: 0.15 })
  ridge(b, rnd, 0, w, S * 0.74, S * 0.1, S, '#b08c66', { step: 0.22, smooth: true, rough: 0.05 })
  wash(b, 0, S * 0.5, w, S * 0.3, 0, S * 0.5, 0, S * 0.78, '#e0cdaa00', '#e0cdaa60')
  // Distant broken colonnade.
  for (let x = w * 0.3; x < w * 0.72; x += u * 0.13) {
    const hh = S * rr(rnd, 0.1, 0.24)
    c.fillStyle = '#9c7c5c'
    c.fillRect(x, S * 0.76 - hh, u * 0.035, hh)
    c.fillStyle = '#c4a47c'
    c.fillRect(x, S * 0.76 - hh, u * 0.012, hh)
  }
  ridge(b, rnd, 0, w, S * 0.88, S * 0.09, S, '#a47a52', { step: 0.25, smooth: true, rough: 0.06 })
  // Fallen wall stumps of weathered ashlar, stepped down toward the gap.
  const stone = ['#a87a50', '#b4865a', '#9a6e48', '#bc9064']
  for (const side of [-1, 1]) {
    const reach = w * 0.26
    for (let i = 0; i < 6; i++) {
      const x = side < 0 ? (reach * i) / 6 : w - (reach * (i + 1)) / 6,
        hh = S * (0.86 - i * 0.12) * rr(rnd, 0.86, 1.05)
      masonry(b, rnd, x, S - hh, reach / 6 + 1, hh, u * 0.2, u * 0.085, stone, { grout: '#70492c', jitter: 0.3, r: 3, lit: 0.3, dark: 0.3 })
      mottle(b, rnd, x, S - hh, reach / 6, hh, 6, 8, u * 0.12, ['#4a2a14', '#e8c090'], 0.22)
    }
  }
  column(b, rnd, w * 0.3, S, u * 0.12, S * 0.24, '#b08660')
  column(b, rnd, w * 0.72, S, u * 0.11, S * 0.4, '#a87e58')
  column(b, rnd, w * 0.9, S, u * 0.13, S * 0.18, '#ac825c')
  // Fallen drums, blocks and scrub.
  for (let i = 0; i < 14; i++) {
    const x = rnd() * w,
      s = u * rr(rnd, 0.025, 0.09)
    block(b, x, S - s * 0.62, s, s * 0.62, pick(rnd, stone), { r: s * 0.12 })
  }
  for (let x = 0; x < w; x += u * rr(rnd, 0.14, 0.45)) foliage(b, rnd, x, S - u * 0.012, u * 0.045, u * 0.025, 40, ['#5c5a36', '#77724a', '#948c5c'], u * 0.012)
  shaft(b, w * 0.1, 0, w * 0.45, S, u * 0.1, u * 0.45, '#ffe0a8', 0.2)
}
function ruinsFloor(b, w, h, S, F, u, rnd, mid) {
  floor(b, w, h, S, rnd, mid, { cols: ['#a4794f', '#85603e', '#4a3220'], kind: 'slab', tint: 0.2, joint: '#4a2e1a90', pitch: 0.18, rows: 6, rough: 0.25 })
  mottle(b, rnd, 0, S, w, h - S, 36, 16, u * 0.35, ['#d8b684'], 0.35)
  speckle(b.c, rnd, 0, S, w, h - S, Math.min(900, w), ['#4a2e1ac0', '#e8cc9c90'], 2)
  pool(b, w * 0.4, S + (F - S) * 0.5, u * 1.1, u * 0.18, '#ffd894', 0.2)
}

// ---- 23  Steam Bath ------------------------------------------------------------------------------
function steamWall(b, w, S, u, rnd) {
  const { c } = b
  masonry(b, rnd, 0, 0, w, S, u * 0.26, u * 0.13, ['#8b9089', '#949890', '#81867f', '#9a9d94'], { grout: '#565a55', lit: 0.2 })
  mottle(b, rnd, 0, 0, w, S, Math.round(w / 9), 10, u * 0.22, ['#e8e8dc', '#2c3430'], 0.18)
  grain(c, 0, 0, w, S, 0.12)
  const pitch = Math.max(u * 0.78, 165),
    ow = pitch * 0.66,
    top = S * 0.2
  for (const x of across(w, pitch)) {
    // Arched niche with green-blue mosaic and a warm lamp inside.
    c.save()
    c.beginPath()
    c.moveTo(x - ow / 2, S * 0.86)
    c.lineTo(x - ow / 2, top + ow / 2)
    c.arc(x, top + ow / 2, ow / 2, Math.PI, 0)
    c.lineTo(x + ow / 2, S * 0.86)
    c.closePath()
    c.clip()
    masonry(b, rnd, x - ow / 2, top, ow, S - top, u * 0.035, u * 0.035, ['#41645e', '#4c7068', '#385a55', '#567870', '#486a60'], { grout: '#a8ac9c', gap: 1, lit: 0.1, dark: 0.1, r: 0 })
    wash(b, x - ow / 2, top, ow, S - top, x - ow / 2, top, x + ow / 2, S, '#000000a0', '#00000010', '#00000050')
    glow(b, x, top + ow * 0.5, ow * 0.7, '#ffcf8c', 0.36)
    c.restore()
    c.strokeStyle = '#c4c2b2'
    c.lineWidth = u * 0.03
    c.beginPath()
    c.moveTo(x - ow / 2, S * 0.86)
    c.lineTo(x - ow / 2, top + ow / 2)
    c.arc(x, top + ow / 2, ow / 2, Math.PI, 0)
    c.lineTo(x + ow / 2, S * 0.86)
    c.stroke()
    c.strokeStyle = '#00000055'
    c.lineWidth = 1.5
    c.stroke()
    // Brass lamp on its chain.
    line(c, x, top, x, top + ow * 0.36, '#3c2e18', 1.4)
    path(c, [[x - u * 0.035, top + ow * 0.36 + u * 0.05], [x - u * 0.015, top + ow * 0.36], [x + u * 0.015, top + ow * 0.36], [x + u * 0.035, top + ow * 0.36 + u * 0.05]], b.linear(x - u * 0.035, 0, x + u * 0.035, 0, '#5a4018', '#c8a05c', '#4a3414'))
    glow(b, x, top + ow * 0.36 + u * 0.06, u * 0.1, '#ffdc9c', 0.7)
    // Pillar between niches.
    const px = x + pitch / 2,
      cw = u * 0.075
    cylinder(b, px - cw / 2, S * 0.16, cw, S * 0.84, '#a8a698', 'v', 0.25)
    block(b, px - cw * 0.8, S * 0.13, cw * 1.6, S * 0.045, '#b4b2a4', { shadow: 0 })
    block(b, px - cw * 0.75, S * 0.95, cw * 1.5, S * 0.05, '#8e8c80', { shadow: 0 })
    mottle(b, rnd, px - cw / 2, S * 0.16, cw, S * 0.8, 12, 3, cw, ['#4a504a', '#eeeee0'], 0.3)
  }
  // Marble bench with a wooden slat seat, towels and copper bowls.
  masonry(b, rnd, 0, S * 0.86, w, S * 0.14, u * 0.4, S * 0.14, ['#b0aea4', '#a8a69c', '#b8b6ac'], { grout: '#686860' })
  wash(b, 0, S * 0.885, w, S * 0.115, 0, S * 0.885, 0, S, '#00000060', '#00000018')
  cylinder(b, 0, S * 0.845, w, u * 0.035, '#8a6444', 'h', 0.25)
  grain(c, 0, S * 0.845, w, u * 0.035, 0.2, 14, 1)
  for (const [i, x] of across(w, pitch, 0.5).entries()) {
    if (i % 2) {
      for (let k = 0; k < 3; k++) block(b, x - u * 0.06, S * 0.845 - (k + 1) * u * 0.028, u * 0.12 - k * 3, u * 0.028, k % 2 ? '#c8c2b4' : '#dcd6c8', { r: 4, shadow: 0 })
    } else {
      c.fillStyle = b.linear(x - u * 0.05, 0, x + u * 0.05, 0, '#6a3a22', '#c8845a', '#5a2e1a')
      c.beginPath()
      c.ellipse(x, S * 0.845 - u * 0.03, u * 0.05, u * 0.032, 0, 0, Math.PI)
      c.fill()
    }
  }
  // Steam.
  for (let i = 0; i < 60; i++) pool(b, rnd() * w, S * rr(rnd, 0.45, 1), u * rr(rnd, 0.16, 0.5), u * rr(rnd, 0.06, 0.18), '#dfe6e0', 0.1, false)
  wash(b, 0, 0, w, S, 0, 0, 0, S, '#1a201c70', '#1a201c00', '#dfe6e02a')
}
function steamFloor(b, w, h, S, F, u, rnd, mid) {
  floor(b, w, h, S, rnd, mid, { cols: ['#8a8e86', '#666a64', '#30342f'], tint: 0.15, joint: '#30342f99', pitch: 0.13, gloss: 0.35 })
  for (let i = 0; i < 18; i++) pool(b, rnd() * w, S + (h - S) * rr(rnd, 0, 0.45), u * rr(rnd, 0.2, 0.5), u * 0.05, '#e4eae4', 0.14, false)
  pool(b, w * 0.5, S + (F - S) * 0.45, u * 1.1, u * 0.16, '#ffd8a0', 0.16)
}

// ---- 24  Snow Cable Station ----------------------------------------------------------------------
function cableWall(b, w, S, u, rnd) {
  const { c } = b
  wash(b, 0, 0, w, S, 0, 0, 0, S, '#587492', '#96aec4', '#d4dce2')
  clouds(b, rnd, w, S * 0.1, S * 0.4, 16, u * 0.2, u * 0.7, '#eef2f4', 0.55)
  const snowRidge = (y, amp, rock, step, snow) => {
    const pts = ridge(b, rnd, 0, w, y, amp, S, rock, { step, rough: 0.35 })
    c.save()
    path(c, [...pts, [w + 99, S], [-99, S]], '#00000000')
    c.clip()
    wash(b, 0, y - amp, w, amp, 0, y - amp * 0.95, 0, y - amp * 0.2, al(snow, 0.98), al(snow, 0.75), al(snow, 0))
    // Gullies and snow streaks down the faces.
    for (let i = 0; i < w / 9; i++) {
      const x = rnd() * w,
        yy = y - amp * rr(rnd, 0, 0.9)
      line(c, x, yy, x + rr(rnd, -14, 14), yy + rr(rnd, 8, 30), al(rnd() > 0.5 ? snow : '#34465a', 0.45), rr(rnd, 1, 2.6))
    }
    c.restore()
  }
  snowRidge(S * 0.62, S * 0.32, '#94a8bc', 0.13, '#eef3f7')
  wash(b, 0, S * 0.4, w, S * 0.3, 0, S * 0.4, 0, S * 0.68, '#d4dce200', '#d4dce2b0')
  snowRidge(S * 0.78, S * 0.28, '#647a90', 0.17, '#e4ebf0')
  wash(b, 0, S * 0.62, w, S * 0.24, 0, S * 0.62, 0, S * 0.82, '#c4ced600', '#c4ced690')
  ridge(b, rnd, 0, w, S * 0.9, S * 0.12, S, b.linear(0, S * 0.75, 0, S, '#e8eef2', '#a8bccc'), { step: 0.2, smooth: true })
  for (let x = 0; x < w; x += u * rr(rnd, 0.02, 0.09)) {
    const hh = S * rr(rnd, 0.04, 0.1),
      y = S * rr(rnd, 0.84, 0.92)
    path(c, [[x, y - hh], [x + hh * 0.3, y], [x - hh * 0.3, y]], '#34505c')
  }
  // Pylon, cables and the gondola.
  const px = w * 0.8
  path(c, [[px - u * 0.07, S], [px - u * 0.015, S * 0.34], [px + u * 0.015, S * 0.34], [px + u * 0.07, S]], null, '#3c464e', 3)
  for (let y = S * 0.42; y < S; y += S * 0.1) {
    const k = (y - S * 0.34) / (S * 0.66),
      hw = u * (0.015 + 0.055 * k)
    line(c, px - hw, y, px + hw, y + S * 0.08, '#3c464e', 1.4)
    line(c, px + hw, y, px - hw, y + S * 0.08, '#3c464e', 1.4)
  }
  const cy = (x) => S * 0.34 + (x - px) * 0.12
  line(c, 0, cy(0), w, cy(w), '#2a3238', 2.4)
  line(c, 0, cy(0) + 12, w, cy(w) + 12, '#2a323899', 1.2)
  const gx = w * 0.57,
    gy = cy(gx),
    gw = u * 0.22,
    gh = u * 0.16
  line(c, gx, gy, gx, gy + u * 0.08, '#2a3238', 3)
  block(b, gx - gw / 2, gy + u * 0.08, gw, gh, '#8e3d32', { r: gw * 0.14, shadow: 0 })
  wash(b, gx - gw * 0.42, gy + u * 0.08 + gh * 0.16, gw * 0.84, gh * 0.44, 0, gy + u * 0.1, 0, gy + u * 0.08 + gh * 0.6, '#dce8f0', '#6c8496')
  c.fillStyle = '#8e3d32'
  for (const k of [-0.14, 0.14]) c.fillRect(gx + gw * k - 1.5, gy + u * 0.08 + gh * 0.14, 3, gh * 0.5)
  // Station canopy: heavy timber with snow on the beam.
  const timber = ['#5a4232', '#664c38', '#4e382a']
  for (const x of across(w, Math.max(u * 1.5, 300), 0.5)) {
    boards(b, rnd, x - u * 0.05, 0, u * 0.1, S, u * 0.034, timber)
    line(c, x, S * 0.34, x - u * 0.24, S * 0.13, '#4c3628', u * 0.035)
    line(c, x, S * 0.34, x + u * 0.24, S * 0.13, '#4c3628', u * 0.035)
  }
  block(b, -4, S * 0.08, w + 8, S * 0.07, '#54402f', { shadow: 0 })
  grain(c, 0, S * 0.08, w, S * 0.07, 0.2, 14, 1)
  for (let x = 0; x < w; x += u * rr(rnd, 0.02, 0.07)) {
    const len = u * rr(rnd, 0.01, 0.07)
    path(c, [[x - 2, S * 0.15], [x + 2, S * 0.15], [x, S * 0.15 + len]], '#dcecf4b0')
  }
  wash(b, 0, S * 0.9, w, S * 0.1, 0, S * 0.9, 0, S, '#686e74', '#4a5056')
  for (let x = 0; x < w; x += u * 0.12) pool(b, x, S * 0.9, u * rr(rnd, 0.06, 0.14), u * 0.02, '#eef4f8', 0.95, false)
}
function cableFloor(b, w, h, S, F, u, rnd, mid) {
  floor(b, w, h, S, rnd, mid, { cols: ['#767c82', '#585e65', '#2c3036'], kind: 'plank', tint: 0.18, joint: '#1a1e22b0', pitch: 0.09, gloss: 0.2 })
  mottle(b, rnd, 0, S, w, (h - S) * 0.6, 40, 10, u * 0.2, ['#eef4f8'], 0.3)
  speckle(b.c, rnd, 0, S, w, h - S, Math.min(700, w), ['#eef4f8c0'], 1.8)
}

// ---- 27  Circus Backstage ------------------------------------------------------------------------
function backstageWall(b, w, S, u, rnd) {
  const { c } = b
  wash(b, 0, 0, w, S, 0, 0, 0, S, '#4a2c2a', '#5c3832', '#3c2420')
  // Canvas tent panels hanging in folds: faded oxblood and old cream.
  const fw = Math.max(u * 0.22, 48)
  for (const [i, x] of across(w, fw).entries()) {
    const cream = Math.floor(i / 2) % 2
    wash(b, x, 0, fw + 1, S, x, 0, x + fw, 0, ...(cream ? ['#6c5a48', '#a89072', '#54443a'] : ['#3c1c1c', '#75383a', '#2c1416']))
    line(c, x + fw * 0.5, 0, x + fw * 0.5 + rr(rnd, -6, 6), S, '#00000030', rr(rnd, 2, 6))
  }
  mottle(b, rnd, 0, 0, w, S, Math.round(w / 14), 10, u * 0.2, ['#000000', '#d8b890'], 0.14)
  grain(c, 0, 0, w, S, 0.2, 1.4)
  wash(b, 0, 0, w, S, 0, 0, 0, S, '#0a0406d0', '#0a040640', '#0a040650')
  // Ropes and a pulley.
  for (const [x0, x1] of [[w * 0.06, w * 0.22], [w * 0.95, w * 0.8], [w * 0.36, w * 0.34]]) {
    line(c, x0, 0, x1, S, '#1c1008', 4)
    line(c, x0 - 1, 0, x1 - 1, S, '#b89c6c', 1.8)
  }
  // Make-up vanity with a bulb-framed mirror.
  const vx = w * 0.5,
    mw = u * 0.46,
    mh = u * 0.4,
    my = S - u * 0.72
  glow(b, vx, my + mh / 2, u * 0.8, '#ffbe74', 0.3)
  block(b, vx - mw / 2 - u * 0.04, my - u * 0.04, mw + u * 0.08, mh + u * 0.08, '#5a3a22', { r: 6, shadow: 0 })
  wash(b, vx - mw / 2, my, mw, mh, vx - mw / 2, my, vx + mw / 2, my + mh, '#56646a', '#8c969a', '#3a444c')
  gloss(b, vx - mw / 2, my, mw, mh, 0.22)
  const bulb = (x, y) => {
    glow(b, x, y, u * 0.05, '#ffcf88', 0.7)
    b.oval(x, y, u * 0.012, u * 0.012, '#fff2d4')
  }
  for (let k = 0; k <= 6; k++) bulb(vx - mw / 2 + (mw * k) / 6, my - u * 0.018)
  for (let k = 1; k <= 4; k++) {
    bulb(vx - mw / 2 - u * 0.018, my + (mh * k) / 5)
    bulb(vx + mw / 2 + u * 0.018, my + (mh * k) / 5)
  }
  block(b, vx - mw * 0.66, S - u * 0.26, mw * 1.32, u * 0.045, '#6c4428', { shadow: 0 })
  grain(c, vx - mw * 0.66, S - u * 0.26, mw * 1.32, u * 0.045, 0.2, 14, 1)
  for (const k of [-0.6, 0.54]) block(b, vx + mw * k, S - u * 0.22, u * 0.035, u * 0.22, '#4a2c18')
  for (let i = 0; i < 9; i++) {
    const x = vx - mw * 0.55 + rnd() * mw * 1.05,
      hh = u * rr(rnd, 0.025, 0.07)
    block(b, x, S - u * 0.26 - hh, u * 0.018, hh, pick(rnd, ['#8c5a50', '#6c7a74', '#c0b49c', '#a88450']), { r: 3, shadow: 0 })
  }
  // Costume rail.
  const rx = w * 0.17,
    rw = u * 0.55,
    ry = S - u * 0.56
  shade(b, rx, S, rw * 0.6, u * 0.05, 0.5)
  cylinder(b, rx - rw / 2, ry, rw, 4, '#8a8076', 'h', 0.6)
  for (const k of [-0.5, 0.48]) cylinder(b, rx + rw * k, ry, 4, S - ry, '#70685e')
  for (let i = 0; i < 7; i++) {
    const x = rx - rw * 0.4 + i * rw * 0.13,
      col = pick(rnd, ['#6c2c30', '#2c4a52', '#8a6a34', '#4c3656', '#b4a488']),
      len = u * rr(rnd, 0.26, 0.42),
      hw = u * 0.045
    path(c, [[x, ry + 6], [x + hw, ry + 18], [x + hw * 0.6, ry + 30], [x + hw * 1.1, ry + len], [x - hw * 1.1, ry + len], [x - hw * 0.6, ry + 30], [x - hw, ry + 18]], col)
    wash(b, x - hw, ry + 12, hw * 2, len - 12, x - hw, 0, x + hw, 0, '#00000066', '#ffffff18', '#00000066')
  }
  // Steamer trunks and a drum.
  const trunk = (x, y, tw, th, col) => {
    block(b, x - tw / 2, y - th, tw, th, col, { r: 4 })
    for (const k of [0.18, 0.82]) block(b, x - tw / 2 + tw * k - 3, y - th, 6, th, '#8c6c3c', { shadow: 0 })
    block(b, x - tw / 2, y - th * 0.68, tw, 4, '#8c6c3c', { shadow: 0 })
    grain(c, x - tw / 2, y - th, tw, th, 0.2)
  }
  trunk(w * 0.83, S, u * 0.36, u * 0.2, '#4c2e20')
  trunk(w * 0.81, S - u * 0.2, u * 0.24, u * 0.14, '#2c3c3c')
  trunk(w * 0.34, S, u * 0.2, u * 0.13, '#3c2a34')
}
function backstageFloor(b, w, h, S, F, u, rnd, mid) {
  floor(b, w, h, S, rnd, mid, { cols: ['#6c4c32', '#503722', '#261a10'], kind: 'plank', tint: 0.2, joint: '#180e08cc', pitch: 0.085 })
  speckle(b.c, rnd, 0, S, w, h - S, Math.min(1200, w), ['#e0c08880', '#00000060'], 1.8)
  pool(b, w * 0.5, S + (F - S) * 0.4, u * 1.0, u * 0.18, '#ffc880', 0.24)
}

// ---- 28  Tower Service Walk ----------------------------------------------------------------------
function towerWall(b, w, S, u, rnd) {
  const { c } = b
  wash(b, 0, 0, w, S, 0, 0, 0, S, '#384c6c', '#6c7e98', '#c4a894', '#e4c49c')
  clouds(b, rnd, w, S * 0.05, S * 0.45, 26, u * 0.25, u * 0.9, '#d8c4bc', 0.35)
  clouds(b, rnd, w, 0, S * 0.3, 16, u * 0.25, u * 0.8, '#2c3c58', 0.45)
  glow(b, w * 0.3, S * 0.68, u * 1.1, '#ffd8a0', 0.45)
  const ws = Math.max(1.5, u * 0.006)
  // The city lies far below.
  skyline(b, rnd, w, S * 0.82, S, S * 0.02, S * 0.14, u * 0.04, u * 0.1, '#9c8c90', '#ffe8c0', 0.05, ws)
  wash(b, 0, S * 0.7, w, S * 0.2, 0, S * 0.7, 0, S * 0.86, '#d8bca000', '#d8bca0a0')
  skyline(b, rnd, w, S * 0.91, S, S * 0.02, S * 0.17, u * 0.05, u * 0.13, '#645c6c', '#ffd898', 0.16, ws * 1.2)
  skyline(b, rnd, w, S * 0.98, S, S * 0.02, S * 0.11, u * 0.08, u * 0.18, '#3a3848', '#ffd48c', 0.2, ws * 1.4)
  // Lattice mast members.
  const steel = '#4a4e56'
  const brace = (x0, y0, x1, y1, t) => {
    line(c, x0, y0, x1, y1, '#23262c', t)
    line(c, x0 - t * 0.2, y0 - t * 0.2, x1 - t * 0.2, y1 - t * 0.2, '#8c8a88', t * 0.3)
  }
  for (const x of across(w, Math.max(u * 1.7, 330), 0.5)) {
    const hw = u * 0.17
    for (let y = -S * 0.05; y < S; y += S * 0.25) {
      brace(x - hw, y, x + hw, y + S * 0.25, u * 0.016)
      brace(x + hw, y, x - hw, y + S * 0.25, u * 0.016)
      brace(x - hw, y, x + hw, y, u * 0.022)
    }
    for (const k of [-1, 1]) {
      cylinder(b, x + k * hw - u * 0.025, 0, u * 0.05, S, steel, 'v', 0.35)
      for (let y = S * 0.2; y < S; y += S * 0.25) rivets(c, x + k * hw - u * 0.012, x + k * hw + u * 0.014, y, u * 0.024)
    }
  }
  brace(0, S * 0.14, w, S * 0.05, u * 0.01)
  // Aircraft warning lamp.
  const lx = w * 0.62
  cylinder(b, lx - 2, S * 0.2, 4, S * 0.52, steel)
  glow(b, lx, S * 0.2, u * 0.14, '#ff5a40', 0.6)
  b.oval(lx, S * 0.2, u * 0.014, u * 0.018, '#ff9a80')
  // Guard rail and toe board in faded safety yellow.
  for (const x of across(w, u * 0.42)) cylinder(b, x, S * 0.7, u * 0.022, S * 0.3, '#8e7a44')
  cylinder(b, 0, S * 0.69, w, u * 0.028, '#b0984e', 'h', 0.4)
  cylinder(b, 0, S * 0.83, w, u * 0.018, '#96813f', 'h', 0.3)
  cylinder(b, 0, S * 0.93, w, S * 0.07, '#4c4c4e', 'h', 0.2)
  mottle(b, rnd, 0, S * 0.66, w, S * 0.34, Math.round(w / 12), 3, u * 0.05, ['#5a2c14'], 0.3)
}
function gratingFloor(b, w, h, S, F, u, rnd, mid) {
  const { c } = b
  floor(b, w, h, S, rnd, mid, { cols: ['#5c5e62', '#43454a', '#1e2024'], tint: 0.12, joint: '#101214dd', pitch: 0.18, rows: 5 })
  c.fillStyle = '#00000060'
  for (let i = 1; i < 40; i++) {
    const t = Math.pow(i / 40, 1.6),
      y = S + (h - S) * t,
      sw = 5 + 16 * t
    for (let x = (i % 2) * sw; x < w; x += sw * 2) c.fillRect(x, y, sw, 1 + 2.6 * t)
  }
  pool(b, w * 0.35, S + (F - S) * 0.4, u * 1.1, u * 0.16, '#ffd8a0', 0.14)
}

// ---- 29  Rainhouse -------------------------------------------------------------------------------
function glassFrame(b, rnd, w, S, u, col, pitch) {
  const { c } = b
  for (const x of across(w, pitch, 0.5)) {
    cylinder(b, x - u * 0.016, 0, u * 0.032, S, col, 'v', 0.3)
    // Iron arch spanning each bay.
    c.strokeStyle = col
    c.lineWidth = u * 0.02
    c.beginPath()
    c.moveTo(x, S * 0.42)
    c.quadraticCurveTo(x + pitch / 2, S * 0.04, x + pitch, S * 0.42)
    c.stroke()
    c.strokeStyle = '#ffffff30'
    c.lineWidth = 1.2
    c.stroke()
    line(c, x + pitch / 2, 0, x + pitch / 2, S, col, u * 0.01)
  }
  for (const y of [0.22, 0.42, 0.66]) cylinder(b, 0, S * y, w, u * 0.012, col, 'h', 0.3)
}
function rainhouseWall(b, w, S, u, rnd) {
  const { c } = b
  wash(b, 0, 0, w, S, 0, 0, 0, S, '#7e8e90', '#a4b0aa', '#8a9888')
  clouds(b, rnd, w, 0, S * 0.3, 18, u * 0.2, u * 0.7, '#5c6a70', 0.5)
  // Garden outside, softened by wet glass.
  for (let x = 0; x < w; x += u * 0.12) foliage(b, rnd, x, S * rr(rnd, 0.56, 0.7), u * 0.14, S * 0.1, 70, ['#7c9080', '#869a88'], u * 0.028)
  wash(b, 0, S * 0.4, w, S * 0.6, 0, S * 0.4, 0, S, '#a8b4aa00', '#a8b4aa60')
  for (let x = 0; x < w; x += u * 0.16) foliage(b, rnd, x, S * rr(rnd, 0.68, 0.8), u * 0.14, S * 0.09, 80, ['#566c56', '#627a5e'], u * 0.028)
  glassFrame(b, rnd, w, S, u, '#3c4846', Math.max(u * 0.8, 170))
  // Rain running down the glass.
  c.lineCap = 'round'
  for (let i = 0; i < w * 0.5; i++) {
    const x = rnd() * w,
      y = rnd() * S * 0.78,
      len = rr(rnd, 3, 18)
    line(c, x, y, x + 0.6, y + len, al('#e8f2f4', rr(rnd, 0.12, 0.4)), rr(rnd, 0.6, 1.3))
    if (rnd() > 0.7) b.oval(x + 0.6, y + len, 1.4, 1.8, '#f4fafa70')
  }
  // Potting bench, terracotta pots and lush indoor plants.
  const by = S - u * 0.24
  wash(b, 0, by, w, S - by, 0, by, 0, S, '#1c241ea0', '#1c241ee0')
  for (let x = u * 0.1; x < w; x += u * rr(rnd, 0.17, 0.3)) {
    const s = u * rr(rnd, 0.04, 0.065)
    foliage(b, rnd, x, by - s * 2.4, s * 1.7, s * 1.5, 70, ['#243c26', '#34542f', '#4c6e3c', '#6a8a4c'], s * 0.45)
    path(c, [[x - s, by - s * 1.3], [x + s, by - s * 1.3], [x + s * 0.7, by], [x - s * 0.7, by]], b.linear(x - s, 0, x + s, 0, '#6c3c28', '#a86a48', '#52281a'))
    block(b, x - s * 1.08, by - s * 1.42, s * 2.16, s * 0.26, '#99603f', { shadow: 0 })
  }
  block(b, -4, by, w + 8, u * 0.04, '#6c5238', { shadow: 0 })
  grain(c, 0, by, w, u * 0.04, 0.24, 14, 1)
  for (const x of across(w, u * 0.62)) block(b, x, by + u * 0.04, u * 0.035, S - by - u * 0.04, '#4c3826', { shadow: 0 })
  for (const x of [w * 0.06, w * 0.94, w * 0.22, w * 0.78]) {
    for (let k = 0; k < 9; k++) frond(b, rnd, x, S, -Math.PI / 2 + (k - 4) * 0.32, u * rr(rnd, 0.24, 0.46), pick(rnd, ['#243e28', '#31542f', '#456a3a']), 0.55)
  }
}
function brickFloor(tones, joint, sheen) {
  return (b, w, h, S, F, u, rnd, mid) => {
    floor(b, w, h, S, rnd, mid, { cols: tones, tint: 0.22, joint, pitch: 0.075, rows: 11 })
    for (let i = 0; i < 9; i++) pool(b, rnd() * w, S + (h - S) * rr(rnd, 0.08, 0.5), u * rr(rnd, 0.12, 0.4), u * 0.03, sheen, 0.22, false)
  }
}

// ---- 30  Wind Observatory ------------------------------------------------------------------------
function dial(b, x, y, r, face, hands) {
  const { c } = b
  shade(b, x + r * 0.2, y + r * 0.25, r * 1.35, r * 1.3, 0.45)
  b.oval(x, y, r * 1.16, r * 1.16, b.linear(x - r, y - r, x + r, y + r, '#c8a868', '#7a5c30', '#3c2a14'))
  b.oval(x, y, r, r, b.radial(x - r * 0.4, y - r * 0.4, 0, x, y, r * 1.1, face, face, '#8a8474'))
  c.strokeStyle = '#2c2418'
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * TAU,
      k = i % 4 ? 0.89 : 0.82
    c.lineWidth = i % 4 ? 0.8 : 1.8
    c.beginPath()
    c.moveTo(x + Math.cos(a) * r * k, y + Math.sin(a) * r * k)
    c.lineTo(x + Math.cos(a) * r * 0.94, y + Math.sin(a) * r * 0.94)
    c.stroke()
  }
  for (const [a, len, lw] of hands) line(c, x - Math.cos(a) * r * 0.14, y - Math.sin(a) * r * 0.14, x + Math.cos(a) * r * len, y + Math.sin(a) * r * len, '#241c14', Math.max(1.2, r * lw))
  b.oval(x, y, r * 0.07, r * 0.07, '#8a6a34')
  gloss(b, x - r * 0.72, y - r * 0.72, r * 1.44, r * 1.44, 0.12)
}
function observatoryWall(b, w, S, u, rnd) {
  const { c } = b
  boards(b, rnd, 0, 0, w, S, u * 0.13, ['#5c4230', '#644a36', '#523a2a', '#6a503a'])
  wash(b, 0, 0, w, S, 0, 0, 0, S, '#0e0a08c8', '#0e0a0830', '#0e0a0860')
  // Tall round-headed windows onto racing cloud.
  const pitch = Math.max(u * 1.15, 240),
    ow = Math.min(pitch * 0.56, u * 0.62)
  for (const x of across(w, pitch)) {
    const top = S * 0.2,
      bot = S * 0.72
    c.save()
    c.beginPath()
    c.moveTo(x - ow / 2, bot)
    c.lineTo(x - ow / 2, top + ow / 2)
    c.arc(x, top + ow / 2, ow / 2, Math.PI, 0)
    c.lineTo(x + ow / 2, bot)
    c.closePath()
    c.fillStyle = b.linear(0, top, 0, bot, '#54708c', '#94aabc', '#d0d4d0')
    c.fill()
    c.clip()
    c.translate(x - ow / 2, 0)
    clouds(b, rnd, ow, top, bot - top, 16, ow * 0.2, ow * 0.6, '#eef0ee', 0.7)
    clouds(b, rnd, ow, top, (bot - top) * 0.5, 7, ow * 0.2, ow * 0.5, '#5c6c7c', 0.5)
    ridge(b, rnd, 0, ow, bot - S * 0.05, S * 0.09, bot, '#5c7080', { step: 0.3 })
    c.restore()
    c.strokeStyle = '#2c1e14'
    c.lineWidth = u * 0.04
    c.beginPath()
    c.moveTo(x - ow / 2, bot)
    c.lineTo(x - ow / 2, top + ow / 2)
    c.arc(x, top + ow / 2, ow / 2, Math.PI, 0)
    c.lineTo(x + ow / 2, bot)
    c.closePath()
    c.stroke()
    line(c, x, top, x, bot, '#2c1e14', u * 0.016)
    line(c, x - ow / 2, top + ow / 2, x + ow / 2, top + ow / 2, '#2c1e14', u * 0.016)
    block(b, x - ow * 0.6, bot, ow * 1.2, u * 0.035, '#7a5a40', { shadow: 0 })
    shaft(b, x, top + ow / 2, x + ow * 0.4, S, ow * 0.4, ow * 0.8, '#dce8f0', 0.12)
  }
  // Instruments between the windows.
  for (const [i, x] of across(w, pitch, 0.5).entries()) {
    const r = u * 0.085
    dial(b, x, S * 0.34, r, '#ddd6c2', [[-0.5 + i * 1.7, 0.72, 0.07]])
    dial(b, x, S * 0.34 + r * 2.7, r * 0.62, '#d4ccb8', [[2.2 + i, 0.6, 0.08], [-1.2, 0.8, 0.05]])
  }
  // Chart desk with rolled maps, a brass anemometer and a lamp.
  const dy = S - u * 0.25
  block(b, -4, dy, w + 8, u * 0.045, '#76543a', { shadow: 0 })
  grain(c, 0, dy, w, u * 0.045, 0.24, 14, 1)
  wash(b, 0, dy + u * 0.045, w, S - dy - u * 0.045, 0, dy, 0, S, '#0c0806c0', '#0c0806a0')
  for (const x of across(w, u * 0.46)) {
    block(b, x, dy + u * 0.07, u * 0.36, u * 0.15, '#4c3626', { shadow: 0 })
    b.oval(x + u * 0.18, dy + u * 0.12, 3.5, 3.5, '#b0904c')
  }
  for (let i = 0; i < 7; i++) {
    const x = w * (0.08 + i * 0.14) + rr(rnd, -20, 20)
    cylinder(b, x, dy - u * 0.025, u * rr(rnd, 0.1, 0.18), u * 0.025, '#c4b490', 'h', 0.3)
  }
  for (const x of [w * 0.26, w * 0.74]) {
    cylinder(b, x - 2, dy - u * 0.2, 4, u * 0.2, '#9a7c44', 'v', 0.6)
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + 0.4,
        ex = x + Math.cos(a) * u * 0.09,
        ey = dy - u * 0.2 + Math.sin(a) * u * 0.035
      line(c, x, dy - u * 0.2, ex, ey, '#b09050', 2)
      b.oval(ex, ey, u * 0.022, u * 0.022, b.radial(ex - u * 0.008, ey - u * 0.008, 0, ex, ey, u * 0.026, '#f0d898', '#9a7430', '#3c2a10'))
    }
  }
}
function parquet(b, w, h, S, F, u, rnd, mid) {
  floor(b, w, h, S, rnd, mid, { cols: ['#6a4a32', '#4c3424', '#241810'], kind: 'plank', tint: 0.22, joint: '#160e08cc', pitch: 0.07, gloss: 0.18 })
  pool(b, w * 0.5, S + (F - S) * 0.45, u * 1.2, u * 0.18, '#ffd294', 0.18)
}

// ---- 31  Storm Cargo Port ------------------------------------------------------------------------
function containerStack(b, rnd, x, S, cw, ch, levels, cols, haze) {
  const { c } = b
  for (let i = 0; i < levels; i++) {
    const y = S - (i + 1) * ch,
      xx = x + (i ? rr(rnd, -cw * 0.1, cw * 0.1) : 0),
      col = pick(rnd, cols)
    c.fillStyle = col
    c.fillRect(xx, y, cw - 2, ch - 1)
    for (let k = xx + 6; k < xx + cw - 8; k += Math.max(5, cw * 0.06)) {
      c.fillStyle = '#00000048'
      c.fillRect(k, y + 4, 2, ch - 9)
      c.fillStyle = '#ffffff1c'
      c.fillRect(k + 2, y + 4, 1.4, ch - 9)
    }
    block(b, xx, y, cw - 2, 4, col, { shadow: 0 })
    block(b, xx, y + ch - 5, cw - 2, 4, col, { shadow: 0 })
    wash(b, xx, y, cw, ch, 0, y, 0, y + ch, '#ffffff14', '#00000000', '#00000040')
    mottle(b, rnd, xx, y, cw - 2, ch, 7, 4, ch * 0.4, ['#3a1c0c', '#1c1c1c', '#c08858'], 0.3)
    if (haze) {
      c.fillStyle = al('#8c969c', haze)
      c.fillRect(xx, y, cw - 2, ch)
    }
  }
}
function portWall(b, w, S, u, rnd) {
  const { c } = b
  wash(b, 0, 0, w, S, 0, 0, 0, S, '#39434e', '#66727c', '#a0a6a4')
  clouds(b, rnd, w, 0, S * 0.4, 44, u * 0.2, u * 0.75, '#2a323c', 0.7)
  clouds(b, rnd, w, S * 0.12, S * 0.3, 22, u * 0.2, u * 0.6, '#c4c8c4', 0.34)
  // Far shore and gantry cranes fading into the rain.
  ridge(b, rnd, 0, w, S * 0.7, S * 0.07, S, '#77828a', { step: 0.1 })
  const crane = (x, hh, col, t) => {
    const top = S - hh
    for (const k of [-1, 1]) {
      line(c, x + k * u * 0.14, S, x + k * u * 0.07, top, col, t)
      line(c, x + k * u * 0.14, S - hh * 0.35, x - k * u * 0.09, S - hh * 0.68, col, t * 0.4)
    }
    block(b, x - u * 0.45, top - u * 0.035, u * 0.82, u * 0.035, col, { shadow: 0 })
    line(c, x - u * 0.45, top - u * 0.03, x, top - u * 0.17, col, t * 0.4)
    line(c, x + u * 0.37, top - u * 0.03, x, top - u * 0.17, col, t * 0.4)
    line(c, x, top, x, top - u * 0.17, col, t)
    line(c, x - u * 0.28, top, x - u * 0.28, top + hh * 0.3, col, 1)
    glow(b, x, top - u * 0.17, u * 0.05, '#ff7a5a', 0.55)
  }
  crane(w * 0.3, S * 0.62, '#6c767e', u * 0.022)
  crane(w * 0.88, S * 0.58, '#727c84', u * 0.02)
  wash(b, 0, S * 0.4, w, S * 0.4, 0, S * 0.45, 0, S * 0.8, '#9ca2a200', '#9ca2a260')
  const cw = Math.max(u * 0.42, 90),
    ch = cw * 0.38
  for (let x = -20; x < w; x += cw * 0.86) containerStack(b, rnd, x, S * 0.93, cw * 0.86, ch * 0.86, 1 + Math.floor(rnd() * 3), ['#7e5c54', '#5c7078', '#8e8466', '#5c6664'], 0.42)
  crane(w * 0.66, S * 0.74, '#53483c', u * 0.032)
  for (const side of [0, 1]) {
    for (let i = 0; i < 2; i++) {
      const x = side ? w - (i + 1) * cw * 1.04 : i * cw * 1.04
      containerStack(b, rnd, x, S, cw * 1.04, ch, 3 - i, ['#7c4434', '#3c5864', '#8c7444', '#4c5854'], 0)
    }
  }
  // Bollards, mooring chain and a flood lamp.
  for (const x of across(w, u * 0.62, 0.5)) {
    shade(b, x, S, u * 0.07, u * 0.016, 0.6)
    cylinder(b, x - u * 0.03, S - u * 0.08, u * 0.06, u * 0.08, '#3a3c3e', 'v', 0.3)
    b.oval(x, S - u * 0.08, u * 0.045, u * 0.018, '#56585a')
    c.strokeStyle = '#26282a'
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(x, S - u * 0.06)
    c.quadraticCurveTo(x + u * 0.31, S + u * 0.02, x + u * 0.62, S - u * 0.06)
    c.stroke()
  }
  for (const x of [w * 0.18, w * 0.78]) {
    cylinder(b, x - 2, S * 0.3, 4, S * 0.7, '#3c4246')
    glow(b, x, S * 0.3, u * 0.28, '#ffe4b0', 0.45)
    block(b, x - u * 0.035, S * 0.285, u * 0.07, u * 0.025, '#e8d8b0', { shadow: 0 })
  }
  // Sheeting rain.
  for (let i = 0; i < w * 0.35; i++) {
    const x = rnd() * w,
      y = rnd() * S
    line(c, x, y, x - 4, y + 16, '#d8e0e422', 0.8)
  }
}
function wetConcrete(b, w, h, S, F, u, rnd, mid) {
  floor(b, w, h, S, rnd, mid, { cols: ['#666a6c', '#4a4e51', '#222528'], tint: 0.1, joint: '#1c1e20b0', pitch: 0.24, rows: 4, gloss: 0.25, rough: 0.22 })
  for (let i = 0; i < 11; i++) pool(b, rnd() * w, S + (h - S) * rr(rnd, 0.05, 0.55), u * rr(rnd, 0.14, 0.45), u * 0.035, '#bcc6cc', 0.2, false)
}

// ---- 32  Canyon Walkway --------------------------------------------------------------------------
function canyonWall(b, w, S, u, rnd) {
  const { c } = b
  wash(b, 0, 0, w, S, 0, 0, 0, S, '#6c8cac', '#a8bcc8', '#e8d4b4')
  clouds(b, rnd, w, 0, S * 0.3, 10, u * 0.2, u * 0.7, '#f4ece0', 0.5)
  const mesa = (x0, x1, top, col, strata) => {
    const pts = [[x0 - u * 0.1, S]]
    for (let x = x0, k = 0; x <= x1; x += Math.max(18, (x1 - x0) / 7), k++) {
      const y = top + rr(rnd, 0, S * 0.07)
      pts.push([x + rr(rnd, -6, 6), y], [x + (x1 - x0) / 10, y + rr(rnd, -4, 6)])
    }
    pts.push([x1 + u * 0.1, S])
    c.save()
    path(c, pts, col)
    c.clip()
    for (let y = top; y < S; y += rr(rnd, S * 0.02, S * 0.07)) {
      c.fillStyle = al(rnd() > 0.5 ? '#f4d4ac' : '#54241a', strata * rr(rnd, 0.4, 1))
      c.fillRect(x0 - u * 0.1, y, x1 - x0 + u * 0.2, rr(rnd, 2, S * 0.025))
    }
    // Short broken erosion gullies rather than full-height stripes.
    for (let i = 0; i < (x1 - x0) / 5; i++) {
      const x = rr(rnd, x0, x1),
        y = rr(rnd, top, S)
      line(c, x, y, x + rr(rnd, -5, 5), y + rr(rnd, 8, S * 0.14), al('#3c1810', strata * 0.9), rr(rnd, 1, 6))
    }
    mottle(b, rnd, x0, top, x1 - x0, S - top, 18, 6, u * 0.12, ['#3c1810', '#f4c89c'], strata * 0.5)
    wash(b, x0, top, x1 - x0, S - top, x0, 0, x1, 0, '#ffd8a838', '#00000000', '#1c0c1448')
    c.restore()
  }
  mesa(w * 0.24, w * 0.46, S * 0.46, '#c4a498', 0.14)
  mesa(w * 0.54, w * 0.78, S * 0.4, '#bc9c94', 0.14)
  wash(b, 0, S * 0.5, w, S * 0.35, 0, S * 0.5, 0, S * 0.82, '#e8d4b400', '#e8d4b490')
  mesa(w * 0.36, w * 0.62, S * 0.68, '#ac7c68', 0.22)
  wash(b, 0, S * 0.7, w, S * 0.3, 0, S * 0.7, 0, S, '#dcc4a800', '#dcc4a870')
  mesa(-20, w * 0.2, S * 0.1, '#96543c', 0.45)
  mesa(w * 0.82, w + 20, S * 0.04, '#8a4a38', 0.45)
  mesa(-20, w * 0.09, S * 0.44, '#7a3c2a', 0.4)
  mesa(w * 0.92, w + 20, S * 0.5, '#70362a', 0.4)
  grain(c, 0, S * 0.04, w, S * 0.96, 0.1)
  // Rope bridge railing across the gorge.
  const posts = across(w, u * 0.55, 0.5)
  for (const x of posts) {
    boards(b, rnd, x - u * 0.022, S * 0.68, u * 0.044, S * 0.32, u * 0.044, ['#6c4a30', '#5c3e28'])
    b.oval(x, S * 0.68, u * 0.022, u * 0.01, '#8c6a48')
  }
  for (const x of posts) {
    for (const [y, sag] of [[0.71, 0.07], [0.86, 0.04]]) {
      for (const [col, lw] of [['#3c2a18', 4.4], ['#b89a6c', 2.2]]) {
        c.strokeStyle = col
        c.lineWidth = lw
        c.beginPath()
        c.moveTo(x, S * y)
        c.quadraticCurveTo(x + u * 0.275, S * (y + sag), x + u * 0.55, S * y)
        c.stroke()
      }
    }
  }
  for (let x = 0; x < w; x += u * rr(rnd, 0.2, 0.5)) foliage(b, rnd, x, S - u * 0.015, u * 0.06, u * 0.03, 50, ['#4c5234', '#6c7048', '#8c8a5c'], u * 0.012)
}
function rockFloor(b, w, h, S, F, u, rnd, mid) {
  floor(b, w, h, S, rnd, mid, { cols: ['#9a6448', '#784a34', '#3c241a'], kind: 'slab', tint: 0.22, joint: '#44261890', pitch: 0.2, rows: 5, rough: 0.3 })
  speckle(b.c, rnd, 0, S, w, h - S, Math.min(1000, w), ['#3c201480', '#f0c89870'], 2.2)
  pool(b, w * 0.4, S + (F - S) * 0.45, u * 1.1, u * 0.18, '#ffd8a0', 0.18)
}

// ---- 33  Clock Workshop --------------------------------------------------------------------------
function gear(b, x, y, r, teeth, col) {
  const { c } = b
  c.beginPath()
  for (let i = 0; i < teeth * 4; i++) {
    const a = (i / (teeth * 4)) * TAU,
      k = i % 4 < 2 ? 1 : 0.85
    c.lineTo(x + Math.cos(a) * r * k, y + Math.sin(a) * r * k)
  }
  c.closePath()
  c.arc(x, y, r * 0.55, 0, TAU, true)
  c.fillStyle = b.linear(x - r, y - r, x + r, y + r, '#d0b070', col, '#3a2a14')
  c.fill()
  for (let i = 0; i < 4; i++) line(c, x, y, x + Math.cos((i * Math.PI) / 2 + 0.4) * r * 0.6, y + Math.sin((i * Math.PI) / 2 + 0.4) * r * 0.6, col, r * 0.12)
  b.oval(x, y, r * 0.16, r * 0.16, '#6a4c24')
}
function workshopWall(b, w, S, u, rnd) {
  const { c } = b
  masonry(b, rnd, 0, 0, w, S, u * 0.14, u * 0.055, ['#74503e', '#7c5a46', '#664434', '#866450'], { grout: '#3c2e26', gap: 2 })
  mottle(b, rnd, 0, 0, w, S, Math.round(w / 12), 12, u * 0.22, ['#000000', '#d4b494'], 0.18)
  grain(c, 0, 0, w, S, 0.16)
  wash(b, 0, 0, w, S, 0, 0, 0, S, '#0e0806b0', '#0e080628', '#0e080658')
  const hh = (i) => [[-0.6 - i, 0.5, 0.09], [1.1 + i * 2, 0.76, 0.055]]
  // Pendulum regulator in the middle, round clocks around it.
  const cx = w * 0.5,
    cw = u * 0.24,
    top = S * 0.2
  shade(b, cx + 10, S * 0.6, cw * 0.9, S * 0.45, 0.4)
  block(b, cx - cw / 2, top, cw, S * 0.62, '#4a2a18', { r: 6, shadow: 0 })
  grain(c, cx - cw / 2, top, cw, S * 0.62, 0.22, 1, 10)
  wash(b, cx - cw * 0.32, top + cw * 1.05, cw * 0.64, S * 0.62 - cw * 1.25, cx - cw * 0.32, 0, cx + cw * 0.32, 0, '#140c08', '#2c1c12', '#100a06')
  line(c, cx, top + cw * 1.05, cx + cw * 0.08, top + S * 0.62 - cw * 0.42, '#b89450', 2.5)
  b.oval(cx + cw * 0.08, top + S * 0.62 - cw * 0.42, cw * 0.16, cw * 0.16, b.radial(cx, top + S * 0.62 - cw * 0.5, 0, cx + cw * 0.08, top + S * 0.62 - cw * 0.42, cw * 0.2, '#fce8ac', '#b08838', '#5c4014'))
  gloss(b, cx - cw * 0.32, top + cw * 1.05, cw * 0.64, S * 0.62 - cw * 1.25, 0.16)
  dial(b, cx, top + cw * 0.56, cw * 0.36, '#e4dcc4', hh(0.3))
  for (const [k, y, r, i] of [[-0.62, 0.3, 0.1, 1], [-0.36, 0.45, 0.065, 2], [0.38, 0.28, 0.075, 3], [0.66, 0.42, 0.11, 4], [-0.95, 0.46, 0.075, 5], [1.0, 0.27, 0.07, 6]]) {
    dial(b, cx + k * u, S * y, u * r, i % 2 ? '#ddd4bc' : '#e8e2d0', hh(i))
  }
  // Gears and hand tools on the wall.
  for (const [x, y, r, t] of [[w * 0.08, S * 0.28, 0.11, 16], [w * 0.08 + u * 0.14, S * 0.28 + u * 0.08, 0.06, 10], [w * 0.93, S * 0.55, 0.09, 14]]) {
    shade(b, x + 5, y + 7, u * r * 1.2, u * r * 1.2, 0.4)
    gear(b, x, y, u * r, t, '#8a6830')
  }
  const ty = S - u * 0.45
  cylinder(b, w * 0.08, ty, w * 0.84, 4, '#4c3420', 'h', 0.3)
  for (let x = w * 0.1; x < w * 0.9; x += u * 0.085) {
    if (Math.abs(x - cx) < cw) continue
    const len = u * rr(rnd, 0.07, 0.15)
    line(c, x, ty + 2, x, ty + len * 0.55, '#8c9094', 2.5)
    cylinder(b, x - 4, ty + len * 0.55, 8, len * 0.45, pick(rnd, ['#7a4a24', '#5c3418', '#3c3c40']))
  }
  // Workbench with drawers, parts trays and lamps.
  const by = S - u * 0.24
  wash(b, 0, by, w, S - by, 0, by, 0, S, '#1a0e08f0', '#22120a')
  block(b, -4, by, w + 8, u * 0.05, '#8a603c', { shadow: 0 })
  grain(c, 0, by, w, u * 0.05, 0.26, 14, 1)
  for (const x of across(w, u * 0.36)) {
    for (const k of [0.07, 0.155]) {
      block(b, x + 3, by + u * k, u * 0.34, u * 0.075, '#5c3c24', { shadow: 0 })
      cylinder(b, x + u * 0.13, by + u * (k + 0.025), u * 0.09, 4, '#b09050', 'h', 0.6)
    }
  }
  for (let i = 0; i < 16; i++) gear(b, rnd() * w, by - u * 0.012, u * rr(rnd, 0.014, 0.028), 8, '#8a6830')
  for (const x of [w * 0.24, w * 0.76]) {
    line(c, x, by, x - u * 0.05, by - u * 0.12, '#2c2c2e', 3)
    line(c, x - u * 0.05, by - u * 0.12, x + u * 0.03, by - u * 0.18, '#2c2c2e', 3)
    path(c, [[x + u * 0.01, by - u * 0.2], [x + u * 0.11, by - u * 0.14], [x + u * 0.02, by - u * 0.12]], '#3c5044')
    glow(b, x + u * 0.06, by - u * 0.11, u * 0.34, '#ffca80', 0.42)
    pool(b, x + u * 0.06, by, u * 0.22, u * 0.04, '#ffdca0', 0.55)
  }
}

// ---- 34  Orbital Station -------------------------------------------------------------------------
function moduleWall(b, rnd, w, S, u, tones, seam) {
  const { c } = b
  wash(b, 0, 0, w, S, 0, 0, 0, S, ...tones)
  const pw = Math.max(u * 0.42, 100)
  for (const x of across(w, pw)) {
    for (const [y, ph] of [[0, 0.17], [0.17, 0.5], [0.67, 0.33]]) {
      block(b, x + 2, S * y + 2, pw - 4, S * ph - 4, al('#ffffff', 0.035 + rnd() * 0.05), { r: 8, shadow: 0, side: 0.16 })
      c.strokeStyle = seam
      c.lineWidth = 1.4
      c.beginPath()
      c.roundRect(x + 2, S * y + 2, pw - 4, S * ph - 4, 8)
      c.stroke()
      for (const [dx, dy] of [[10, 10], [pw - 10, 10], [10, S * ph - 10], [pw - 10, S * ph - 10]]) rivets(c, x + dx, x + dx, S * y + dy, 9, 1.5)
    }
  }
  grain(c, 0, 0, w, S, 0.08, 1, 5)
}
function handrail(b, x, y, len) {
  for (const k of [0.04, 0.9]) cylinder(b, x + len * k, y - 2, 6, 12, '#8c9298')
  cylinder(b, x, y - 5, len, 7, '#a89050', 'h', 0.6)
}
function rack(b, rnd, x, y, rw, rh) {
  const { c } = b
  block(b, x - 3, y - 3, rw + 6, rh + 6, '#5c646c', { shadow: 0.4 })
  for (let yy = y; yy < y + rh - 8; yy += rh / 5) {
    block(b, x, yy + 1, rw, rh / 5 - 3, pick(rnd, ['#2c333c', '#353c46', '#454c54']), { shadow: 0 })
    for (let k = 0; k < 5; k++) {
      c.fillStyle = rnd() > 0.55 ? pick(rnd, ['#8ce0a0', '#e8c870', '#8cc0e8']) : '#101418'
      c.fillRect(x + 6 + k * 8, yy + rh / 10 - 2, 3.5, 3)
    }
    c.fillStyle = '#ffffff20'
    c.fillRect(x + rw * 0.62, yy + rh / 10 - 1, rw * 0.3, 2)
  }
}
function orbitalWall(b, w, S, u, rnd) {
  const { c } = b
  moduleWall(b, rnd, w, S, u, ['#565e68', '#6c747e', '#454c56'], '#1c222a90')
  // Cupola window with Earth's limb.
  const cx = w * 0.5,
    cy = S * 0.46,
    r = Math.min(S * 0.32, w * 0.36)
  shade(b, cx + 8, cy + 12, r * 1.6, r * 1.5, 0.45)
  b.oval(cx, cy, r * 1.24, r * 1.24, b.linear(cx - r, cy - r, cx + r, cy + r, '#b8c0c8', '#6c747c', '#343a42'))
  c.save()
  c.beginPath()
  c.arc(cx, cy, r, 0, TAU)
  c.clip()
  wash(b, cx - r, cy - r, r * 2, r * 2, 0, cy - r, 0, cy + r, '#02030a', '#060a16')
  for (let i = 0; i < r * 0.8; i++) {
    c.fillStyle = al('#e4ecff', rr(rnd, 0.2, 0.8))
    c.fillRect(cx - r + rnd() * r * 2, cy - r + rnd() * r, 1.1, 1.1)
  }
  const er = r * 2.6,
    ey = cy + er * 0.92
  const ex = cx - r * 0.3
  glow(b, ex, ey, er * 1.1, '#3c6ca8', 0.35)
  c.beginPath()
  c.arc(ex, ey, er, 0, TAU)
  c.fillStyle = b.radial(ex, ey - er * 0.6, er * 0.1, ex, ey, er, '#27496e', '#2c5a84', '#7aa6c4')
  c.fill()
  c.save()
  c.clip()
  mottle(b, rnd, cx - r, cy, r * 2, r, 26, r * 0.08, r * 0.35, ['#586a48', '#6c6450', '#44583c'], 0.6)
  for (let i = 0; i < 70; i++) pool(b, cx - r + rnd() * r * 2, cy + rnd() * r * 1.1, r * rr(rnd, 0.06, 0.3), r * rr(rnd, 0.012, 0.05), '#e8eef4', rr(rnd, 0.2, 0.7), false)
  wash(b, cx - r, cy - r, r * 2, r * 2, cx - r, 0, cx + r, 0, '#00000000', '#00000010', '#000008c0')
  c.restore()
  c.strokeStyle = '#a8d4f4a0'
  c.lineWidth = 2
  c.beginPath()
  c.arc(ex, ey, er + 1, 0, TAU)
  c.stroke()
  c.restore()
  // Window struts and bolts.
  c.strokeStyle = '#4a525a'
  c.lineWidth = r * 0.07
  c.beginPath()
  c.arc(cx, cy, r * 0.46, 0, TAU)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU
    c.moveTo(cx + Math.cos(a) * r * 0.46, cy + Math.sin(a) * r * 0.46)
    c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r)
  }
  c.stroke()
  gloss(b, cx - r * 0.72, cy - r * 0.72, r * 1.44, r * 1.44, 0.09)
  c.strokeStyle = '#20262e'
  c.lineWidth = r * 0.05
  c.beginPath()
  c.arc(cx, cy, r * 1.02, 0, TAU)
  c.stroke()
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU
    rivets(c, cx + Math.cos(a) * r * 1.13, cx + Math.cos(a) * r * 1.13, cy + Math.sin(a) * r * 1.13, 9, Math.max(1.5, r * 0.022))
  }
  for (const x of [cx - r * 1.3 - u * 0.36, cx + r * 1.3 + u * 0.06]) rack(b, rnd, x, S * 0.4, u * 0.3, S * 0.45)
  // Cable bundles, handrails and overhead light strip.
  for (const [y, col] of [[0.12, '#2a3038'], [0.135, '#7a6c4c'], [0.15, '#3c4450']]) {
    c.strokeStyle = col
    c.lineWidth = 3
    c.beginPath()
    c.moveTo(0, S * y)
    for (let x = 0; x < w; x += u * 0.4) c.quadraticCurveTo(x + u * 0.2, S * (y + 0.05), x + u * 0.4, S * y)
    c.stroke()
  }
  for (const x of across(w, u * 0.8, 0.5)) handrail(b, x + u * 0.15, S * 0.9, u * 0.5)
  for (const x of across(w, Math.max(u * 1.1, 230), 0.5)) panelLight(b, x, S * 0.05, u * 0.34, '#eef4f8', 0.2)
}
function deckFloor(cols, light) {
  return (b, w, h, S, F, u, rnd, mid) => {
    floor(b, w, h, S, rnd, mid, { cols, tint: 0.09, joint: '#10141aa0', pitch: 0.16, rows: 6, gloss: 0.18, rough: 0.08 })
    pool(b, w * 0.5, S + (F - S) * 0.45, u * 1.2, u * 0.18, light, 0.14)
  }
}

// ---- 35  Cold Storage ----------------------------------------------------------------------------
function coldWall(b, w, S, u, rnd) {
  const { c } = b
  const pw = Math.max(u * 0.22, 50)
  for (const x of across(w, pw)) {
    wash(b, x, 0, pw, S, x, 0, x + pw, 0, '#c8d2d6', '#b4c0c6', '#a4b0b8')
    line(c, x, 0, x, S, '#5c6a72', 1.6)
    line(c, x + 2, 0, x + 2, S, '#ffffff80', 1)
    for (const k of [0.33, 0.66]) line(c, x + pw * k, 0, x + pw * k, S, '#7c8a9240', 1)
  }
  grain(c, 0, 0, w, S, 0.07, 1, 8)
  wash(b, 0, 0, w, S, 0, 0, 0, S, '#122230b0', '#12223018', '#12223050')
  // Evaporator unit with its fans.
  const ex = w * 0.5,
    ew = u * 0.7
  block(b, ex - ew / 2, S * 0.17, ew, u * 0.17, '#8c989e', { r: 4, shadow: 0 })
  for (const k of [-0.25, 0.25]) {
    const fx = ex + ew * k,
      fy = S * 0.17 + u * 0.085
    b.oval(fx, fy, u * 0.07, u * 0.07, '#20282e', 0, '#c4ccd0', 2)
    for (let i = 0; i < 8; i++) line(c, fx, fy, fx + Math.cos((i * TAU) / 8) * u * 0.066, fy + Math.sin((i * TAU) / 8) * u * 0.066, '#7c888e', 1.2)
    b.oval(fx, fy, u * 0.018, u * 0.018, '#8c989e')
  }
  cylinder(b, ex + ew / 2, S * 0.19, w, 6, '#9aa4a8', 'h', 0.6)
  // Pallet racking full of boxes on both sides, strip curtain in the doorway.
  const reach = w * 0.34
  for (const side of [0, 1]) {
    const x0 = side ? w - reach : 0
    for (const y of [0.46, 0.72, 1]) {
      for (let x = x0 + 4; x < x0 + reach - u * 0.12; ) {
        const s = u * rr(rnd, 0.1, 0.18)
        crate(b, x, S * y - (y < 1 ? 7 : 0), Math.min(s, x0 + reach - x), pick(rnd, ['#8e7658', '#9a8466', '#6c7c84', '#7c6a50']))
        x += s + rr(rnd, 2, u * 0.04)
      }
      if (y < 1) {
        block(b, x0, S * y - 7, reach, 7, '#a0602c', { shadow: 0 })
        wash(b, x0, S * y, reach, 12, 0, S * y, 0, S * y + 12, '#00000070', '#00000000')
      }
    }
    for (let k = 0; k <= 2; k++) cylinder(b, x0 + (reach - 7) * (k / 2), S * 0.26, 7, S * 0.74, '#3c5874', 'v', 0.4)
  }
  const dw = Math.min(w * 0.24, u * 0.62),
    dx = ex - dw / 2,
    dy = S * 0.46
  block(b, dx - 6, dy - 8, dw + 12, S - dy + 8, '#5c6a72', { shadow: 0 })
  wash(b, dx, dy, dw, S - dy, 0, dy, 0, S, '#182832', '#34505c')
  glow(b, ex, S * 0.75, dw * 0.7, '#a8d0e0', 0.25)
  for (let x = dx; x < dx + dw - 4; x += dw / 7) {
    wash(b, x, dy, dw / 6, S - dy, x, 0, x + dw / 6, 0, '#d8ecf40c', '#d8ecf43c', '#d8ecf410')
    line(c, x + dw / 6, dy, x + dw / 6 + rr(rnd, -3, 3), S, '#eef8fc40', 1)
  }
  cylinder(b, dx - 6, dy - 2, dw + 12, 8, '#a4aeb2', 'h', 0.6)
  // Frost creeping up from the floor and corners.
  for (let x = 0; x < w; x += u * 0.08) pool(b, x, S, u * rr(rnd, 0.08, 0.2), u * rr(rnd, 0.03, 0.08), '#eef6fa', 0.5, false)
  speckle(c, rnd, 0, S * 0.75, w, S * 0.25, Math.round(w * 0.5), ['#ffffff80'], 1.2)
  for (const x of across(w, Math.max(u * 1.1, 230), 0.5)) panelLight(b, x, S * 0.07, u * 0.34, '#e4f4ff', 0.24)
}
function coldFloor(b, w, h, S, F, u, rnd, mid) {
  floor(b, w, h, S, rnd, mid, { cols: ['#8c9aa2', '#66747e', '#303a42'], tint: 0.07, joint: '#28323a90', pitch: 0.22, rows: 4, gloss: 0.3 })
  mottle(b, rnd, 0, S, w, (h - S) * 0.6, 30, 12, u * 0.22, ['#eef6fa'], 0.24)
}

// ---- 36  Zero-G Laboratory -----------------------------------------------------------------------
function zeroWall(b, w, S, u, rnd) {
  const { c } = b
  moduleWall(b, rnd, w, S, u, ['#8c9096', '#b0b2b0', '#80848a'], '#3c424a80')
  // Glovebox in the middle.
  const cx = w * 0.5,
    gw = u * 0.66,
    gh = u * 0.32,
    gy = S * 0.45
  shade(b, cx + 8, gy + gh * 0.7, gw * 0.7, gh * 0.8, 0.35)
  block(b, cx - gw / 2, gy, gw, gh, '#c4c6c4', { r: 14, shadow: 0 })
  wash(b, cx - gw * 0.43, gy + gh * 0.1, gw * 0.86, gh * 0.55, 0, gy, 0, gy + gh * 0.65, '#c4d8dc', '#5c747c', '#384c54')
  for (let i = 0; i < 6; i++) {
    const x = cx - gw * 0.34 + i * gw * 0.13,
      hh = gh * rr(rnd, 0.12, 0.3)
    block(b, x, gy + gh * 0.65 - hh, gw * 0.05, hh, pick(rnd, ['#a8c0b0', '#c0b490', '#a0b0c8']), { r: 3, shadow: 0 })
  }
  gloss(b, cx - gw * 0.43, gy + gh * 0.1, gw * 0.86, gh * 0.55, 0.3)
  for (const k of [-0.2, 0.2]) {
    b.oval(cx + gw * k, gy + gh * 0.82, gh * 0.14, gh * 0.12, '#1c2024', 0, '#70767c', 3)
  }
  // Equipment racks with blue-handled drawers.
  const rw = Math.max(u * 0.3, 66)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = side < 0 ? cx - gw / 2 - u * 0.12 - (i + 1) * rw : cx + gw / 2 + u * 0.12 + i * rw
      if (x + rw < 0 || x > w) continue
      block(b, x + 2, S * 0.2, rw - 4, S * 0.68, '#b4b6b4', { r: 5, shadow: 0 })
      for (let k = 0; k < 6; k++) {
        const y = S * 0.22 + k * S * 0.108
        block(b, x + 8, y, rw - 16, S * 0.095, i % 3 === 1 && k < 2 ? '#3c444c' : '#c8cac6', { r: 3, shadow: 0 })
        if (i % 3 === 1 && k < 2) {
          for (let j = 0; j < 4; j++) b.oval(x + 16 + j * 9, y + S * 0.047, 2, 2, pick(rnd, ['#8ce0a0', '#e8c870', '#8cc0e8']))
        } else {
          cylinder(b, x + rw * 0.32, y + S * 0.035, rw * 0.36, 5, '#3c6090', 'h', 0.5)
          c.fillStyle = '#e8e4d4'
          c.fillRect(x + 12, y + 4, rw * 0.22, 6)
        }
      }
    }
  }
  // Overhead ducts and a soft even light.
  cylinder(b, 0, S * 0.1, w, u * 0.045, '#a4a8ac', 'h', 0.5)
  for (let x = 0; x < w; x += u * 0.14) line(c, x, S * 0.1, x, S * 0.1 + u * 0.045, '#00000050', 2)
  for (const x of across(w, u * 0.75)) handrail(b, x + u * 0.1, S * 0.92, u * 0.45)
  for (const x of across(w, Math.max(u, 210), 0.5)) panelLight(b, x, S * 0.04, u * 0.4, '#f8fbff', 0.22)
  // Things adrift: a tablet, a pouch, a pen, two droplets, each with a soft offset shadow.
  for (const [fx, fy, a, kind] of [[0.36, 0.3, -0.4, 0], [0.64, 0.24, 0.7, 1], [0.58, 0.34, 2.2, 2]]) {
    const x = w * fx,
      y = S * fy
    shade(b, x + u * 0.07, y + u * 0.08, u * 0.07, u * 0.035, 0.22)
    c.save()
    c.translate(x, y)
    c.rotate(a)
    if (kind === 0) {
      block(b, -u * 0.055, -u * 0.038, u * 0.11, u * 0.076, '#2c3238', { r: 4, shadow: 0 })
      wash(b, -u * 0.046, -u * 0.03, u * 0.092, u * 0.06, 0, -u * 0.03, 0, u * 0.03, '#7ca0b8', '#3c5c74')
    } else if (kind === 1) block(b, -u * 0.035, -u * 0.05, u * 0.07, u * 0.1, '#c0a868', { r: 8, shadow: 0 })
    else cylinder(b, -u * 0.05, -3, u * 0.1, 6, '#c4ccd4', 'h', 0.6)
    c.restore()
  }
  for (const [fx, fy, r] of [[0.43, 0.38, 0.014], [0.455, 0.355, 0.008]]) b.oval(w * fx, S * fy, u * r, u * r, b.radial(w * fx - u * r * 0.4, S * fy - u * r * 0.4, 0, w * fx, S * fy, u * r, '#ffffffd0', '#a8d0e060', '#406070a0'))
}

// ---- 37  Tropical Conservatory -------------------------------------------------------------------
function conservatoryWall(b, w, S, u, rnd) {
  const { c } = b
  wash(b, 0, 0, w, S, 0, 0, 0, S, '#a4c0cc', '#d8e0d0', '#b4c4a4')
  clouds(b, rnd, w, 0, S * 0.3, 10, u * 0.2, u * 0.6, '#f4f6f0', 0.55)
  glow(b, w * 0.7, S * 0.18, u * 0.9, '#fff0c4', 0.45)
  for (let x = 0; x < w; x += u * 0.13) foliage(b, rnd, x, S * rr(rnd, 0.52, 0.68), u * 0.16, S * 0.11, 70, ['#90a888', '#9cb492'], u * 0.03)
  glassFrame(b, rnd, w, S, u, '#788478', Math.max(u * 0.78, 165))
  wash(b, 0, S * 0.3, w, S * 0.7, 0, S * 0.3, 0, S, '#d4dcc400', '#d4dcc455')
  // Middle layer: palms.
  for (const x of across(w, u * 0.82, 0.3)) {
    const top = S * rr(rnd, 0.3, 0.46),
      lean = rr(rnd, -u * 0.05, u * 0.05)
    c.strokeStyle = '#6c6450'
    c.lineWidth = u * 0.03
    c.beginPath()
    c.moveTo(x, S)
    c.quadraticCurveTo(x - lean, (S + top) / 2, x + lean, top)
    c.stroke()
    for (let k = 0; k < 9; k++) frond(b, rnd, x + lean, top, -Math.PI / 2 + (k - 4) * 0.52, u * rr(rnd, 0.22, 0.34), pick(rnd, ['#4c6c48', '#5c7c4c', '#6c8a54']), 0.7)
  }
  for (let x = 0; x < w; x += u * 0.14) foliage(b, rnd, x, S * rr(rnd, 0.78, 0.9), u * 0.14, S * 0.1, 90, ['#304c30', '#426038', '#587844'], u * 0.026)
  // Near layer: broad leaves and ferns framing the sides, flowers as the one accent.
  for (const [fx, len] of [[0.03, 0.62], [0.14, 0.4], [0.86, 0.44], [0.97, 0.64]]) {
    for (let k = 0; k < 11; k++) frond(b, rnd, w * fx, S, -Math.PI / 2 + (k - 5) * 0.27, u * len * rr(rnd, 0.6, 1.05), pick(rnd, ['#1c3420', '#28482a', '#365a30']), 0.6)
  }
  for (let i = 0; i < 40; i++) {
    const x = rnd() * w,
      y = S * rr(rnd, 0.8, 0.94),
      r = u * rr(rnd, 0.006, 0.011)
    b.oval(x, y, r, r, pick(rnd, ['#c87868', '#d89a80', '#e4c4a8']))
  }
  // Stone planter wall.
  masonry(b, rnd, 0, S * 0.93, w, S * 0.07, u * 0.22, S * 0.07, ['#9c9484', '#a8a090', '#8c8476'], { grout: '#5c564c', r: 3 })
  shaft(b, w * 0.72, 0, w * 0.46, S, u * 0.08, u * 0.4, '#fff0c0', 0.3)
  shaft(b, w * 0.88, 0, w * 0.68, S, u * 0.04, u * 0.2, '#fff0c0', 0.22)
}

// ---- 38  Turbine Hall ----------------------------------------------------------------------------
function turbineWall(b, w, S, u, rnd) {
  const { c } = b
  wash(b, 0, 0, w, S, 0, 0, 0, S, '#86887e', '#9a9a8e', '#70726a')
  mottle(b, rnd, 0, 0, w, S, Math.round(w / 12), 14, u * 0.25, ['#3c3c34', '#c8c8b8'], 0.14)
  grain(c, 0, 0, w, S, 0.14)
  // Tall industrial windows.
  const pitch = Math.max(u * 0.62, 130)
  for (const x of across(w, pitch)) {
    const ww = pitch * 0.62,
      y = S * 0.12,
      wh = S * 0.4
    block(b, x - ww / 2 - 4, y - 4, ww + 8, wh + 8, '#4c5048', { shadow: 0 })
    wash(b, x - ww / 2, y, ww, wh, 0, y, 0, y + wh, '#e0e6e0', '#b4bebc', '#98a4a4')
    for (let k = 1; k < 3; k++) line(c, x - ww / 2 + (ww * k) / 3, y, x - ww / 2 + (ww * k) / 3, y + wh, '#4c5048', 2)
    for (let k = 1; k < 5; k++) line(c, x - ww / 2, y + (wh * k) / 5, x + ww / 2, y + (wh * k) / 5, '#4c5048', 2)
    shaft(b, x, y + wh * 0.4, x + pitch * 0.5, S, ww * 0.5, ww * 0.9, '#f0f0e0', 0.12)
  }
  // Catwalk.
  const cy = S * 0.58
  for (const x of across(w, u * 0.28)) cylinder(b, x, cy - u * 0.11, 3, u * 0.11, '#8c7c4c')
  cylinder(b, 0, cy - u * 0.115, w, 5, '#a8924c', 'h', 0.4)
  cylinder(b, 0, cy, w, u * 0.032, '#4c4e48', 'h', 0.25)
  wash(b, 0, cy + u * 0.032, w, 14, 0, cy + u * 0.032, 0, cy + u * 0.032 + 14, '#00000070', '#00000000')
  // Turbine-generator casings on concrete plinths.
  const span = Math.max(u * 1.25, 260)
  for (const x of across(w, span, 0.5)) {
    const len = span * 0.84,
      r = Math.min(u * 0.17, S * 0.17),
      y = S - r * 0.5 - r * 2
    shade(b, x + len * 0.55, S, len * 0.62, u * 0.05, 0.6)
    for (const k of [0.1, 0.72]) block(b, x + len * k, S - r * 0.7, len * 0.18, r * 0.7, '#6c6c64', { shadow: 0 })
    cylinder(b, x, y, len * 0.62, r * 2, '#56726a', 'h', 0.45)
    cylinder(b, x + len * 0.62, y + r * 0.4, len * 0.34, r * 1.2, '#8c908c', 'h', 0.55)
    cylinder(b, x + len * 0.96, y + r * 0.82, len * 0.2, r * 0.36, '#70747a', 'h', 0.6)
    for (const k of [0, 0.2, 0.42, 0.6]) {
      cylinder(b, x + len * k, y - r * 0.08, len * 0.028, r * 2.16, '#465e58', 'h', 0.5)
      for (let i = 0; i < 6; i++) b.oval(x + len * (k + 0.014), y + r * (0.2 + i * 0.33), 1.6, 1.6, '#c8d0c8')
    }
    block(b, x + len * 0.26, y + r * 0.8, len * 0.11, r * 0.4, '#d8d0b8', { shadow: 0 })
    cylinder(b, x + len * 0.3, S * 0.6, r * 0.5, y - S * 0.6, '#8c8e88', 'v', 0.4)
  }
  mottle(b, rnd, 0, S * 0.65, w, S * 0.35, Math.round(w / 20), 6, u * 0.08, ['#1c1c14'], 0.22)
  for (const x of across(w, Math.max(u, 210))) {
    cylinder(b, x - 1, 0, 2, S * 0.07, '#2c2c28')
    path(c, [[x - u * 0.06, S * 0.07 + u * 0.04], [x - u * 0.025, S * 0.07], [x + u * 0.025, S * 0.07], [x + u * 0.06, S * 0.07 + u * 0.04]], '#3c4038')
    glow(b, x, S * 0.07 + u * 0.05, u * 0.2, '#ffe8bc', 0.5)
  }
}
function turbineFloor(b, w, h, S, F, u, rnd, mid) {
  const { c } = b
  floor(b, w, h, S, rnd, mid, { cols: ['#7c7e76', '#5c5e58', '#2c2e2a'], tint: 0.07, joint: '#22241f90', pitch: 0.25, rows: 4, gloss: 0.3, rough: 0.2 })
  const y = S + (F - S) * 0.55
  c.fillStyle = '#b89c3c80'
  c.fillRect(0, y, w, 4)
  pool(b, w * 0.5, S + (F - S) * 0.4, u * 1.2, u * 0.18, '#f0f0dc', 0.14)
}

// ---- 39  Polar Research Station ------------------------------------------------------------------
function polarWall(b, w, S, u, rnd) {
  const { c } = b
  wash(b, 0, 0, w, S, 0, 0, 0, S, '#1c2c4c', '#46608a', '#98a8c0', '#dcc4bc')
  for (let i = 0; i < w * 0.2; i++) {
    c.fillStyle = al('#f0f4ff', rr(rnd, 0.2, 0.7))
    c.fillRect(rnd() * w, rnd() * S * 0.35, 1.2, 1.2)
  }
  c.save()
  c.globalCompositeOperation = 'lighter'
  for (let x = 0; x < w; x += 3) {
    const foot = S * 0.34 + Math.sin(x * 0.008) * S * 0.07 + Math.sin(x * 0.027) * S * 0.02,
      tall = S * (0.16 + 0.07 * Math.sin(x * 0.045) + 0.03 * rnd())
    wash(b, x, foot - tall, 3.2, tall + 6, 0, foot - tall, 0, foot + 6, '#4c9c8400', '#4c9c8412', '#7cccae28', '#7cccae00')
  }
  c.restore()
  ridge(b, rnd, 0, w, S * 0.68, S * 0.14, S, '#7c8cac', { step: 0.12 })
  wash(b, 0, S * 0.55, w, S * 0.2, 0, S * 0.55, 0, S * 0.72, '#c8bcc400', '#c8bcc4a0')
  ridge(b, rnd, 0, w, S * 0.78, S * 0.09, S, b.linear(0, S * 0.68, 0, S, '#c0ccdc', '#8c9cb8'), { step: 0.2, smooth: true })
  // Station modules on stilts with warm windows: the accent against the cold.
  const station = (x, y, mw, mh) => {
    shade(b, x + mw * 0.6, S * 0.93, mw * 0.65, u * 0.04, 0.3)
    for (const k of [0.08, 0.38, 0.62, 0.9]) {
      cylinder(b, x + mw * k, y + mh, u * 0.022, S * 0.93 - y - mh, '#4c545c')
      line(c, x + mw * k, y + mh, x + mw * k + u * 0.08, S * 0.93, '#4c545c', 1.4)
    }
    block(b, x, y, mw, mh, '#9c5844', { r: mh * 0.28, shadow: 0 })
    cylinder(b, x, y, mw, mh, '#9c584400', 'h', 0.22)
    for (let k = 0.1; k < 0.86; k += 0.17) {
      block(b, x + mw * k, y + mh * 0.3, mw * 0.085, mh * 0.3, '#2c3440', { r: 4, shadow: 0 })
      wash(b, x + mw * k + 2, y + mh * 0.3 + 2, mw * 0.085 - 4, mh * 0.3 - 4, 0, y + mh * 0.3, 0, y + mh * 0.6, '#ffe4ac', '#e8a860')
      glow(b, x + mw * (k + 0.042), y + mh * 0.45, mh * 0.4, '#ffc474', 0.3)
    }
    pool(b, x + mw * 0.5, y, mw * 0.56, mh * 0.16, '#eef2fa', 0.95, false)
  }
  station(w * 0.5 - u * 0.56, S * 0.58, u * 0.92, u * 0.24)
  station(w * 0.5 + u * 0.5, S * 0.68, u * 0.42, u * 0.15)
  // Mast, radome and flag.
  const rx = w * 0.14
  cylinder(b, rx - u * 0.05, S * 0.74, u * 0.1, S * 0.18, '#8c949c')
  b.oval(rx, S * 0.72, u * 0.12, u * 0.12, b.radial(rx - u * 0.05, S * 0.72 - u * 0.05, 0, rx, S * 0.72, u * 0.14, '#f4f4f0', '#b4bcc8', '#5c687c'))
  const mx = w * 0.88
  line(c, mx, S * 0.92, mx, S * 0.3, '#3c444c', 2.4)
  line(c, mx, S * 0.32, mx - u * 0.14, S * 0.92, '#3c444c80', 1)
  line(c, mx, S * 0.32, mx + u * 0.14, S * 0.92, '#3c444c80', 1)
  path(c, [[mx, S * 0.3], [mx + u * 0.11, S * 0.32], [mx + u * 0.09, S * 0.34], [mx + u * 0.1, S * 0.37], [mx, S * 0.36]], '#a8483c')
  glow(b, mx, S * 0.3, u * 0.05, '#ff6a50', 0.6)
  // Snow drifts in front.
  ridge(b, rnd, 0, w, S * 0.94, S * 0.04, S, b.linear(0, S * 0.88, 0, S, '#e4eaf4', '#b4c2d8'), { step: 0.25, smooth: true, rough: 0.04 })
  speckle(c, rnd, 0, S * 0.88, w, S * 0.12, Math.round(w * 0.5), ['#ffffffa0', '#6c80a060'], 1.2)
}
function snowFloor(b, w, h, S, F, u, rnd, mid) {
  const { c } = b
  wash(b, 0, S, w, h - S, 0, S, 0, h, '#b8c6da', '#8c9cb8', '#48566e')
  mid()
  mottle(b, rnd, 0, S, w, h - S, 60, 12, u * 0.35, ['#f4f6fc', '#4c5c80'], 0.28)
  for (let i = 0; i < 26; i++) {
    const t = rnd(),
      y = S + (h - S) * t,
      x = rnd() * w,
      rx = 12 + 50 * t
    pool(b, x, y, rx, rx * 0.12, '#38486c', 0.35, false)
    pool(b, x, y - rx * 0.1, rx * 0.8, rx * 0.08, '#ffffff', 0.4, false)
  }
  speckle(c, rnd, 0, S, w, h - S, Math.min(1800, w * 1.4), ['#ffffffb0', '#5c6c8c50'], 1.2)
  pool(b, w * 0.5, S + (F - S) * 0.3, u * 0.9, u * 0.12, '#ffc884', 0.14)
}

const room = (wall, floorFn, refl = 0.2, rd = 0.5) => ({ wall, floor: floorFn, refl, rd })

export const additionalRooms = [
  room(washroom(noon), washFloor(noon), 0.3, 0.6), // 20
  room(skybridgeWall, skybridgeFloor, 0.3, 0.55),
  room(ruinsWall, ruinsFloor, 0.08),
  room(steamWall, steamFloor, 0.28, 0.55),
  room(cableWall, cableFloor, 0.16),
  room(washroom(blue), washFloor(blue), 0.3, 0.6), // 25
  room(washroom(night), washFloor(night), 0.32, 0.6),
  room(backstageWall, backstageFloor, 0.14),
  room(towerWall, gratingFloor, 0.1),
  room(rainhouseWall, brickFloor(['#6c5448', '#503c34', '#261c18'], '#1c1410cc', '#c4d0cc'), 0.28),
  room(observatoryWall, parquet, 0.22), // 30
  room(portWall, wetConcrete, 0.34, 0.55),
  room(canyonWall, rockFloor, 0.06),
  room(workshopWall, parquet, 0.2),
  room(orbitalWall, deckFloor(['#555d66', '#3e454e', '#1c2128'], '#e8f0f6'), 0.26, 0.55),
  room(coldWall, coldFloor, 0.32, 0.55), // 35
  room(zeroWall, deckFloor(['#8c9094', '#666a70', '#303438'], '#f8fbff'), 0.26, 0.55),
  room(conservatoryWall, brickFloor(['#8a7a68', '#685a4c', '#342c24'], '#2a241ccc', '#e8ecd0'), 0.2),
  room(turbineWall, turbineFloor, 0.3, 0.55),
  room(polarWall, snowFloor, 0.14),
]
