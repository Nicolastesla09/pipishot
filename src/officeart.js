// The office places: colleagues with their heads together behind him, what they whisper, the mark over his
// head when he overhears, and the snake boss looking in from the side.
import { originOf, standY, clamp, dimsOf, bumperSegments } from './physics.js'
import { levelFixture } from './fixtures.js'
import { drawPerson, personSize, mouthFrame, blinking } from './people.js'
import { personSheet, picture } from './scenes.js'
import { snakeState, overhear } from './office.js'
import { wrapSpeech } from './wrap.js'

const SIZE = 0.7 // of his height: they stand further back
const BACK = 0.16 // their feet, this much of his height up the floor
const SHADE = 'rgba(8,14,26,0.18)'
const ease = (k) => k * k * (3 - 2 * k)
// Skin and sleeve of each who gossips, as dim as he is drawn; a long sleeve reaches the wrist.
const ARMS = {
  2: ['#96664a', '#843a1f'], 4: ['#a07a5c', '#74879f', true], 8: ['#977054', '#535b40'],
  9: ['#a1806a', '#2f4422', true], 10: ['#91684f', '#5a3937'], 13: ['#896043', '#8f1d20'],
}

// His height and where he stands, in canvas pixels.
function him(m, g, p) {
  return {
    x: m.X(originOf(g.level, g.time).x),
    foot: m.Y(standY(g.level)),
    tall: (-(p.head[1] - 36 * p.headScale) * m.u) / 100,
  }
}

// ---- Where they stand -----------------------------------------------------------------------------
// The stretches of floor (canvas pixels) that the bowl, a fixture or an obstacle takes up between the
// heights `top` and `bottom`. A moving obstacle takes all it ever sweeps.
function blocked(m, level, tx, top, bottom) {
  const lift = level.lift || 0
  const found = []
  const fixture = levelFixture(level)
  if (fixture) found.push([m.X(tx + fixture.sprite.x0 * level.scale), m.X(tx + fixture.sprite.x1 * level.scale)])
  else {
    const d = dimsOf(level)
    const wide = ((m.Y(lift) - m.Y(lift + d.rim)) / 248) * (m.sx / m.u) * level.scale * (d.kx / d.ky)
    found.push([m.X(tx) - 170 * wide, m.X(tx) + 380 * wide])
  }
  if (lift) found.push([m.X(tx - 0.73 * level.scale), m.X(tx + 1.05 * level.scale)])
  if (level.wall) found.push([m.X(level.wall[0] - 0.24), m.X(level.wall[0] + 0.24)])
  const segments = []
  for (const bm of level.bumpers || []) {
    let left = Infinity, right = -Infinity
    for (let time = 0; time < 12; time += 0.2) {
      for (const s of bumperSegments(bm, time, segments)) {
        const y1 = m.Y(s.y1), y2 = m.Y(s.y2)
        if (Math.max(y1, y2) < top || Math.min(y1, y2) > bottom) continue
        left = Math.min(left, m.X(s.x1), m.X(s.x2))
        right = Math.max(right, m.X(s.x1), m.X(s.x2))
      }
      segments.length = 0
    }
    // A stall partition's body runs on to the edge of the screen.
    if (left <= right) found.push([left, bm.kind === 'backwall' ? m.w : right])
  }
  return found
}
// The middle of each of them, left to right: together in the widest open floor between him and the
// bowl; two if three do not fit; else behind him, far enough out that both faces show.
export function gossipSpots(x, tall, count, taken, width) {
  const step = 0.28 * tall
  const bowl = Math.min(width, taken[0][0])
  let from = x + 0.2 * tall
  let best = [0, 0]
  for (const [left, right] of [...taken.filter(([l]) => l < bowl), [bowl, bowl]].sort((a, b) => a[0] - b[0])) {
    if (left - from > best[1] - best[0]) best = [from, left]
    from = Math.max(from, right)
  }
  for (let n = count; n >= 2; n--) {
    const need = 0.26 * tall + (n - 1) * step
    if (best[1] - best[0] < need) continue
    // Nearer him than the bowl, so that they are clearly about him.
    const start = best[0] + (best[1] - best[0] - need) * 0.4 + 0.12 * tall
    return Array.from({ length: n }, (_, i) => start + i * step)
  }
  const right = Math.max(x - 0.34 * tall, 0.12 * tall + step)
  return [right - step, right]
}

