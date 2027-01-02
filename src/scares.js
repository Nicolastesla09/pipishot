// The acts of the horror stages other than her far and near (ghost.js): pictures from art/scenes and a few
// things drawn here. src/haunt.js says what and when. Behind the players except the hands on the rim,
// a jump and the words from the dark; stage.js draws his smile over the picture it holds still.
import { hauntAt, haunts, dimOf, omensAt, schedule, picturesOf } from './haunt.js'
import { picture } from './scenes.js'
import { runner } from './runner.js'
import { brushes } from './paint.js'
import { originOf, standY, targetX } from './physics.js'
import { wrapSpeech } from './wrap.js'
import { FONT } from './fonts.js'
import { heightOf } from './ghost.js'
import { SCARE_LINES, REPLIES } from './scare-lines.js'

const TAU = Math.PI * 2
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const smooth = (v) => {
  const t = clamp(v)
  return t * t * (3 - 2 * t)
}
const unit = (n) => {
  const v = Math.sin(n * 91.3 + 2.9) * 43758.5453
  return v - Math.floor(v)
}
const oval = (c, x, y, rx, ry, turn = 0) => {
  c.beginPath()
  c.ellipse(x, y, rx, ry, turn, 0, TAU)
  c.fill()
}
const canvas = (w, h) => {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  return el
}
// A picture of the given height, standing on `foot` (or hanging from `head`), its middle at x.
function put(c, name, x, height, { foot, head, alpha = 1, turn = 0, flip = false } = {}) {
  const img = picture(name)
  if (!img || alpha <= 0) return false
  const width = (height * img.naturalWidth) / img.naturalHeight
  c.save()
  c.globalAlpha *= clamp(alpha)
  c.translate(x, foot ?? head)
  if (turn) c.rotate(turn)
  if (flip) c.scale(-1, 1)
  c.drawImage(img, -width / 2, foot === undefined ? 0 : -height, width, height)
  c.restore()
  return true
}
// A figure as this room lights it: taken down to the light behind it and hazed toward the feet, so
// that it stands in the room and not on it.
const dressed = new Map()
let inRoom
function stand(c, m, room, name, x, height, opts) {
  const img = picture(name)
  if (!img || opts.alpha <= 0) return
  const width = (height * img.naturalWidth) / img.naturalHeight
  const key = [name, room.width, room.height, inRoom, Math.round(x / 40), Math.round(opts.foot / 40)].join()
  let d = dressed.get(key)
  if (!d) {
    const one = canvas(1, 1).getContext('2d', { willReadFrequently: true })
    const sx = room.width / m.w,
      sy = room.height / m.h
    one.drawImage(room, Math.max(0, x - width) * sx, Math.max(0, opts.foot - height) * sy, width * 2 * sx, height * sy, 0, 0, 1, 1)
    const [r, g, b] = one.getImageData(0, 0, 1, 1).data
    const el = canvas(img.naturalWidth, img.naturalHeight),
      e = el.getContext('2d')
    e.drawImage(img, 0, 0)
    e.globalCompositeOperation = 'source-atop'
    const fill = (style) => {
      e.fillStyle = style
      e.fillRect(0, 0, el.width, el.height)
    }
    const tint = (a) => `rgba(${r},${g},${b},${a})`
    fill(`rgba(0,0,0,${clamp(0.34 - (0.3 * r + 0.6 * g + 0.1 * b) / 320, 0.04, 0.24)})`)
    fill(tint(0.12))
    const haze = e.createLinearGradient(0, el.height * 0.7, 0, el.height)
    haze.addColorStop(0, tint(0))
    haze.addColorStop(1, tint(0.55))
    fill(haze)
    if (dressed.size > 24) dressed.clear()
    dressed.set(key, (d = { el, colour: tint }))
  }
  const alpha = c.globalAlpha * clamp(opts.alpha ?? 1)
  // Its own shadow on the floor first, then the figure, then a little of the air over its feet.
  const pool = (y, rx, ry, inner, outer) => {
    c.save()
    c.globalAlpha = alpha
    c.translate(x, y)
    c.scale(rx, ry)
    const glow = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    glow.addColorStop(0, inner)
    glow.addColorStop(1, outer)
    c.fillStyle = glow
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  }
  pool(opts.foot - height * 0.008, width * 0.62, Math.max(4, height * 0.045), 'rgba(0,0,0,0.7)', 'rgba(0,0,0,0)')
  c.save()
  c.globalAlpha = alpha
  c.translate(x, opts.foot)
  if (opts.turn) c.rotate(opts.turn)
  if (opts.flip) c.scale(-1, 1)
  c.drawImage(d.el, -width / 2, -height, width, height)
  c.restore()
  pool(opts.foot - height * 0.03, width * 0.7, height * 0.07, d.colour(0.3), d.colour(0))
}
const cover = (c, m, alpha, colour = '#000304') => {
  if (alpha <= 0) return
  c.save()
  c.globalAlpha = alpha
  c.fillStyle = colour
  c.fillRect(-20, -20, m.w + 40, m.h + 40)
  c.restore()
}

