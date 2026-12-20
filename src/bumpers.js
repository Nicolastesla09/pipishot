// Collision obstacles drawn as believable bathroom architecture: a timber soffit beam, a tiled
// partition, a glass splash deflector, a tiled pillar and a tiled step. The artwork is static, so
// it is painted once into an offscreen canvas (see stamp) and only the wet hit flash is per frame.
import { contact, prng, stamp } from './paint.js'
import { OBSTACLE_KINDS, drawObstacle } from './obstacles.js'

const TILE = {
  wall: { hi: '#d3f0ec', mid: '#97d2cb', lo: '#62aaa6', grout: '#3e6e70' },
  side: { hi: '#6fa7a3', mid: '#548f8d', lo: '#3f7476', grout: '#2c5557' },
  edge: { hi: '#f1fbf8', mid: '#c7e7e2', lo: '#a0cec8', grout: '#5d8a8b' },
  band: { hi: '#3f949c', mid: '#2b7880', lo: '#1c5a62', grout: '#1c3f45' },
  bandSide: { hi: '#2c6e76', mid: '#205a62', lo: '#16444b', grout: '#123238' },
  cream: { hi: '#faf3e2', mid: '#e7dbc2', lo: '#cdbc98', grout: '#a29478' },
  creamSide: { hi: '#cdbf9f', mid: '#b8a883', lo: '#9d8c68', grout: '#7d7058' },
}

// Grid of glazed ceramic tiles with grout, a bevelled edge and a faint per-tile tint.
function tiles(b, x, y, w, h, cols, rows, pal, rnd, band, bandPal) {
  const { c, linear, box } = b
  const cw = w / cols,
    ch = h / rows
  const g = Math.max(0.8, Math.min(cw, ch) * 0.075)
  c.fillStyle = pal.grout
  c.fillRect(x, y, w, h)
  for (let j = 0; j < rows; j++) {
    const pl = band && j % band === band - 1 ? bandPal : pal
    for (let i = 0; i < cols; i++) {
      const tx = x + i * cw + g * 0.5,
        ty = y + j * ch + g * 0.5,
        tw = cw - g,
        th = ch - g
      const r = Math.min(tw, th) * 0.1
      box(tx, ty, tw, th, r, linear(tx, ty, tx + tw, ty + th, pl.hi, pl.mid, pl.lo))
      const v = rnd()
      box(
        tx,
        ty,
        tw,
        th,
        r,
        v < 0.5 ? `rgba(255,255,255,${(0.5 - v) * 0.2})` : `rgba(20,55,55,${(v - 0.5) * 0.12})`,
      )
      c.lineWidth = 1
      c.strokeStyle = 'rgba(255,255,255,0.55)'
      c.beginPath()
      c.moveTo(tx + tw - r, ty + 0.5)
      c.lineTo(tx + r, ty + 0.5)
      c.lineTo(tx + 0.5, ty + r + 1)
      c.lineTo(tx + 0.5, ty + th - r)
      c.stroke()
      c.strokeStyle = 'rgba(18,48,50,0.24)'
      c.beginPath()
      c.moveTo(tx + r, ty + th - 0.5)
      c.lineTo(tx + tw - r, ty + th - 0.5)
      c.lineTo(tx + tw - 0.5, ty + th - r)
      c.stroke()
    }
  }
}

// Brushed steel / stone coping used for caps and treads.
function cap(b, x, y, w, h, light = false) {
  const { c, linear, box } = b
  box(
    x,
    y,
    w,
    h,
    Math.min(h * 0.35, 3),
    linear(x, y, x + w, y, '#8a9697', '#e6ecec', '#b9c3c3', '#f4f7f6', '#8d9a9b'),
    '#3d4a4c',
    1,
  )
  box(x + 1, y + 0.5, w - 2, Math.max(1, h * 0.28), 1, light ? '#ffffffcc' : '#ffffff88')
}