// Where each of the last frame's gossipers has his head, for the bubble.
let heads = []
const layouts = new WeakMap(), jumps = new WeakMap()
function spots(m, g, tx, x, tall, foot) {
  const key = [m.w, m.h, Math.round(m.sx), Math.round(m.u), Math.round(x)].join()
  let found = layouts.get(g.level)
  if (found?.key !== key) {
    const taken = blocked(m, g.level, tx - (g.level.xShift || 0), foot - SIZE * tall, foot)
    layouts.set(g.level, (found = { key, at: gossipSpots(x, tall, g.level.gossip.who.length, taken, m.w) }))
  }
  return found.at
}
// A start whenever his stream finds the bowl again: seconds since, or a long time.
function startled(g) {
  let seen = jumps.get(g)
  if (!seen) jumps.set(g, (seen = { hits: g.hits, last: -9, at: -9 }))
  if (g.hits > seen.hits) {
    if (g.time - seen.last > 1) seen.at = g.time
    seen.last = g.time
  }
  seen.hits = g.hits
  return g.time - seen.at
}

// An arm from the shoulder, by the elbow, to a hand; points in the figure's own pixels.
function arm(c, [skin, sleeve, long], h, shoulder, elbow, hand) {
  c.lineCap = c.lineJoin = 'round'
  const run = (from, to, color, width) => {
    c.strokeStyle = color
    c.lineWidth = width * h
    c.beginPath()
    c.moveTo(...from)
    c.lineTo(...to)
    c.stroke()
  }
  run(shoulder, elbow, '#14100e', 0.075)
  run(elbow, hand, '#14100e', 0.06)
  run(shoulder, elbow, sleeve, 0.055)
  run(elbow, hand, long ? sleeve : skin, 0.04)
  c.fillStyle = skin
  c.strokeStyle = '#14100e'
  c.lineWidth = 0.008 * h
  c.beginPath()
  c.ellipse(hand[0], hand[1], 0.022 * h, 0.034 * h, 0.35 * Math.sign(hand[0] - elbow[0]), 0, Math.PI * 2)
  c.fill()
  c.stroke()
}

export function drawGossipers(b, m, g, p, tx) {
  heads = []
  const gossip = g.level.gossip
  if (!gossip) return
  const { c, oval, radial, box } = b
  const { x, tall } = him(m, g, p)
  const floor = m.Y(0) - BACK * tall
  const at = spots(m, g, tx, x, tall, floor)
  const busy = !!snakeState(g.level, g.time)
  const hearing = !!overhear(g.level, g.time)
  const start = busy ? 9 : startled(g)
  const t = g.motion ? g.time : 0
  const n = at.length
  for (let i = 0; i < n; i++) {
    const who = gossip.who[i]
    const own = personSheet(who)
    if (!own) continue
    const h = SIZE * tall
    const k = h / personSize(own.atlas, own.img).top
    const speaking = !busy && g.whisper && g.talk < g.whisper.until && g.whisper.by % n === i
    // Heads together: each half faces the other. Now and then all look round at him, who is to their left.
    const side = i < (n - 1) / 2 ? 1 : -1
    const glance = hearing || (g.time + 1.7) % 4.6 > 3.3
    const jumping = start < 0.55
    let face = jumping ? 1 : glance ? -1 : side
    if (at[n - 1] < x) face = jumping || glance ? 1 : side // behind him, he is to their right
    let lean = 0.09 * (i - (n - 1) / 2 < 0 ? 1 : i - (n - 1) / 2 > 0 ? -1 : 0) + (g.motion ? 0.03 * Math.sin(t * 2.3 + i * 2) : 0)
    let name = speaking ? (g.motion ? mouthFrame(g.whisper.text, g.talk - g.whisper.started) : 'talk-small')
      : g.motion && blinking(g.time, who) ? 'talk-blink' : 'talk-rest'
    if (jumping) {
      name = 'talk-oh'
      lean = -0.05
    }
    // While the snake is in: a step apart, heads down over their phones.
    if (busy) {
      face = side
      lean = 0.09 * side
    }
    const hop = jumping && g.motion ? Math.sin((start / 0.55) * Math.PI) * 0.1 * tall : 0
    const y = floor - 0.015 * tall * (i % 2)
    oval(at[i], y, 0.14 * tall, 0.025 * tall, radial(at[i], y, 0, at[i], y, 0.14 * tall, 'rgba(6,8,12,0.6)', 'rgba(6,8,12,0)'))
    c.save()
    c.translate(at[i], y - hop)
    c.rotate(lean)
    drawPerson(c, g, 'gossip' + i, own, name, 0, 0, k, { mirror: face < 0, tone: SHADE })
    const colors = ARMS[who]
    if (colors && busy) {
      arm(c, colors, h, [0.02 * h * face, -0.76 * h], [0.04 * h * face, -0.61 * h], [0.13 * h * face, -0.66 * h])
      box(0.13 * h * face - 0.035 * h, -0.75 * h, 0.07 * h, 0.11 * h, 0.012 * h, '#10151c', '#000', 1)
      box(0.13 * h * face - 0.026 * h, -0.74 * h, 0.052 * h, 0.085 * h, 0.006 * h, '#9fe6ff')
      oval(0.11 * h * face, -0.82 * h, 0.09 * h, 0.09 * h, radial(0.11 * h * face, -0.82 * h, 0, 0.11 * h * face, -0.82 * h, 0.09 * h, 'rgba(150,225,255,0.4)', 'rgba(150,225,255,0)'))
    } else if (colors && speaking) {
      // A hand beside the mouth: not for his ears.
      arm(c, colors, h, [0.02 * h * face, -0.74 * h], [0.16 * h * face, -0.68 * h], [0.095 * h * face, -(who === 2 ? 0.815 : 0.845) * h])
    } else if (colors && jumping) {
      arm(c, colors, h, [0.02 * h * face, -0.76 * h], [0.15 * h * face, -0.8 * h], [0.17 * h * face, -0.96 * h])
    }
    c.restore()
    heads[i] = { x: at[i], y: y - hop - h }
  }
}