// ---- Omens ---------------------------------------------------------------------------------------
function footprint(c, x, y, s, left) {
  oval(c, x, y, s * 0.52, s * 0.2, left ? -0.12 : 0.12)
  for (let i = 0; i < 4; i++) oval(c, x - s * (0.62 + 0.03 * i), y + (i - 1.5) * s * 0.11, s * 0.07, s * 0.05)
}
function handprint(c, x, y, s) {
  oval(c, x, y, s * 0.3, s * 0.34)
  for (const [dx, dy, len, a] of [[-0.3, -0.38, 0.24, -0.4], [-0.1, -0.52, 0.3, -0.12], [0.12, -0.54, 0.31, 0.06], [0.31, -0.43, 0.26, 0.3], [0.44, 0, 0.19, 1.25]])
    oval(c, x + dx * s, y + dy * s, s * 0.07, len * s, a)
  // What runs down from it.
  for (const dx of [-0.16, 0.03, 0.2]) c.fillRect(x + dx * s, y + s * 0.2, s * 0.028, s * (0.5 + Math.abs(dx) * 2))
}
function drawOmens(c, m, g, motion) {
  const { w, ground, u } = m
  const now = omensAt(g.level, g.time, motion, g.cast)
  // The lamp that will go out burns from the start.
  const lamp = schedule(g.level, g.cast, motion).omens.find((o) => o.omen === 'lamp')
  if (lamp) {
    const x = w * 0.42,
      y = ground - u * 2.25,
      s = clamp(u * 0.24, 20, 40),
      since = g.time - lamp.start
    const lit = since < 0 ? 1 : motion ? (since < 0.5 ? (since < 0.18 || since > 0.34 ? 0.7 : 0.15) : 0) : clamp(1 - since)
    c.save()
    c.fillStyle = '#15110d'
    c.fillRect(x - s * 0.34, y + s * 0.3, s * 0.68, s * 0.16)
    c.fillRect(x - s * 0.07, y - s * 0.08, s * 0.14, s * 0.4)
    if (lit) {
      const glow = c.createRadialGradient(x, y - s * 0.3, 0, x, y - s * 0.3, s * 3)
      glow.addColorStop(0, 'rgba(255,170,80,0.55)')
      glow.addColorStop(1, 'rgba(255,140,40,0)')
      c.globalAlpha = lit
      c.fillStyle = glow
      c.fillRect(x - s * 3, y - s * 3.3, s * 6, s * 6)
      c.fillStyle = '#ffd488'
      oval(c, x, y - s * 0.3, s * 0.12, s * 0.27)
    } else if (motion && since < 4) {
      c.globalAlpha = 0.35 * (1 - since / 4)
      c.strokeStyle = '#b9c4c4'
      c.lineWidth = 1.5
      c.beginPath()
      c.moveTo(x, y - s * 0.2)
      c.bezierCurveTo(x + s * 0.5, y - s * (0.6 + since * 0.3), x - s * 0.4, y - s * (1 + since * 0.4), x + s * 0.1, y - s * (1.4 + since * 0.6))
      c.stroke()
    }
    c.restore()
  }
  for (const o of now) {
    c.save()
    if (o.omen === 'print') {
      c.globalAlpha = 0.72 * smooth(o.t / (motion ? 0.25 : 1.5))
      c.fillStyle = '#a9bcb4'
      handprint(c, w * 0.7, ground - u * 2.4, clamp(u * 0.46, 40, 80))
    } else if (o.omen === 'feet' && o.t < o.length + 1) {
      // One by one, each nearer than the last.
      c.fillStyle = '#0b1c20'
      const s = clamp(u * 0.2, 20, 36)
      for (let i = 0; i < 6; i++) {
        if (o.t < i * 0.62) break
        const near = i / 5
        c.globalAlpha = 0.8 * clamp((o.t - i * 0.62) * 6) * clamp(o.length + 1 - o.t)
        c.save()
        c.translate(w * (0.66 - 0.2 * near) + (i % 2 ? s * 0.35 : -s * 0.35), ground - u * (0.56 - 0.5 * near))
        c.rotate(-Math.PI / 2 - 0.5)
        footprint(c, 0, 0, s * (0.6 + 0.6 * near), i % 2)
        c.restore()
      }
    } else if (o.omen === 'dust' && o.t < o.length) {
      c.fillStyle = '#c9c2ac'
      const x = w * 0.57
      for (let i = 0; i < 60; i++) {
        const t = o.t - unit(i) * 2
        if (t < 0) continue
        const y = m.h * 0.14 + t * t * u * (0.25 + 0.3 * unit(i + 1))
        if (y > ground) continue
        c.globalAlpha = 0.65 * clamp(o.length - o.t)
        c.fillRect(x + (unit(i + 2) - 0.5) * u * (0.25 + t * 0.15), motion ? y : ground - u * 0.5 * unit(i + 3), 1.6, motion ? 3 + 4 * unit(i + 4) : 2)
      }
    }
    c.restore()
  }
}

// ---- His shadow ------------------------------------------------------------------------------------
// Cast by a low lamp at his other side: from his feet over the floor, bent where the floor meets the
// wall, and up it, softer the higher it goes.
const SW = 310,
  SH = 300,
  FEET = 295,
  BEND = 50 // source px of him that lie on the floor