// Soffit / bulkhead slab above the segment: plaster body, wood-panelled lower face whose bottom
// edge sits exactly on the collider, a recessed LED strip and a soft AO + light spill below.
// Joined to a back wall it runs on to the canvas edge; otherwise it ends in clean slab edges.
function ceilingArt(bm, sx, sy, reach, seed, ctx) {
  const u = sy
  const len = Math.abs(bm.x2 - bm.x1) * sx
  const L = ctx.join ? Math.max(len, ctx.right) : len
  const lower = u * 0.18
  const pad = u * 0.3
  return {
    x: -pad,
    y: -reach,
    w: L + pad * 2,
    h: reach + u * 0.65,
    draw(b) {
      const { c, linear, box, oval, radial } = b
      const rnd = prng(seed)
      contact(b, len * 0.5, u * 0.1, len * 0.5 + u * 0.16, u * 0.34, 0.38)
      // Warm light spilling from the LED strip onto the wall below.
      c.save()
      c.translate(len * 0.5, 0)
      c.scale(len * 0.44, u * 0.55)
      oval(0, 0, 1, 1, radial(0, 0, 0, 0, 0, 1, 'rgba(255,233,178,0.34)', 'rgba(255,233,178,0.12)', 'rgba(255,233,178,0)'))
      c.restore()
      // Painted plaster above.
      c.fillStyle = linear(0, -reach, 0, -lower, '#b3a894', '#d3c8b3', '#e8decc')
      c.fillRect(0, -reach, L, reach - lower)
      const n = Math.min(520, Math.round((L * reach) / 320))
      for (let i = 0; i < n; i++) {
        c.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.38)' : 'rgba(86,70,50,0.2)'
        c.fillRect(rnd() * L, -reach + rnd() * (reach - lower), 1, 1)
      }
      c.fillStyle = 'rgba(40,28,14,0.55)'
      c.fillRect(0, -lower - 1.6, L, 1.6)
      c.fillStyle = 'rgba(255,255,255,0.45)'
      c.fillRect(0, -lower - 2.6, L, 1)
      // Wood-panelled lower face.
      c.fillStyle = linear(0, -lower, 0, 0, '#c9a06d', '#ab7c4c', '#835a33', '#5e3d20')
      c.fillRect(0, -lower, L, lower)
      c.save()
      c.beginPath()
      c.rect(0, -lower, L, lower)
      c.clip()
      for (let k = 0; k < 7; k++) {
        const y = -lower + lower * (0.1 + 0.8 * (k / 6)) + (rnd() - 0.5) * lower * 0.05
        const seg = Math.max(2, Math.round(L / 80))
        c.beginPath()
        c.moveTo(0, y)
        for (let i = 1; i <= seg; i++) c.quadraticCurveTo((L * (i - 0.5)) / seg, y + (rnd() - 0.5) * lower * 0.14, (L * i) / seg, y + (rnd() - 0.5) * lower * 0.06)
        c.strokeStyle = k % 2 ? 'rgba(50,26,8,0.26)' : 'rgba(255,226,180,0.14)'
        c.lineWidth = 0.8
        c.stroke()
      }
      const panel = u * 1.15
      for (let x = panel; x < L; x += panel) {
        c.fillStyle = 'rgba(28,14,5,0.5)'
        c.fillRect(x, -lower, 1.2, lower)
        c.fillStyle = 'rgba(255,230,190,0.2)'
        c.fillRect(x + 1.2, -lower, 1, lower)
      }
      c.restore()
      // Recessed LED strip.
      const sy0 = -lower * 0.5 - u * 0.018
      const x0 = len * 0.05,
        sw = len * 0.9
      box(x0, sy0, sw, u * 0.042, u * 0.02, '#241509', '#120a04', 0.8)
      box(x0 + 2, sy0 + u * 0.013, sw - 4, u * 0.016, u * 0.008, linear(x0, 0, x0 + sw, 0, '#ffe9b0', '#fffbe8', '#ffe9b0'))
      // Lit lower edge exactly on the collider.
      c.fillStyle = 'rgba(25,14,6,0.65)'
      c.fillRect(0, -1.6, L, 1.6)
      c.fillStyle = 'rgba(255,240,205,0.35)'
      c.fillRect(0, -3.2, L, 1.2)
      c.strokeStyle = 'rgba(34,22,10,0.7)'
      c.lineWidth = 1
      c.beginPath()
      c.moveTo(0.5, 0)
      c.lineTo(0.5, -reach)
      if (!ctx.join) {
        c.moveTo(L - 0.5, 0)
        c.lineTo(L - 0.5, -reach)
      }
      c.stroke()
      if (!ctx.join) {
        c.fillStyle = linear(L - u * 0.08, 0, L, 0, 'rgba(0,0,0,0)', 'rgba(0,0,0,0.28)')
        c.fillRect(L - u * 0.08, -reach, u * 0.08, reach)
      }
    },
  }
}