const FONT = '"Be Vietnam Pro", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "Noto Sans SC", sans-serif'
const meets = (x, y, w, h, boxes) => boxes.find(([l, t, r, bottom]) => x < r && x + w > l && y < bottom && y + h > t)
// A bubble with its tail down to (ax, ay), clear of every box in `taken`; where nothing is free above, below
// `under`. Returns its box, or null when there is no room at all.
function bubble(b, m, text, ax, ay, under, ceiling, taken, { size, fill, ink, alpha = 1 }) {
  const { c } = b
  c.save()
  c.globalAlpha = alpha
  c.font = `700 ${size}px ${FONT}`
  const measure = (s) => c.measureText(s).width
  const rows = wrapSpeech(text, Math.min(150, m.w * 0.44), measure)
  const bw = Math.ceil(Math.max(...rows.map(measure))) + 12
  const bh = rows.length * (size + 2) + 7
  let best = null
  for (const shift of [0.5, 0.2, 0.8, 0, 1, -0.3, 1.3]) {
    const x = Math.round(clamp(ax - bw * shift, 4, m.w - bw - 4))
    let y = Math.round(ay - bh - 8)
    for (let box, pass = 0; pass < 4 && (box = meets(x, y, bw, bh + 6, taken)); pass++) y = Math.round(box[1] - bh - 8)
    let below = false
    if (y < ceiling) {
      below = true
      y = Math.round(Math.max(ceiling, under))
      for (let box, pass = 0; pass < 4 && (box = meets(x, y, bw, bh, taken)); pass++) y = Math.round(box[3] + 4)
    }
    if (meets(x, y, bw, bh, taken)) continue
    const cost = Math.abs(x + bw / 2 - ax) + Math.abs(ay - bh - 8 - y) + (below ? 200 : 0)
    if (!best || cost < best.cost) best = { x, y, cost }
  }
  if (!best) {
    c.restore()
    return null
  }
  const { x, y } = best
  b.box(x, y, bw, bh, 7, fill, ink, 1.2)
  if (y + bh < ay) {
    const tail = clamp(ax, x + 8, x + bw - 8)
    c.beginPath()
    c.moveTo(tail - 3, y + bh - 0.5)
    c.lineTo(clamp(ax, tail - 9, tail + 9), Math.min(y + bh + 7, ay))
    c.lineTo(tail + 4, y + bh - 0.5)
    c.fillStyle = fill
    c.fill()
    c.stroke()
  }
  c.fillStyle = '#1c2a32'
  c.textBaseline = 'middle'
  rows.forEach((row, i) => c.fillText(row, x + 6, y + 4.5 + size / 2 + i * (size + 2)))
  c.restore()
  return [x, y, x + bw, y + bh + 6]
}
// A whisper: smaller and fainter than anything he or a boss says.
export function drawWhisper(b, m, g, ceiling, taken) {
  const w = g.whisper
  const at = w && heads[w.by % heads.length]
  if (!at || g.talk >= w.until || g.ended || g.cleared) return null
  const size = m.w < 700 || m.h < 500 ? 10.5 : 12
  const alpha = clamp(Math.min((g.talk - w.started) / 0.2, (w.until - g.talk) / 0.3), 0, 1) * 0.96
  return bubble(b, m, w.text, at.x, at.y, at.y + 0.45 * m.u, ceiling, taken,
    { size, fill: '#e9eef0', ink: '#43525a', alpha })
}
// What the snake says at his ear.
export function drawSnakeLine(b, m, g, ceiling, taken) {
  const line = g.snakeLine
  if (!line || g.talk >= line.until || g.ended || g.cleared || !snakeHead) return null
  const [x, y] = snakeHead
  return bubble(b, m, line.text, x, y, y + 0.6 * m.u, ceiling, taken,
    { size: m.w < 700 || m.h < 500 ? 13 : 15, fill: '#fff3c4', ink: '#10242c' })
}