let shade, shadeBrush, soft, part, wall
const past = new WeakMap() // game -> what he did a moment ago
function silhouette(q) {
  if (!shade) {
    shade = canvas(SW, SH)
    shadeBrush = brushes(shade.getContext('2d'))
    soft = canvas(SW, SH)
    part = canvas(SW, SH)
  }
  const a = shade.getContext('2d')
  a.setTransform(1, 0, 0, 1, 0, 0)
  a.globalCompositeOperation = 'source-over'
  a.clearRect(0, 0, SW, SH)
  a.setTransform(1.25, 0, 0, 1.25, SW / 2, FEET)
  a.lineJoin = a.lineCap = 'round'
  runner(shadeBrush, q, 0)
  a.setTransform(1, 0, 0, 1, 0, 0)
  a.globalCompositeOperation = 'source-in'
  a.fillStyle = '#000'
  a.fillRect(0, 0, SW, SH)
  const out = soft.getContext('2d'),
    b = part.getContext('2d')
  out.clearRect(0, 0, SW, SH)
  out.globalCompositeOperation = 'lighter'
  // Three blurs, each kept for its own height; shadowBlur, as not every browser has a filter.
  for (const [blur, stops] of [[3, [0, 0, 1]], [9, [0, 1, 0]], [20, [1, 0, 0]]]) {
    b.globalCompositeOperation = 'source-over'
    b.clearRect(0, 0, SW, SH)
    b.shadowColor = '#000'
    b.shadowBlur = blur
    b.shadowOffsetX = SW * 2
    b.drawImage(shade, -SW * 2, 0)
    b.shadowColor = 'transparent'
    b.globalCompositeOperation = 'destination-in'
    const weight = b.createLinearGradient(0, 45, 0, FEET)
    for (const [i, v] of stops.entries()) weight.addColorStop(i / 2, `rgba(0,0,0,${v})`)
    b.fillStyle = weight
    b.fillRect(0, 0, SW, SH)
    out.drawImage(part, 0, 0)
  }
  return soft
}
function shadow(c, m, g, p, h, motion) {
  let log = past.get(g)
  if (!log || log.from !== h.from) past.set(g, (log = { from: h.from, poses: [], held: null }))
  if (!log.poses.length || g.time > log.poses.at(-1).t) log.poses.push({ t: g.time, p })
  while (log.poses.length > 2 && log.poses[1].t < g.time - 2) log.poses.shift()
  const lag = h.phase === 'lag' ? 1.1 * smooth(h.t / 1.2) : h.phase === 'mimic' ? 0 : 1.1
  let q = [...log.poses].reverse().find((e) => e.t <= g.time - lag)?.p || log.poses[0].p
  if (h.phase === 'stop' || h.phase === 'turn' || h.phase === 'walk') q = log.held ||= q
  // Its head comes up.
  const up = h.phase === 'turn' ? smooth(h.t / 1.1) : h.phase === 'walk' ? 1 : 0
  if (up) q = { ...q, head: [q.head[0] - 7 * up, q.head[1] - 20 * up], nod: (q.nod || 0) - 0.6 * up }
  const gone = h.phase === 'walk' ? h.k : 0
  if (gone && motion) {
    const step = Math.sin(h.t * 6) * 15
    const move = ([x, y], dx, dy = 0) => [x + dx, y + dy]
    q = { ...q, backFoot: move(q.backFoot, step, -Math.max(0, step)), frontFoot: move(q.frontFoot, -step, Math.min(0, step)),
      backKnee: move(q.backKnee, step / 2), frontKnee: move(q.frontKnee, -step / 2) }
  }
  const img = silhouette(q)
  const { w, ground, u } = m
  const x = manX(m, g),
    foot = m.Y(standY(g.level)),
    seam = ground - u * 0.6,
    k = u / 100 / 1.25
  const sx = k * 1.5,
    floorY = (foot - seam) / BEND,
    wallY = k * 2.1,
    floorLean = k * 1.7,
    lean = k * 0.55
  // Off the floor, then along the wall and out.
  const off = motion ? smooth(gone * 4) : 0,
    away = motion ? clamp((gone - 0.1) / 0.9) * (w - x + u) : 0
  if (!wall) wall = canvas(1, 1)
  if (wall.width !== Math.ceil(w / 2) || wall.height !== Math.ceil(m.h / 2)) {
    wall.width = Math.ceil(w / 2)
    wall.height = Math.ceil(m.h / 2)
  }
  const a = wall.getContext('2d')
  a.setTransform(1, 0, 0, 1, 0, 0)
  a.clearRect(0, 0, wall.width, wall.height)
  a.globalCompositeOperation = 'lighter'
  const lay = (alpha, lean, rise, y, dx, from, to) => {
    if (alpha <= 0) return
    // Source (px, py): `from`..`to` above the feet, `from` landing on the line y at x + dx.
    a.setTransform(sx / 2, 0, -lean / 2, rise / 2,
      (x + dx - (sx * SW) / 2 + lean * (FEET - from)) / 2, (y - rise * (FEET - from)) / 2)
    a.globalAlpha = alpha
    const top = FEET - to,
      height = to - from + (from ? 0 : SH - FEET)
    a.drawImage(img, 0, top, SW, height, 0, top, SW, height)
  }
  lay(1 - off, floorLean, floorY, foot, 0, 0, BEND)
  lay(1 - off, lean, wallY, seam, floorLean * BEND, BEND, FEET)
  lay(off, lean * (1 - 0.6 * off), wallY, seam, floorLean * BEND + away, 0, FEET)
  const fade = smooth(h.phase === 'mimic' ? h.t / 1.2 : 1) * (1 - smooth((gone - 0.8) * 5))
  c.save()
  // The lamp that throws it.
  const lit = c.createRadialGradient(x + u * 0.9, seam - u * 1.2, 0, x + u * 0.9, seam - u * 1.2, u * 2.6)
  lit.addColorStop(0, 'rgba(215,200,150,0.5)')
  lit.addColorStop(1, 'rgba(215,200,150,0)')
  c.globalAlpha = fade
  c.fillStyle = lit
  c.fillRect(0, 0, w, m.h)
  c.globalCompositeOperation = 'multiply'
  c.globalAlpha = 0.54 * fade * (motion ? 1 : 1 - smooth(gone * 1.4))
  c.drawImage(wall, 0, 0, wall.width * 2, wall.height * 2)
  c.restore()
}

// ---- Eyes in the dark -----------------------------------------------------------------------------
function eyes(c, m, h, bowl, motion) {
  const count = { fail: 0, one: 1, two: 2, many: 2 + Math.floor(clamp(h.t / 2.4) * 30), lit: 32 }[h.phase]
  const { w, ground, u } = m
  c.save()
  for (let i = 0; i < count; i++) {
    // The first two where they are plainly seen; the rest anywhere above the floor.
    const x = i === 0 ? w * 0.6 : i === 1 ? w * 0.19 : w * (0.05 + 0.9 * unit(i * 3 + 1)),
      y = i === 0 ? ground - u * 1.6 : i === 1 ? ground - u * 2.05 : m.h * 0.17 + (ground - u * 0.45 - m.h * 0.17) * unit(i * 3 + 2)
    const r = clamp(u * 0.05, 4.2, 10) * (i < 2 ? 1.25 : 0.45 + 0.7 * unit(i * 3 + 3))
    const d = Math.hypot(bowl.x - x, bowl.y - y) || 1,
      lx = (bowl.x - x) / d,
      ly = (bowl.y - y) / d
    const open = h.phase === 'lit' ? 1 - smooth(h.k * 1.6) : motion && unit(i + 7) + h.t * 0.37 - Math.floor(unit(i + 7) + h.t * 0.37) > 0.96 ? 0.1 : 1
    c.globalAlpha = 0.95 * (motion ? 1 : smooth(h.t / 0.8 + (h.phase === 'many' ? 1 : 0)))
    for (const side of [-1, 1]) {
      const ex = x + side * r * 1.9
      c.fillStyle = '#e8ecd2'
      oval(c, ex, y, r * 1.15, r * 0.68 * open, side * 0.12)
      c.fillStyle = '#050505'
      oval(c, ex + lx * r * 0.55, y + ly * r * 0.3, r * 0.34, r * 0.48 * open)
    }
  }
  c.restore()
}