// Tempered-glass splash deflector hung from two rods.
function cushionArt(bm, sx, sy, reach, _seed, ctx) {
  const u = sy
  const dx = (bm.x2 - bm.x1) * sx,
    dy = -(bm.y2 - bm.y1) * sy
  const len = Math.hypot(dx, dy) || 1
  const a = Math.atan2(dy, dx)
  const T = u * 0.14
  const pad = u * 0.4
  const top = Math.min(0, dy) - reach
  // Rods stop at a ceiling slab overhead; otherwise they run to the top of the canvas.
  const rodTop = ctx?.hangTo ?? top
  return {
    x: Math.min(0, dx) - pad,
    y: top,
    w: Math.abs(dx) + pad * 2,
    h: Math.max(0, dy) + pad + T * 0.5 - top,
    draw(b) {
      const { c, linear, box, oval } = b
      const rw = Math.max(2.8, u * 0.042)
      const holds = [0.16, 0.84]
      const px = (f) => dx * f,
        py = (f) => dy * f
      // Rods run straight up to the ceiling.
      for (const f of holds) {
        c.fillStyle = linear(px(f) - rw, 0, px(f) + rw, 0, '#4b5758', '#e1e8e7', '#8f9b9b', '#424d4f')
        c.fillRect(px(f) - rw * 0.5, rodTop - 2, rw, py(f) - rodTop + 2)
      }
      c.save()
      c.rotate(a)
      contact(b, len * 0.5, T * 0.5 + u * 0.07, len * 0.5 + u * 0.06, u * 0.14, 0.2)
      // Glass slab: teal tint, brighter toward the top.
      box(0, -T * 0.5, len, T, T * 0.14, linear(0, -T * 0.5, 0, T * 0.5, 'rgba(226,253,249,0.72)', 'rgba(128,210,210,0.5)', 'rgba(70,160,170,0.62)'))
      // Edge-on glass reads green-blue at the cut edges.
      c.fillStyle = 'rgba(18,96,108,0.8)'
      c.fillRect(0, T * 0.5 - 1.5, len, 1.5)
      c.fillRect(0, -T * 0.5, 1.2, T)
      c.fillRect(len - 1.2, -T * 0.5, 1.2, T)
      c.fillStyle = 'rgba(255,255,255,0.96)'
      c.fillRect(0, -T * 0.5, len, 1.4)
      // Specular streaks along the length.
      const streak = (f0, f1, k, alpha) => {
        const x0 = len * f0,
          x1 = len * f1,
          sk = T * 0.5
        c.beginPath()
        c.moveTo(x0 + sk, -T * 0.4)
        c.lineTo(x1 + sk, -T * 0.4)
        c.lineTo(x1 - sk * k, T * 0.28)
        c.lineTo(x0 - sk * k, T * 0.28)
        c.closePath()
        c.fillStyle = linear(x0, 0, x1, 0, 'rgba(255,255,255,0)', `rgba(255,255,255,${alpha})`, 'rgba(255,255,255,0)')
        c.fill()
      }
      streak(0.06, 0.5, 0.9, 0.7)
      streak(0.58, 0.72, 0.9, 0.5)
      streak(0.78, 0.84, 0.9, 0.35)
      c.restore()
      // Stand-off clamps (steel discs with a screw).
      for (const f of holds) {
        oval(px(f), py(f), u * 0.06, u * 0.06, linear(px(f) - u * 0.06, py(f) - u * 0.06, px(f) + u * 0.06, py(f) + u * 0.06, '#f1f5f4', '#8d9a9b', '#475355'), 0, '#2d3a3c', 0.9)
        oval(px(f), py(f), u * 0.022, u * 0.022, '#2d3a3c')
      }
    },
  }
}