// His ears are up: two zigzags over his head, small in the warning, full while he cannot help listening.
export function drawPerk(b, m, g, x, y) {
  const heard = overhear(g.level, g.time)
  if (!heard || g.cleared) return
  const { c } = b
  const u = m.u * (heard.phase === 'warn' ? 0.8 : 1) * (g.motion ? 1 + 0.12 * Math.sin(g.time * 22) : 1)
  c.save()
  c.lineJoin = c.lineCap = 'round'
  for (const side of [-1, 1]) {
    const points = [[0.2, 0.02], [0.3, -0.1], [0.27, -0.14], [0.38, -0.27]]
    for (const [color, width] of [['#1f1210', 5], ['#ffd23f', 2.5]]) {
      c.strokeStyle = color
      c.lineWidth = width
      c.beginPath()
      points.forEach(([dx, dy], i) => c[i ? 'lineTo' : 'moveTo'](x + side * dx * u, y + dy * u))
      c.stroke()
    }
  }
  c.restore()
}

// ---- The snake ------------------------------------------------------------------------------------
// snake-peek.webp: 1.42 x 0.5 m, a horizontal neck and head looking right, tongue out. Only the part from
// `cut` on is used, behind it a neck in the same scales is drawn to the left edge. In picture fractions:
const PEEK = { headX: 0.775, headY: 0.4, ratio: 0.352, cut: 0.62, neckY: 0.5, neck: 0.085 }
function tongue(c, x, y, length, t) {
  const flick = Math.max(0, Math.sin(t * 17))
  if (!flick) return
  c.strokeStyle = '#c4243c'
  c.lineWidth = Math.max(1.5, length * 0.09)
  c.lineCap = 'round'
  const end = x + length * flick
  c.beginPath()
  c.moveTo(x, y)
  c.quadraticCurveTo((x + end) / 2, y + length * 0.18, end, y)
  c.moveTo(end, y)
  c.lineTo(end + length * 0.3 * flick, y - length * 0.18)
  c.moveTo(end, y)
  c.lineTo(end + length * 0.3 * flick, y + length * 0.16)
  c.stroke()
}
// The hood, spread behind the head.
function hood(b, x, y, r, open) {
  const { c } = b
  c.save()
  c.beginPath()
  c.moveTo(x + 0.2 * r, y - 0.5 * r)
  c.bezierCurveTo(x - 0.4 * r, y - (0.5 + 1.3 * open) * r, x - 1.5 * r, y - (0.4 + 1.1 * open) * r, x - 1.9 * r, y)
  c.bezierCurveTo(x - 1.5 * r, y + (0.4 + 1.1 * open) * r, x - 0.4 * r, y + (0.5 + 1.3 * open) * r, x + 0.2 * r, y + 0.5 * r)
  c.closePath()
  c.fillStyle = b.radial(x - 0.6 * r, y, 0, x - 0.6 * r, y, 1.6 * r, '#c9b36a', '#4a3f1c')
  c.fill()
  c.strokeStyle = '#231d0a'
  c.lineWidth = 2
  c.stroke()
  for (const side of [-1, 1]) b.oval(x - 0.75 * r, y + side * 0.65 * r * open, 0.2 * r, 0.24 * r * open, '#2a2210', 0, '#e7d9a0', 2)
  c.restore()
}
// The neck along a curve: dark edge, olive back, pale belly, rows of scales.
function neck(c, points, width) {
  const at = (k) => [0, 1].map((i) => (1 - k) ** 3 * points[0][i] + 3 * (1 - k) ** 2 * k * points[1][i] +
    3 * (1 - k) * k * k * points[2][i] + k ** 3 * points[3][i])
  const path = () => {
    c.beginPath()
    c.moveTo(...points[0])
    c.bezierCurveTo(...points[1], ...points[2], ...points[3])
  }
  c.save()
  c.lineCap = 'round'
  for (const [color, w] of [['#231d0a', 1.14], ['#6d5a26', 1]]) {
    c.strokeStyle = color
    c.lineWidth = w * width
    path()
    c.stroke()
  }
  const steps = 26
  for (let i = 0; i <= steps; i++) {
    const [x, y] = at(i / steps), [nx, ny] = at(Math.min(1, i / steps + 0.02)), [px, py] = at(Math.max(0, i / steps - 0.02))
    c.save()
    c.translate(x, y)
    c.rotate(Math.atan2(ny - py, nx - px))
    c.strokeStyle = '#c9b36a'
    c.lineWidth = 0.34 * width
    c.beginPath()
    c.moveTo(-0.14 * width, 0.28 * width)
    c.lineTo(0.14 * width, 0.28 * width)
    c.stroke()
    c.strokeStyle = '#3d3212'
    c.lineWidth = 0.05 * width
    for (const [dx, dy] of [[0, -0.28], [0.14, -0.06]]) {
      c.beginPath()
      c.arc((dx - 0.1) * width, dy * width, 0.16 * width, -1.1, 1.1)
      c.stroke()
    }
    c.restore()
  }
  c.restore()
}
// The head until the picture is here.
function drawnHead(b, x, y, width) {
  const { c, oval } = b
  const r = width * 0.075
  oval(x, y, 1.7 * r, 1.05 * r, '#7a662c', 0.08, '#231d0a', 2)
  oval(x + 0.5 * r, y - 0.35 * r, 0.42 * r, 0.36 * r, '#ffb020', 0, '#231d0a', 1.5)
  oval(x + 0.55 * r, y - 0.35 * r, 0.09 * r, 0.3 * r, '#120d04')
  c.strokeStyle = '#231d0a'
  c.lineWidth = 1.5
  c.beginPath()
  c.moveTo(x + 1.65 * r, y + 0.2 * r)
  c.quadraticCurveTo(x + 0.6 * r, y + 0.65 * r, x - 0.3 * r, y + 0.3 * r)
  c.stroke()
}
// Top of his head last frame, for the bubble.
let snakeHead = null
export function drawSnake(b, m, g, p) {
  snakeHead = null
  const state = snakeState(g.level, g.time)
  if (!state) return
  const { c } = b
  const { x, foot, tall } = him(m, g, p)
  const t = g.motion ? g.time : 0
  const { phase, k } = state
  // The stickman's head.
  const face = { x: x + (p.head[0] * m.u) / 100, y: foot + (p.head[1] * m.u) / 100, r: (27 * p.headScale * m.u) / 100 }
  if (phase === 'tongue') return tongue(c, 0, face.y - 0.4 * tall, 0.22 * tall, t)
  const W = 1.5 * Math.min(Math.max(x + 0.2 * tall, 0.6 * tall) / PEEK.headX, 1.5 * tall)
  // Beside his ear, the tongue all but touching; with the hood open, over his head.
  const ear = { x: face.x - face.r - 0.11 * W, y: face.y }
  const above = { x: face.x - 0.06 * W, y: face.y - face.r - 0.17 * W }
  const rise = phase === 'hood' ? ease(Math.min(1, state.into / 0.35)) : phase === 'back' ? 1 : 0
  let hx = ear.x + (above.x - ear.x) * rise, hy = ear.y + (above.y - ear.y) * rise
  // In from the upper left, and out the same way.
  const out = phase === 'slide' ? 1 - ease(k) : phase === 'back' ? ease(k) : 0
  hx -= out * (hx + 0.35 * W)
  hy -= out * 0.8 * tall
  hy += out ? 0 : Math.sin(t * 3.2) * 0.02 * tall
  const img = picture('snake-peek')
  const h = W * PEEK.ratio
  const joint = img ? [hx - (PEEK.headX - PEEK.cut) * W, hy + (PEEK.neckY - PEEK.headY) * h] : [hx - 0.09 * W, hy]
  const from = [-0.12 * W, face.y - 0.95 * tall]
  neck(c, [from, [joint[0] + 0.3 * W, from[1] + 0.1 * tall], [joint[0] - 0.3 * W, joint[1]], joint], PEEK.neck * W)
  if (phase === 'hood') hood(b, hx, hy, 0.13 * W, g.motion ? Math.min(1, state.into / 0.25, state.left / 0.3) : 1)
  if (img) {
    const sw = img.naturalWidth, sh = img.naturalHeight
    c.drawImage(img, PEEK.cut * sw, 0, (1 - PEEK.cut) * sw, sh, joint[0], hy - PEEK.headY * h, (1 - PEEK.cut) * W, h)
  } else {
    drawnHead(b, hx, hy, W)
    tongue(c, hx + 0.125 * W, hy + 0.015 * W, 0.1 * W, t)
  }
  snakeHead = [hx, hy - (phase === 'hood' ? 0.24 : 0.09) * W]
}