// ---- The other side --------------------------------------------------------------------------------
let turned
// The room drained to bone and black, lit from the floor. Made once for an act.
function drained(room) {
  const el = canvas(Math.max(1, room.width >> 1), Math.max(1, room.height >> 1))
  const b = el.getContext('2d', { willReadFrequently: true })
  b.drawImage(room, 0, 0, el.width, el.height)
  const data = b.getImageData(0, 0, el.width, el.height),
    px = data.data
  // Stretched from its own darkest to its own lightest, so that a dim room is still seen.
  const lum = (i) => 0.3 * px[i] + 0.6 * px[i + 1] + 0.1 * px[i + 2]
  const sample = []
  for (let i = 0; i < px.length; i += 4 * 37) sample.push(lum(i))
  sample.sort((a, b) => a - b)
  const low = sample[Math.floor(sample.length * 0.08)],
    high = Math.max(low + 30, sample[Math.floor(sample.length * 0.97)])
  for (let i = 0; i < px.length; i += 4) {
    const v = clamp((lum(i) - low) / (high - low)) ** 1.1 * 225
    px[i] = v * 0.95
    px[i + 1] = v
    px[i + 2] = v * 0.97
  }
  b.putImageData(data, 0, 0)
  const light = b.createLinearGradient(0, 0, 0, el.height)
  light.addColorStop(0, '#4c524f')
  light.addColorStop(0.45, '#9aa099')
  light.addColorStop(0.85, '#ffffff')
  b.globalCompositeOperation = 'multiply'
  b.fillStyle = light
  b.fillRect(0, 0, el.width, el.height)
  const up = b.createLinearGradient(0, el.height, 0, el.height * 0.55)
  up.addColorStop(0, 'rgba(190,200,180,0.3)')
  up.addColorStop(1, 'rgba(190,200,180,0)')
  b.globalCompositeOperation = 'lighter'
  b.fillStyle = up
  b.fillRect(0, 0, el.width, el.height)
  return el
}
// Damp black mould in the corners and down the walls, and cracks, all of it grown; it is shown by and by.
function mould(w, h) {
  const el = canvas(w, h),
    b = el.getContext('2d')
  let n = 0
  const rand = () => unit(++n * 1.37)
  const spot = (x, y, r, a) => {
    const glow = b.createRadialGradient(x, y, 0, x, y, r)
    glow.addColorStop(0, `rgba(4,9,6,${a})`)
    glow.addColorStop(0.6, `rgba(8,15,10,${a * 0.7})`)
    glow.addColorStop(1, 'rgba(8,15,10,0)')
    b.fillStyle = glow
    b.fillRect(x - r, y - r, r * 2, r * 2)
  }
  const corners = [[0, 0], [w, 0], [0, h * 0.78], [w, h * 0.78]]
  for (const [cx, cy] of corners) {
    for (let i = 0; i < 240; i++) {
      const far = rand() ** 1.6 * w * 0.5,
        a = rand() * TAU
      const x = cx + Math.cos(a) * far,
        y = cy + Math.sin(a) * far * 1.2
      spot(x, y, 2 + rand() ** 3 * w * 0.05, 0.3 + 0.6 * rand())
      // Speckle around the blotches.
      b.fillStyle = 'rgba(5,9,6,0.8)'
      for (let j = 0; j < 4; j++) b.fillRect(x + (rand() - 0.5) * w * 0.09, y + (rand() - 0.5) * w * 0.09, 1.2, 1.2)
    }
  }
  // Runs down the wall.
  for (let i = 0; i < 16; i++) {
    let x = rand() * w
    const len = h * (0.1 + 0.42 * rand()),
      r = 1.5 + rand() * w * 0.014
    spot(x, 0, r * 6, 0.8)
    for (let y = 0; y < len; y += r * 0.6) {
      x += (rand() - 0.5) * 1.6
      spot(x, y, r * (1.6 - y / len), 0.55)
    }
    spot(x, len, r * 1.8, 0.8)
  }
  const crack = (x, y, a, len, wide) => {
    while (len > 0) {
      const step = 4 + rand() * 9
      a += (rand() - 0.5) * 1.1
      const nx = x + Math.cos(a) * step,
        ny = y + Math.sin(a) * step
      for (const [colour, off] of [['rgba(220,226,212,0.35)', 1], ['rgba(2,4,3,0.95)', 0]]) {
        b.strokeStyle = colour
        b.lineWidth = wide
        b.beginPath()
        b.moveTo(x + off, y + off)
        b.lineTo(nx + off, ny + off)
        b.stroke()
      }
      if (wide > 1 && rand() < 0.14) crack(nx, ny, a + (rand() < 0.5 ? 1 : -1), len * 0.45, wide * 0.55)
      x = nx
      y = ny
      len -= step
      wide *= 0.965
    }
  }
  for (const [x, y, a] of [[0, 0, 0.8], [w, 0, 2.2], [w * 0.62, 0, 1.7], [0, h * 0.45, -0.2], [w, h * 0.52, 3.3]]) crack(x, y, a, h * 0.36, 3.2)
  return el
}
// The one far off, its back to us: her hair hangs where her face was.
let back
function farOff(c, m, alpha) {
  const img = picture('ghost-far')
  if (!img) return
  if (!back) {
    const W = img.naturalWidth,
      H = img.naturalHeight
    back = canvas(W, H)
    const b = back.getContext('2d')
    b.drawImage(img, 0, 0)
    b.globalCompositeOperation = 'source-atop'
    b.fillStyle = 'rgba(70,78,72,0.45)'
    b.fillRect(0, 0, W, H)
    b.globalCompositeOperation = 'source-over'
    b.strokeStyle = b.fillStyle = '#05070a'
    oval(b, W * 0.5, H * 0.12, W * 0.17, H * 0.085)
    for (let i = 0; i < 90; i++) {
      const x = W * (0.34 + 0.32 * unit(i + 3))
      b.lineWidth = 1 + 4 * unit(i + 5)
      b.beginPath()
      b.moveTo(W * 0.5 + (x - W * 0.5) * 0.7, H * 0.08)
      b.quadraticCurveTo(x, H * 0.25, x + (unit(i + 9) - 0.5) * W * 0.08, H * (0.36 + 0.24 * unit(i + 11)))
      b.stroke()
    }
  }
  const { w, ground, u } = m
  const height = u * 2.2,
    width = (height * back.width) / back.height
  c.save()
  c.globalAlpha = alpha
  c.drawImage(back, w * 0.37 - width / 2, ground - u * 0.85 - height, width, height)
  c.restore()
}
function otherSide(c, m, g, h, room, motion) {
  const key = [g.level.room, room.width, room.height, h.from].join()
  if (turned?.key !== key) turned = { key, el: drained(room), mould: mould(Math.ceil(m.w), Math.ceil(m.h)) }
  const { w, ground, u } = m
  const a = motion ? smooth(h.t / 0.2) * smooth((h.length - h.t) / 0.2) : smooth(h.t / 0.45) * smooth((h.length - h.t) / 0.45)
  c.save()
  c.globalAlpha = a
  c.translate(w, 0)
  c.scale(-1, 1)
  c.drawImage(turned.el, 0, 0, w, m.h)
  c.restore()
  // It creeps in from the corners and down.
  const grown = motion ? smooth(h.t / 3.6) : 1
  c.save()
  c.beginPath()
  for (const [x, y] of [[0, 0], [w, 0], [0, m.h * 0.78], [w, m.h * 0.78]]) {
    c.moveTo(x, y)
    c.arc(x, y, w * (0.08 + 0.66 * grown), 0, TAU)
  }
  c.rect(0, 0, w, m.h * (0.02 + 0.58 * grown))
  c.clip()
  c.globalAlpha = a
  c.drawImage(turned.mould, 0, 0, w, m.h)
  c.restore()
  farOff(c, m, a)
  c.save()
  c.fillStyle = '#d3d8c8'
  for (let i = 0; i < 46; i++) {
    const rise = unit(i) + (motion ? h.t * (0.03 + 0.04 * unit(i + 1)) : 0)
    c.globalAlpha = a * (0.2 + 0.4 * unit(i + 2))
    const s = 1 + 2 * unit(i + 3) ** 2
    c.fillRect(w * unit(i + 4) + Math.sin(i + h.t * 0.6) * 3, ground - u * 2.6 * (rise - Math.floor(rise)), s, s)
  }
  c.restore()
}
// What stands in the room loses its colour with it; he is drawn after and keeps his.
export function drawScareColour(c, m, g) {
  const h = now(g)
  if (h?.act !== 'other' || h.phase !== 'turn') return
  c.save()
  c.globalCompositeOperation = 'saturation'
  c.globalAlpha = 0.92 * smooth(h.t / 0.2) * smooth((h.length - h.t) / 0.2)
  c.fillStyle = '#808080'
  c.fillRect(0, 0, m.w, m.h)
  c.restore()
}