// Stall partition: the collider is its left (water) face. The body runs from the segment to the
// canvas edge, floor to top, with a lighter front edge, a large tiled face, coping and skirting.
function backwallArt(bm, _sx, sy, _reach, seed, ctx) {
  const u = sy
  const topRel = -(Math.max(bm.y1, bm.y2) - bm.y1) * sy
  const floorRel = bm.y1 * sy
  const R = ctx.right
  const capH = ctx.capped ? u * 0.075 : 0
  const skirt = u * 0.15
  const edge = u * 0.12
  return {
    x: -u * 0.6,
    y: topRel - capH - 1,
    w: R + u * 0.6,
    h: floorRel - topRel + capH + u * 0.3,
    draw(b) {
      const { c, linear, box } = b
      const rnd = prng(seed)
      const tileTop = topRel + capH * 0.7
      const tileH = floorRel - skirt - tileTop
      const tileS = u * 0.36
      const rows = Math.max(3, Math.round(tileH / tileS))
      const cols = Math.max(1, Math.ceil((R - edge) / tileS))
      // Ambient occlusion on the room beside it and a cast shadow on the floor to its left.
      contact(b, -u * 0.04, (tileTop + floorRel) * 0.5, u * 0.26, (floorRel - tileTop) * 0.5, 0.26)
      contact(b, -u * 0.2, floorRel + u * 0.005, u * 0.55, u * 0.1, 0.58)
      tiles(b, edge, tileTop, cols * tileS, tileH, cols, rows, TILE.wall, rnd, 5, TILE.band)
      // Light falls off away from the edge; AO under the coping and above the skirting.
      c.fillStyle = linear(edge, 0, edge + u * 1.6, 0, 'rgba(0,0,0,0.0)', 'rgba(8,28,34,0.22)')
      c.fillRect(edge, tileTop, Math.min(R - edge, u * 1.6), tileH)
      c.fillStyle = 'rgba(8,28,34,0.22)'
      c.fillRect(edge + u * 1.6, tileTop, Math.max(0, R - edge - u * 1.6), tileH)
      c.fillStyle = linear(0, tileTop, 0, tileTop + u * 0.22, 'rgba(10,20,24,0.34)', 'rgba(10,20,24,0)')
      c.fillRect(edge, tileTop, R - edge, u * 0.22)
      c.fillStyle = linear(0, floorRel - skirt - u * 0.3, 0, floorRel - skirt, 'rgba(10,20,24,0)', 'rgba(10,20,24,0.4)')
      c.fillRect(edge, floorRel - skirt - u * 0.3, R - edge, u * 0.3)
      // Lighter front edge face at the collider.
      tiles(b, 0, tileTop, edge, tileH, 1, rows, TILE.edge, rnd, 5, TILE.band)
      c.fillStyle = linear(0, 0, edge, 0, 'rgba(255,255,255,0.35)', 'rgba(255,255,255,0)')
      c.fillRect(0, tileTop, edge, tileH)
      c.fillStyle = 'rgba(8,24,28,0.55)'
      c.fillRect(edge - 0.5, tileTop, 1.3, tileH)
      c.fillStyle = 'rgba(8,24,28,0.7)'
      c.fillRect(-0.5, tileTop, 1, tileH)
      // Stone skirting along the floor.
      box(-u * 0.02, floorRel - skirt, R + u * 0.02, skirt, 2, linear(0, floorRel - skirt, 0, floorRel, '#8d9d9b', '#697b79', '#475a5c'), '#2d3b3c', 1)
      c.fillStyle = 'rgba(255,255,255,0.4)'
      c.fillRect(1, floorRel - skirt + 0.5, R, 1.2)
      if (ctx.capped) cap(b, -u * 0.03, topRel - capH, R + u * 0.03, capH + u * 0.015, true)
    },
  }
}

const KIND = {
  ceiling: ceilingArt,
  cushion: cushionArt,
  backwall: backwallArt,
}

// Wet sheen + a few droplets at the impact point; replaces the old neon glow, no shadowBlur.
function flashOverlay(c, m, bm, hit, flash, age, start, x1, y1, a, len, y0, th) {
  const { X, Y, u } = m
  const cos = Math.cos(a),
    sin = Math.sin(a)
  let hx = len * 0.5
  let nx = 0,
    ny = -1
  if (hit) {
    const px = X(hit.x) - x1,
      py = Y(hit.y) - y1
    hx = Math.min(len, Math.max(0, px * cos + py * sin))
    const nl = Math.hypot(hit.nx, hit.ny) || 1
    nx = hit.nx / nl
    ny = -hit.ny / nl
  }
  c.save()
  c.translate(x1, y1)
  c.save()
  c.rotate(a)
  const R = u * 0.85
  const g = c.createLinearGradient(hx - R, 0, hx + R, 0)
  g.addColorStop(0, 'rgba(255,255,255,0)')
  g.addColorStop(0.5, `rgba(255,255,255,${(0.5 * flash).toFixed(3)})`)
  g.addColorStop(1, 'rgba(255,255,255,0)')
  c.fillStyle = g
  c.fillRect(Math.max(0, hx - R), y0, Math.min(len, hx + R) - Math.max(0, hx - R), th)
  c.restore()
  // Droplets thrown off the surface, falling under gravity.
  const rnd = prng(Math.round(start * 1000))
  const hxS = hx * cos,
    hyS = hx * sin
  for (let k = 0; k < 6; k++) {
    const tan = (rnd() - 0.5) * u * 0.9
    const out = u * (0.25 + rnd() * 0.55)
    const r = u * (0.012 + rnd() * 0.014)
    const vx = nx * out + cos * tan * 1.6
    const vy = ny * out + sin * tan * 1.6
    const dxp = hxS + cos * tan * 0.4 + nx * u * 0.08 + vx * age
    const dyp = hyS + sin * tan * 0.4 + ny * u * 0.08 + vy * age + 0.5 * u * 5 * age * age
    c.fillStyle = `rgba(232,250,255,${(0.9 * flash).toFixed(3)})`
    c.beginPath()
    c.arc(dxp, dyp, r, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = `rgba(255,255,255,${(flash).toFixed(3)})`
    c.beginPath()
    c.arc(dxp - r * 0.3, dyp - r * 0.3, r * 0.4, 0, Math.PI * 2)
    c.fill()
  }
  c.restore()
}

export function drawBumpers(b, m, level, g) {
  if (!level.bumpers?.length) return
  const { X, Y, sx, sy } = m
  const { c } = b
  const dpr = c.getTransform().a
  const list = level.bumpers
  for (let i = 0; i < list.length; i++) {
    const bm = list[i]
    if (OBSTACLE_KINDS[bm.kind]) {
      drawObstacle(b, m, bm, i, g)
      continue
    }
    const art = KIND[bm.kind] || cushionArt
    const x1 = X(bm.x1),
      y1 = Y(bm.y1)
    const dx = X(bm.x2) - x1,
      dy = Y(bm.y2) - y1
    // Bodies that run to the canvas edge / rods that rise to the top repaint only when more reach is needed.
    const rev = Math.ceil((y1 + 8) / 48)
    const right = Math.ceil((m.w - x1 + 4) / 48) * 48
    const top = Math.max(bm.y1, bm.y2)
    const join =
      bm.kind === 'ceiling' &&
      list.some((o) => o.kind === 'backwall' && Math.abs(o.x1 - bm.x2) < 0.35 && Math.abs(Math.max(o.y1, o.y2) - top) < 0.3)
    const capped =
      bm.kind === 'backwall' &&
      !list.some((o) => o.kind === 'ceiling' && Math.abs(o.x2 - bm.x1) < 0.35 && Math.abs(o.y1 - top) < 0.3)
    let hangTo = null
    if (bm.kind === 'cushion') {
      const lo = Math.min(bm.x1, bm.x2),
        hi = Math.max(bm.x1, bm.x2)
      const o = list.find((q) => q.kind === 'ceiling' && q.x1 <= lo + 0.3 && q.x2 >= hi - 0.3 && q.y1 >= Math.max(bm.y1, bm.y2) - 0.01)
      if (o) hangTo = Y(o.y1) - y1
    }
    const ctx = { right, join, capped, hangTo }
    const seed = Math.round(bm.x1 * 97 + bm.y1 * 31 + bm.x2 * 13 + bm.y2 * 7 + i * 101)
    stamp(c, bm, `${bm.kind}|${right}|${join}|${capped}|${hangTo === null ? '' : Math.round(hangTo / 4)}`, rev, x1, y1, dpr, sx, sy, (ssx, ssy) =>
      art(bm, ssx, ssy, rev * 48, seed, ctx),
    )
    const age = g.time - (g.bumperFlash[i] ?? -9)
    if (age >= 0 && age < 0.36) {
      const len = Math.hypot(dx, dy) || 1
      const [y0, th] =
        bm.kind === 'cushion' ? [-sy * 0.07, sy * 0.14] : bm.kind === 'ceiling' ? [-sy * 0.18, sy * 0.18] : [0, sy * 0.12]
      flashOverlay(c, m, bm, g.bumperHit?.[i], 1 - age / 0.36, age, g.time - age, x1, y1, Math.atan2(dy, dx), len, y0, th)
    }
  }
}

// Mid-room column (level.wall) and the raised step under moving toilets (level.lift).
const pillarKey = {}
const stepKey = {}
function pillarArt(w, d, sx, u) {
  return {
    x: -u * 0.2,
    y: -u * 0.14,
    w: w + u * 0.75,
    h: d + u * 0.34,
    draw(b) {
      const { c, linear } = b
      const rnd = prng(Math.round(w * 13 + d))
      const side = w * 0.24
      const capH = u * 0.1,
        skirt = u * 0.2
      const tileTop = capH * 0.6,
        tileH = d - skirt - tileTop
      const rows = Math.max(4, Math.round(tileH / (u * 0.24)))
      contact(b, w + u * 0.12, d * 0.5, u * 0.32, d * 0.5, 0.34)
      contact(b, w * 0.6, d, w * 1.05, u * 0.11, 0.62)
      tiles(b, 0, tileTop, w - side, tileH, 2, rows, TILE.wall, rnd, 5, TILE.band)
      tiles(b, w - side, tileTop, side, tileH, 1, rows, TILE.side, rnd, 5, TILE.bandSide)
      // Strong cylindrical-style shading: lit left, deep shade on the side face.
      c.fillStyle = linear(0, 0, w, 0, 'rgba(255,255,255,0.3)', 'rgba(255,255,255,0)', 'rgba(8,28,34,0.28)', 'rgba(4,16,22,0.5)')
      c.fillRect(0, tileTop, w, tileH)
      c.fillStyle = 'rgba(255,255,255,0.3)'
      c.fillRect(w * 0.12, tileTop, Math.max(1.5, w * 0.05), tileH)
      c.fillStyle = 'rgba(8,24,28,0.6)'
      c.fillRect(w - side - 0.5, tileTop, 1.3, tileH)
      c.strokeStyle = 'rgba(14,34,38,0.8)'
      c.lineWidth = 1
      c.strokeRect(-0.5, tileTop, w + 1, tileH)
      // Stepped stone base and steel coping.
      b.box(-0.06 * w, d - skirt, w * 1.12, skirt, 2, linear(0, d - skirt, 0, d, '#8d9d9b', '#697b79', '#475a5c'), '#2d3b3c', 1)
      b.box(-0.1 * w, d - skirt * 0.4, w * 1.2, skirt * 0.4, 2, linear(0, d - skirt * 0.4, 0, d, '#7b8c8a', '#566866'), '#2d3b3c', 1)
      c.fillStyle = 'rgba(255,255,255,0.4)'
      c.fillRect(-0.06 * w + 1, d - skirt + 0.5, w * 1.12 - 2, 1.2)
      cap(b, -0.08 * w, 0, w * 1.16, capH, true)
    },
  }
}
function stepArt(w, d, sx, u) {
  return {
    x: -u * 0.15,
    y: -u * 0.1,
    w: w + u * 0.3,
    h: d + u * 0.35,
    draw(b) {
      const { c, linear } = b
      const rnd = prng(Math.round(w * 7 + d))
      const tread = Math.min(u * 0.07, d * 0.3),
        skirt = Math.min(u * 0.1, d * 0.3)
      const tileTop = tread,
        tileH = d - tread - skirt
      const cols = Math.max(3, Math.round(w / (u * 0.4)))
      const rows = Math.max(1, Math.round(tileH / (u * 0.2)))
      contact(b, w * 0.55, d, w * 0.62, u * 0.11, 0.6)
      tiles(b, 0, tileTop, w, tileH, cols, rows, TILE.cream, rnd)
      c.fillStyle = linear(0, tileTop, 0, tileTop + tileH, 'rgba(0,0,0,0.2)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.12)')
      c.fillRect(0, tileTop, w, tileH)
      b.box(-0.01 * w, d - skirt, w * 1.02, skirt, 2, linear(0, d - skirt, 0, d, '#8a9a98', '#667876', '#46585a'), '#2d3b3c', 1)
      cap(b, -0.02 * w, 0, w * 1.04, tread + 1.5, true)
    },
  }
}

export function obstruction(b, m, center, width, height, column) {
  const { X, Y, sx, sy } = m
  const dpr = b.c.getTransform().a
  const x = X(center - width * 0.5),
    y = Y(height)
  const make = column ? pillarArt : stepArt
  stamp(b.c, column ? pillarKey : stepKey, `${width}|${height}`, 0, x, y, dpr, sx, sy, (ssx, ssy) =>
    make(width * ssx, height * ssy, ssx, ssy),
  )
}