// ---- The acts --------------------------------------------------------------------------------------
const last = (h, out = 0.4) => smooth((h.length - h.t) / out)
function crawler(c, m, h, top, motion) {
  const { w, ground, u } = m
  const lampX = w * 0.52,
    cord = top + u * 0.28
  if (h.phase === 'swing' || h.phase === 'ceil') {
    // A bare bulb, swinging, and its light going over the wall.
    const a = motion ? 0.5 * Math.sin((h.phase === 'ceil' ? h.t + 2.2 : h.t) * 3.6) * (h.phase === 'ceil' ? Math.exp(-h.t * 0.25) : smooth(h.t)) : 0
    const x = lampX + Math.sin(a) * cord,
      y = Math.cos(a) * cord
    c.save()
    c.globalAlpha = (motion ? 1 : smooth(h.t)) * (h.phase === 'ceil' ? last(h) : 1)
    const glow = c.createRadialGradient(x + Math.sin(a) * u, y + u * 0.5, 0, x + Math.sin(a) * u, y + u * 0.5, u * 1.5)
    glow.addColorStop(0, 'rgba(220,210,150,0.34)')
    glow.addColorStop(1, 'rgba(220,210,150,0)')
    c.fillStyle = glow
    c.fillRect(0, 0, w, ground)
    c.strokeStyle = '#0a0a0a'
    c.lineWidth = 2.5
    c.beginPath()
    c.moveTo(lampX, -20)
    c.lineTo(x, y)
    c.stroke()
    c.fillStyle = '#ffe9a8'
    oval(c, x, y + 6, 6, 8)
    c.restore()
  }
  if (h.phase === 'ceil') {
    // In from the side along the ceiling, in jerks, a stop to hang there, and up out of sight.
    const height = Math.min(u * 4.2, (ground - top) * 0.7)
    const t = motion ? Math.floor(h.t * 9) / 9 : h.t
    const into = smooth(t / 1.6),
      up = smooth((t - 3.6) / 0.9)
    const x = w * 0.5 + h.side * w * 0.62 * (1 - into) + (motion ? Math.sin(t * 13) * 3 * (1 - up) : 0)
    put(c, 'scare-crawl', motion ? x : w * 0.5, height, { head: top * 1.25 - (motion ? up * (height + top * 1.3) : 0), flip: h.side < 0, alpha: motion ? 1 : smooth(h.t) * last(h, 1) })
  } else if (h.phase === 'face') {
    const height = Math.min(m.h * (w > m.h ? 0.82 : 0.56), w * 1.25)
    const down = motion ? smooth(h.t / 2.2) : 1
    const y = top * 0.95 - height * (1 - down),
      alpha = smooth(h.t / (motion ? 0.3 : 1.2)) * (h.jump ? 1 : last(h, 0.12))
    // Her hair goes up out of the screen: the picture ends at her chin.
    const img = picture('scare-crawl2')
    if (img && y > -height * 0.2) {
      const half = (height * img.naturalWidth) / img.naturalHeight / 2
      const hair = c.createLinearGradient(0, 0, 0, y + height * 0.12)
      hair.addColorStop(0, '#020304')
      hair.addColorStop(0.75, '#020304f2')
      hair.addColorStop(1, '#02030400')
      c.save()
      c.globalAlpha = alpha
      c.fillStyle = hair
      for (let i = -9; i <= 9; i++) {
        const x = w * 0.56 + (i / 10) * half * 0.9
        c.beginPath()
        c.moveTo(x - half * 0.09, -20)
        c.lineTo(x + half * 0.09, -20)
        c.lineTo(x + (unit(i + 20) - 0.5) * 6, y + height * (0.03 + 0.09 * unit(i + 40) + 0.05 * Math.abs(i / 9)))
        c.fill()
      }
      c.restore()
    }
    put(c, 'scare-crawl2', w * 0.56, height, { head: y, alpha })
  }
}
function doll(c, m, h, p, motion, man, bowl, room) {
  const { w, ground, u } = m
  const tall = heightOf(p, u)
  const spots = [
    [w * 0.66, ground - u * 0.62, tall * 0.66],
    [w * 0.37, ground - u * 0.45, tall * 0.82],
    [man * 0.3 + bowl.x * 0.7, ground - u * 0.25, tall * 0.98],
  ]
  const i = ['sit', 'sit2', 'sit3'].indexOf(h.phase)
  // It moves in the dark, at the middle of each blink: the phase has already changed by then.
  if (i >= 0) stand(c, m, room, 'scare-doll', spots[i][0], spots[i][2], { foot: spots[i][1], alpha: i ? 1 : smooth(h.t / 0.5) })
  else if (h.phase === 'face')
    stand(c, m, room, 'scare-doll2', Math.min(bowl.x - bowl.wide * 0.55 - tall * 0.2, w * 0.66), tall * 1.15, { foot: ground + u * 0.02 })
}
function tallMan(c, m, h, p, motion, man, top, room) {
  const { w, ground, u } = m
  const foot = ground - u * 0.46
  if (h.phase === 'over') {
    // On a wide screen there is little height over him: it still has to tower.
    const height = Math.max(ground - u * 0.2 - top * 0.7, w > m.h ? ground * 0.92 : 0)
    stand(c, m, room, 'scare-tall2', man + Math.max(u * 1.5, w * (w > m.h ? 0.3 : 0.14)), height, { foot: ground - u * 0.2, alpha: last(h, 0.9) })
    return
  }
  const i = ['far', 'nearer', 'near'].indexOf(h.phase)
  const headroom = foot - 8
  stand(c, m, room, 'scare-tall', w * [0.63, 0.41, 0.58][i], Math.min(u * (2.3 + 0.65 * i), headroom), { foot: foot + u * 0.08 * i, alpha: i ? 1 : smooth(h.t / 0.8) })
}
function hands(c, m, g, h, bowl, motion) {
  const w = g.watch
  // How many have come over the rim: more while the water goes in, fewer once it stops.
  const since = Math.max(w.good, h.from)
  let n = 0
  if (w.hit >= h.from) n = clamp((w.hit - since) / 1.4 + 1, 0, 4) - Math.max(0, g.time - w.hit - 0.6) * 4
  if (h.t < 4) n = Math.max(n, 0.8 * smooth((h.t - 0.8) / 1.2) * smooth((4 - h.t) / 0.6))
  n = Math.min(n, 4 * last(h, 0.8))
  if (n <= 0) return
  const img = picture('scare-hand')
  if (!img) return
  // Seen from in front, hooked over the front rim: the knuckles on it, the fingers hanging down outside.
  const wide = Math.max(24, bowl.wide * 0.36),
    height = (wide * img.naturalHeight) / img.naturalWidth
  // The two sides first, then between them: the mouth of the bowl stays clear.
  const seats = [[-0.33, 0, 0.14], [0.33, 0, -0.14], [-0.11, 0.05, 0.04], [0.13, 0.06, -0.05]]
  for (const [i, [dx, dy, turn]] of seats.entries()) {
    const k = smooth(n - i)
    if (!k) continue
    const twitch = motion ? Math.sin(g.time * 2.1 + i * 2) * 0.03 : 0
    const y = bowl.y - height * (0.14 - dy)
    c.save()
    // The fingers creep down from the rim.
    if (motion) {
      c.beginPath()
      c.rect(bowl.x - bowl.wide, y - height, bowl.wide * 2, height * (1.05 + k))
      c.clip()
    }
    put(c, 'scare-hand', bowl.x + dx * bowl.wide, height, { head: y, turn: turn + twitch, flip: dx > 0, alpha: motion ? smooth(k * 2) : k })
    c.restore()
  }
}
function arm(c, m, h, p, man, head, top, motion) {
  const img = picture('scare-arm')
  if (!img) return
  // Down behind his head to a finger's breadth from it, a long wait, and back.
  const down = motion ? smooth(h.t / 2.8) - smooth((h.t - 4.6) / 1.2) : 1
  const reach = head.y - head.r * 0.7
  const height = Math.max(m.h * 0.5, reach + 20)
  const shiver = motion && h.t > 2.8 && h.t < 4.6 ? Math.sin(h.t * 23) * 1.5 : 0
  // Its hand is right of the middle of the picture.
  const off = (height * img.naturalWidth) / img.naturalHeight * 0.14
  put(c, 'scare-arm', head.x + head.r * 0.4 - off + shiver, height, { head: reach - height - (1 - down) * reach, alpha: motion ? 1 : smooth(h.t / 1.2) * last(h, 1.2) })
}
function rocker(c, m, g, h, p, motion, room) {
  const { w, ground, u } = m
  const watch = g.watch
  const stops = watch.stops.filter((t) => t >= h.from)
  const creaking = watch.on
  const x = w * 0.37,
    foot = ground - u * 0.3,
    height = heightOf(p, u) * 1.35
  const rock = motion && creaking ? Math.sin((g.time - watch.since) * 3) * 0.075 : 0
  stand(c, m, room, stops.length >= 2 ? 'scare-rocker2' : 'scare-rocker', x, height, { foot, turn: rock, alpha: smooth(h.t / 1.2) * last(h, 1) })
}
const ROW = [[0.56, 0.5, 1], [0.22, 0.58, 0.9], [0.8, 0.54, 0.94], [0.4, 0.62, 0.84], [0.68, 0.66, 0.8]]
function dummies(c, m, h, p, motion, room) {
  const { w, ground, u } = m
  const count = h.phase === 'five' || h.phase === 'lunge' ? 5 : ['one', 'two', 'three', 'four'].indexOf(h.phase) + 1
  const tall = heightOf(p, u) * 1.6
  const facing = count === 5
  for (let i = count - 1; i >= 0; i--) {
    const [x, back, size] = ROW[i]
    // Until there are five each stands its own way.
    stand(c, m, room, facing && !i ? 'scare-dummy2' : 'scare-dummy', w * x, tall * size, { foot: ground - u * back, flip: !facing && i % 2 === 1,
      turn: !facing && i > 2 ? 0.03 : 0, alpha: (i || h.phase !== 'one' ? 1 : smooth(h.t / 0.6)) * (h.phase === 'five' && !h.jump ? last(h) : 1) })
  }
}
function door(c, m, h, p) {
  const { w, ground, u } = m
  if (h.phase === 'knock') return
  const foot = ground - u * 0.56,
    height = Math.min(heightOf(p, u) * 2.25, foot - 8),
    x = w * 0.6
  const fade = h.phase === 'door' ? smooth(h.t / 1.2) : h.phase === 'shut' ? smooth((h.length - h.t) / 0.9) : 1
  const open = h.phase === 'open' ? smooth(h.t / 0.9) : h.phase === 'shut' ? 1 - smooth(h.t / 0.45) : 0
  put(c, 'scare-door', x, height, { foot, alpha: fade * (1 - open) })
  put(c, 'scare-door2', x, height, { foot, alpha: fade * open })
}

const manX = (m, g) => m.X(originOf(g.level, g.time).x)
const headOf = (m, g, p) => ({
  x: manX(m, g) + (p.head[0] * m.u) / 100,
  y: m.Y(standY(g.level)) + (p.head[1] * m.u) / 100,
  r: (32.4 * p.headScale * m.u) / 100,
})
const now = (g) => (g.cast && haunts(g.level) ? hauntAt(g.level, g.time, g.motion, g.cast) : null)

// Before anything that stands in the room. `room` is the static layer, `bowl` { x, y of its rim, wide }.
export function drawScareBehind(c, m, g, p, top, room, bowl) {
  if (!g.cast || !haunts(g.level)) return
  const motion = g.motion
  inRoom = g.level.room
  const h = now(g)
  if (h?.act === 'other') {
    if (h.phase === 'turn') otherSide(c, m, g, h, room, motion)
    // Still there for a second when the room has come back.
    else farOff(c, m, 0.85)
  }
  drawOmens(c, m, g, motion)
  if (!h) return
  const man = manX(m, g)
  c.save()
  if (h.act === 'crawler' && h.phase !== 'face') crawler(c, m, h, top, motion)
  if (h.act === 'doll') doll(c, m, h, p, motion, man, bowl, room)
  if (h.act === 'tall') tallMan(c, m, h, p, motion, man, top, room)
  if (h.act === 'rocker') rocker(c, m, g, h, p, motion, room)
  if (h.act === 'dummies') dummies(c, m, h, p, motion, room)
  if (h.act === 'door') door(c, m, h, p)
  if (h.act === 'shadow') shadow(c, m, g, p, h, motion)
  cover(c, m, dimOf(h, motion))
  // What the dark does not take.
  if (h.act === 'eyes') eyes(c, m, h, bowl, motion)
  if (h.act === 'crawler' && h.phase === 'face') crawler(c, m, h, top, motion)
  if (h.act === 'hands' && h.arm) arm(c, m, h, p, man, headOf(m, g, p), top, motion)
  c.restore()
}

// His own face, come round to us: as plain as ever, two small dots a little too far apart, and a
// mouth that goes on getting wider.
export function drawSmile(c, m, g, p, h) {
  const turn = g.motion ? smooth(h.t / 0.7) : 1,
    grow = g.motion ? clamp((h.t - 0.7) / 2.5) : 1
  const head = headOf(m, g, p)
  const mix = (a, b) => a + (b - a) * turn
  c.save()
  c.translate(head.x, head.y)
  c.rotate((p.nod || 0) * (1 - turn))
  c.scale(head.r / 32.4, head.r / 32.4)
  // The old features are painted out under the headband.
  c.save()
  c.beginPath()
  c.arc(0, 0, 31.1, 0, TAU)
  c.clip()
  const skin = c.createRadialGradient(-12, -14, 2, 0, 0, 33)
  for (const [at, colour] of [[0, '#ffffff'], [0.58, '#f8f8f5'], [0.86, '#e2e4e8'], [1, '#c8cdd4']]) skin.addColorStop(at, colour)
  c.fillStyle = skin
  c.fillRect(-33, -6, 66, 40)
  c.restore()
  c.fillStyle = '#05070a'
  // Never too small to be seen, however small he is.
  const px = 32.4 / head.r,
    dot = Math.max(2.3, 1.9 * px)
  oval(c, mix(9.5, -14), 6, dot, dot)
  oval(c, mix(23, 14), mix(5.7, 6), dot, dot)
  const half = mix(6, 10) + 92 * grow,
    cx = mix(16, 0)
  // A pale edge, so that it is still seen where it has left his face.
  for (const [colour, wide] of [['#e9e8e2', Math.max(3.4, 3.2 * px)], ['#05070a', Math.max(1.6, 1.4 * px)]]) {
    c.strokeStyle = colour
    c.lineWidth = wide
    c.beginPath()
    c.moveTo(cx - half, 16.4 - 13 * grow ** 2)
    c.quadraticCurveTo(cx, 16.4 + 13 * grow ** 2, cx + half, 16.4 - 13 * grow ** 2)
    c.stroke()
  }
  c.restore()
}

// A bubble with nobody under it, its letters coming one by one.
const spoken = new WeakMap()
function words(c, m, g, h, top) {
  let said = spoken.get(g)
  if (said?.from !== h.from) {
    const lines = SCARE_LINES[g.lang] || SCARE_LINES.en
    // Something of his not long before gets an answer.
    const answer = g.lastSay >= 0 && h.from - g.lastSay < 9
    const pick = unit(Math.floor((g.level.x || 0) * 1000) + h.round * 5 + g.index)
    said = { from: h.from, text: lines[answer ? Math.floor(pick * REPLIES) : REPLIES + Math.floor(pick * (lines.length - REPLIES))] }
    spoken.set(g, said)
    // Emit VoiceCue once per scare event (never per render frame).
    g.emitVoice?.(answer ? 'scareReply' : 'scare', said.text, { speaker: 'voice.dark', emotion: 'horror', priority: 4, pos: { x: 0, y: 0.1, z: 0.7 } })
  }
  const letters = [...said.text]
  const shown = Math.floor(clamp(h.t - 0.5, 0, 99) * (g.motion ? 11 : 999))
  if (!shown) return
  const { w, ground, u } = m
  const size = w < 700 ? 15 : 17
  c.save()
  c.font = 'italic 700 ' + size + 'px ' + FONT
  const rows = wrapSpeech(said.text, Math.min(w * 0.55, 230), (s) => c.measureText(s).width)
  const bw = Math.max(...rows.map((row) => c.measureText(row).width)) + 24,
    bh = rows.length * (size + 4) + 14
  const x = h.side < 0 ? 8 : w - bw - 8,
    y = clamp(ground - u * 3.5, top + 6, ground - u * 2.4)
  c.globalAlpha = last(h, 0.5)
  c.fillStyle = '#04080af2'
  c.strokeStyle = '#8fb6a8'
  c.lineWidth = 1.5
  c.setLineDash([5, 4])
  c.beginPath()
  c.roundRect(x, y, bw, bh, 12)
  c.fill()
  c.stroke()
  // Its tail goes off the screen: whoever it is stands out there.
  c.beginPath()
  const edge = h.side < 0 ? x : x + bw
  c.moveTo(edge, y + bh * 0.4)
  c.lineTo(h.side < 0 ? -12 : w + 12, y + bh * 0.8)
  c.lineTo(edge, y + bh * 0.7)
  c.stroke()
  c.fillStyle = '#d5ede0'
  c.textAlign = 'left'
  c.textBaseline = 'middle'
  let left = shown
  rows.forEach((row, i) => {
    const part = [...row].slice(0, Math.max(0, left)).join('')
    left -= [...row].length
    c.fillText(part, x + 12, y + 9 + size / 2 + i * (size + 4))
  })
  c.restore()
}

const RUSH = 0.18,
  GONE = 0.68,
  BACK = 0.75
// The part of each picture that comes at the screen: x, y, width and height, as shares of it.
const FACES = { crawler: ['scare-crawl2', 0, 0, 1, 0.34], doll: ['scare-doll2', 0.14, 0, 0.72, 0.46], dummies: ['scare-dummy2', 0.34, 0, 0.56, 0.21] }
function jump(c, m, h) {
  const [name, left, from, wide, part] = FACES[h.act]
  const img = picture(name)
  if (!img) return false
  const s = h.t,
    { w } = m
  const dark = s < GONE ? 0.85 * smooth(s / RUSH) : s < BACK ? 0.94 : 0.94 * (1 - smooth((s - BACK) / (h.length - BACK)))
  cover(c, m, dark)
  if (s >= GONE) return true
  const beat = s < RUSH ? 0 : Math.floor((s - RUSH) / 0.065)
  const grown = s < RUSH ? 0.16 + 0.84 * (s / RUSH) ** 2.2 : 1 + (s - RUSH) * 0.22
  const sw = img.naturalWidth * wide,
    sh = img.naturalHeight * part
  const height = Math.min(m.h * 0.82, (w * 1.25 * sh) / sw) * grown,
    width = (height * sw) / sh
  const jolt = s < RUSH ? 0 : Math.max(5, height * 0.018)
  c.save()
  c.translate(w / 2 + jolt * Math.sin(beat * 2.7), m.h * 0.47 + jolt * Math.cos(beat * 4.1))
  c.rotate(jolt ? 0.05 * Math.sin(beat * 5.3) : 0)
  c.drawImage(img, img.naturalWidth * left, img.naturalHeight * from, sw, sh, -width / 2, -height / 2, width, height)
  c.restore()
  return true
}

// Over the players and the toilet, under the aim and the stream. True if the room was covered.
export function drawScareFront(c, m, g, p, top, bowl) {
  const h = now(g)
  if (!h) return false
  if (h.phase === 'lunge') return h.act !== 'woman' && jump(c, m, h)
  if (h.act === 'hands' && !h.arm) hands(c, m, g, h, bowl, g.motion)
  if (h.act === 'words') words(c, m, g, h, top)
  return false
}
export const scarePictures = (cast) => cast.flatMap(picturesOf)
