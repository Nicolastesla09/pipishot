// The fixtures. Each has two layers, the part behind the stream and the part in front of it: rendered
// pictures (tools/fixtures.py), with a stand-in drawn here from the same profile.
import { fixtureOf } from './fixtures.js'
import { picture, fixtureLayers } from './scenes.js'

const PX = 240 // canvas pixels per world unit

// Outside: light, mid, dark, outline. Inside: far wall, deep.
const TONES = {
  porcelain: ['#ffffff', '#dfe7ea', '#9aabb3', '#4a5b64', '#c9d6da', '#8fa3ac'],
  steel: ['#f2f6f8', '#aeb8bf', '#626d75', '#333b41', '#97a3aa', '#59646c'],
  glass: ['#d9fbff', '#7fcfe0', '#2f7f98', '#1d4c5e', '#6fbfd4', '#2b6f8a'],
  brass: ['#ffe9a6', '#d09a3c', '#7c5116', '#4a2f0b', '#9a6a1f', '#4c300c'],
  ice: ['#ffffff', '#bfe6f6', '#6fa9cc', '#3d7298', '#a5d6ee', '#5f9cc4'],
  rubber: ['#6a6d72', '#35383d', '#17191c', '#0b0c0e', '#2a2d31', '#0e1012'],
  straw: ['#fbe58a', '#d9ae41', '#96701f', '#5d430f', '#b08a2c', '#6e5115'],
  stone: ['#c9c5bb', '#8f8b82', '#57544d', '#2f2d29', '#6f6b63', '#38362f'],
  bark: ['#a98460', '#73523a', '#44301f', '#261a10', '#5a3f2a', '#241709'],
  iron: ['#8d9399', '#474c52', '#1e2125', '#0d0e10', '#33373c', '#101214'],
  urinal: ['#ffffff', '#e6edf1', '#a5b5be', '#475760', '#cfdbe0', '#8fa2ad'],
}

// The lips of the opening, seen a little from above: the far edge bulges one way, the near edge the other.
export function rims(f, depth) {
  const [[x0, y0], [x1, y1]] = f.mouth
  const len = Math.hypot(x1 - x0, y1 - y0) || 1
  let px = -(y1 - y0) / len,
    py = (x1 - x0) / len
  const mx = (x0 + x1) / 2,
    my = (y0 + y1) / 2
  if (px * (f.sump[0] - mx) + py * (f.sump[1] - my) < 0) {
    px = -px
    py = -py
  }
  return { near: [mx + px * depth * 2, my + py * depth * 2], far: [mx - px * depth * 2, my - py * depth * 2] }
}
// How far the near lip dips. The pots with liquid in them keep it small so the level shows.
const DIP = { trough: 0.035, well: 0.05, cauldron: 0.06, tyre: 0.06, waterfall: 0.05, eggurinal: 0.055, tallurinal: 0.05, hoodurinal: 0.055 }

function paint(f) {
  const { x0, y0, x1, y1 } = f.sprite
  const w = Math.ceil((x1 - x0) * PX),
    h = Math.ceil((y1 - y0) * PX)
  const X = (x) => (x - x0) * PX,
    Y = (y) => (y1 - y) * PX
  const tone = TONES[f.material]
  const depth = DIP[f.id] ?? 0.09
  const { near, far } = rims(f, depth)
  const [m0, m1] = f.mouth
  // The waterfall's near wall is only its gutter: the glass above it stays in full view.
  const gutter = f.id === 'waterfall'
  const lipEnd = gutter ? f.inner[3] : m1
  const nearLip = gutter ? [(m0[0] + lipEnd[0]) / 2, 0.66] : near
  const layer = () => {
    const el = document.createElement('canvas')
    el.width = w
    el.height = h
    const c = el.getContext('2d')
    c.lineJoin = c.lineCap = 'round'
    return [el, c]
  }
  const to = (c, pts, first) => pts.forEach(([x, y], i) => (first && !i ? c.moveTo(X(x), Y(y)) : c.lineTo(X(x), Y(y))))
  const lip = (c, ctrl, from, end) => c.quadraticCurveTo(X(ctrl[0]), Y(ctrl[1]), X(end[0]), Y(end[1]))
  const linear = (c, ax, ay, bx, by, colors) => {
    const g = c.createLinearGradient(X(ax), Y(ay), X(bx), Y(by))
    colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col))
    return g
  }
  const line = (c, pts, color, width) => {
    c.beginPath()
    to(c, pts, true)
    c.strokeStyle = color
    c.lineWidth = width * PX
    c.stroke()
  }
  const dot = (c, x, y, rx, ry, color, angle = 0) => {
    c.beginPath()
    c.ellipse(X(x), Y(y), rx * PX, ry * PX, angle, 0, Math.PI * 2)
    c.fillStyle = color
    c.fill()
  }
  // A steady scatter for grain, straw and frost.
  let seed = f.id.length * 977
  const rnd = () => (seed = (seed * 48271) % 0x7fffffff) / 0x7fffffff
  const speckle = (c, count, draw) => {
    for (let i = 0; i < count; i++) draw(f.minX + rnd() * (f.maxX - f.minX), rnd() * f.top, rnd())
  }

  // ---- behind the stream: whatever rises above it, then the far side of the inside ----
  const [back, b] = layer()
  if (f.id === 'gargoyle') {
    for (const side of [0.22, 0.54]) {
      b.beginPath()
      to(b, [[side - 0.09, 1.52], [side + 0.1, 1.82], [side + 0.09, 1.5]], true)
      b.fillStyle = tone[1]
      b.fill()
      line(b, [[side - 0.09, 1.52], [side + 0.1, 1.82], [side + 0.09, 1.5]], tone[3], 0.02)
    }
  }
  const inside = () => {
    b.beginPath()
    if (gutter) to(b, [[-0.36, 0.62], [-0.33, 1.2], m1, lipEnd, f.inner[2], f.inner[1]], true)
    else {
      to(b, f.inner, true)
      lip(b, far, m1, m0)
    }
    b.closePath()
  }
  inside()
  b.fillStyle = linear(b, m1[0], f.top, f.sump[0], f.sump[1], [tone[4], tone[5]])
  b.fill()
  // The far lip.
  b.beginPath()
  if (gutter) to(b, [[-0.36, 0.62], [-0.33, 1.2], m1], true)
  else {
    b.moveTo(X(m0[0]), Y(m0[1]))
    lip(b, far, m0, m1)
  }
  b.strokeStyle = tone[3]
  b.lineWidth = 0.04 * PX
  b.stroke()
  b.strokeStyle = tone[1]
  b.lineWidth = 0.02 * PX
  b.stroke()
  b.save()
  inside()
  b.clip()
  if (f.id === 'cornucopia' || f.id === 'gramophone') {
    const [cx, cy] = f.id === 'cornucopia' ? [0.3, 0.72] : [0.42, 0.74]
    for (let r = 0.1; r < 0.8; r += 0.14) {
      b.beginPath()
      b.ellipse(X(cx), Y(cy), r * 0.45 * PX, r * PX, 0.5, 0, Math.PI * 2)
      b.strokeStyle = tone[0] + '55'
      b.lineWidth = 0.018 * PX
      b.stroke()
    }
  } else if (f.id === 'nautilus') {
    const spiral = []
    for (let a = 0; a < Math.PI * 5; a += 0.2) {
      const r = 0.02 + a * 0.032
      spiral.push([0.2 + Math.cos(a) * r, 0.8 + Math.sin(a) * r])
    }
    line(b, spiral, tone[0] + 'aa', 0.022)
  } else if (f.id === 'waterfall') {
    for (let i = 0; i < 22; i++) {
      const x = -0.3 + rnd() * 0.6,
        y = 0.6 + rnd() * 0.6
      line(b, [[x, y], [x, y + 0.08 + rnd() * 0.25]], '#ffffff66', 0.008 + rnd() * 0.01)
    }
  } else if (f.id === 'ice') {
    speckle(b, 30, (x, y, k) => line(b, [[x, y], [x + 0.12 * k, y + 0.07]], '#ffffff88', 0.008))
  } else if (f.id === 'haybale') {
    speckle(b, 260, (x, y, k) => line(b, [[x, y], [x + 0.11 * Math.cos(k * 7), y + 0.05 * Math.sin(k * 7)]], k > 0.5 ? tone[0] : tone[2], 0.008))
  } else if (f.id === 'treetrunk') {
    speckle(b, 40, (x, y, k) => line(b, [[x, y], [x + 0.02 * k, y + 0.16]], tone[2], 0.016))
  } else if (f.material === 'stone') {
    speckle(b, 90, (x, y, k) => dot(b, x, y, 0.012 + 0.02 * k, 0.01 + 0.012 * k, k > 0.5 ? '#ffffff1c' : '#00000033'))
  }
  b.restore()
  line(b, f.inner, tone[3], 0.045)
  line(b, f.inner, tone[0] + 'cc', 0.016)
  if (f.pool) {
    const [[px0, py], [px1]] = f.pool
    const mid = (px0 + px1) / 2
    dot(b, mid, py, (px1 - px0) / 2 - 0.02, 0.055, '#d9a521')
    dot(b, mid, py + 0.006, (px1 - px0) / 2 - 0.07, 0.035, '#f5cc4a')
    dot(b, mid - 0.14, py + 0.014, 0.09, 0.008, '#fff6c8cc')
  }
  if (f.id === 'trough') {
    // The flat back stands clear of the floor of the trough.
    line(b, [[0.33, 0.66], [0.335, 1.1]], '#ffffffaa', 0.02)
    dot(b, f.sump[0], f.sump[1] + 0.02, 0.05, 0.014, '#30373c')
  } else if (f.urinal) {
    dot(b, f.sump[0], f.sump[1] + 0.02, 0.042, 0.016, '#1c242a')
    dot(b, f.sump[0], f.sump[1] + 0.02, 0.026, 0.009, '#090d10')
  }

  // ---- in front of the stream: the near shell of the thing ----
  const [front, c] = layer()
  const shell = () => {
    c.beginPath()
    c.moveTo(X(m0[0]), Y(m0[1]))
    lip(c, nearLip, m0, lipEnd)
    if (gutter) c.lineTo(X(m1[0]), Y(m1[1]))
    to(c, [...f.outer].reverse())
    c.closePath()
  }
  shell()
  c.fillStyle = linear(c, f.minX, f.top, f.maxX, f.top * 0.2, [tone[0], tone[1], tone[1], tone[2]])
  c.fill()
  c.save()
  shell()
  c.clip()
  // Shade toward the floor and a soft light down the front.
  c.fillStyle = linear(c, 0, 0.45, 0, 0, ['#00000000', '#00000055'])
  c.fillRect(0, 0, w, h)
  dot(c, f.minX + (f.maxX - f.minX) * 0.3, m0[1] * 0.72, 0.07, m0[1] * 0.2, '#ffffff33', 0.25)
  if (f.id === 'cornucopia') {
    for (let i = 0; i < 6; i++) line(c, [[-0.34 + i * 0.16, 0.75], [-0.18 + i * 0.16, 0.36]], '#c79b2e99', 0.014)
    line(c, [[f.minX, 0.1], [f.maxX, 0.1]], '#c79b2ecc', 0.035)
  } else if (f.id === 'nautilus') {
    for (let i = 0; i < 6; i++) {
      c.beginPath()
      c.arc(X(0.62), Y(0.86), (0.16 + i * 0.17) * PX, Math.PI * 0.45, Math.PI * 1.15)
      c.strokeStyle = '#b07a6a77'
      c.lineWidth = 0.03 * PX
      c.stroke()
    }
  } else if (f.id === 'trough') {
    for (const y of [0.615, 0.66]) line(c, [[-0.48, y], [0.4, y]], '#ffffff99', 0.012)
    for (const x of [-0.42, -0.14, 0.14, 0.36]) dot(c, x, 0.72, 0.012, 0.012, '#4a555c')
  } else if (f.id === 'waterfall') {
    for (let i = 0; i < 9; i++) line(c, [[-0.34 + i * 0.09, 0.56], [-0.36 + i * 0.09, 0.3]], '#ffffff44', 0.014)
  } else if (f.id === 'gramophone') {
    c.fillStyle = linear(c, 0, 0.37, 0, 0, ['#8a5a2f', '#4a2b13'])
    c.fillRect(X(-0.06), Y(0.37), 0.8 * PX, 0.37 * PX)
    line(c, [[-0.02, 0.3], [0.7, 0.3]], '#e8bd62', 0.018)
    dot(c, 0.34, 0.17, 0.09, 0.09, '#e8bd62')
    dot(c, 0.34, 0.17, 0.03, 0.03, '#3d2410')
    for (const k of [0.1, 0.3, 0.5]) line(c, [[k, 0.66], [k + 0.14, 0.45]], '#fff3c488', 0.012)
  } else if (f.id === 'ice') {
    speckle(c, 16, (x, y, k) => line(c, [[x, y], [x + 0.14 * k - 0.05, y + 0.1 * k + 0.04]], '#ffffffaa', 0.01))
    line(c, [[-0.4, 0.62], [-0.32, 0.2], [-0.05, 0.08]], '#ffffffcc', 0.016)
    line(c, [[0.5, 0.9], [0.42, 0.4]], '#ffffff99', 0.03)
  } else if (f.id === 'tyre') {
    // The oil drum underneath, then the tread of the tyre lying on it.
    c.fillStyle = linear(c, -0.42, 0, 0.42, 0, ['#7d3a22', '#c4623a', '#8a3f23', '#4a1f10'])
    c.fillRect(X(-0.43), Y(0.68), 0.86 * PX, 0.68 * PX)
    for (const y of [0.64, 0.45, 0.22, 0.03]) line(c, [[-0.43, y], [0.43, y]], '#2e120888', 0.03)
    dot(c, -0.1, 0.33, 0.13, 0.08, '#e8c34a')
    c.fillStyle = tone[1]
    c.fillRect(X(-0.62), Y(1), 1.24 * PX, 0.32 * PX)
    for (let x = -0.54; x < 0.58; x += 0.11) line(c, [[x, 0.72], [x + 0.05, 0.84]], tone[3], 0.035)
    line(c, [[-0.55, 0.87], [0.55, 0.87]], '#8a8f9666', 0.012)
  } else if (f.id === 'haybale') {
    speckle(c, 520, (x, y, k) => line(c, [[x, y], [x + 0.12 * Math.cos(k * 1.4 - 0.7), y + 0.06 * Math.sin(k * 9)]], k > 0.6 ? tone[0] : k > 0.3 ? tone[2] : tone[1], 0.008))
    for (const x of [-0.34, 0.34]) line(c, [[x, 0], [x + 0.02, 0.9]], '#b4442e', 0.022)
  } else if (f.id === 'gargoyle') {
    speckle(c, 150, (x, y, k) => dot(c, x, y, 0.01 + 0.022 * k, 0.008 + 0.014 * k, k > 0.5 ? '#ffffff22' : '#00000033'))
    for (const x of [0.16, 0.5]) {
      dot(c, x, 1.36, 0.075, 0.045, tone[3], x < 0.3 ? 0.35 : -0.35)
      dot(c, x, 1.355, 0.026, 0.022, '#ffb02e')
    }
    line(c, [[0.08, 1.48], [0.34, 1.39], [0.6, 1.48]], tone[3], 0.035)
    line(c, [[0.3, 1.34], [0.28, 1.16], [0.4, 1.13]], tone[3], 0.022)
  } else if (f.id === 'well') {
    for (let row = 0; row < 5; row++) {
      const y = row * 0.135
      line(c, [[-0.56, y], [0.56, y]], tone[3], 0.014)
      for (let x = -0.55 + (row % 2) * 0.11; x < 0.56; x += 0.22) line(c, [[x, y], [x, y + 0.135]], tone[3], 0.014)
    }
    dot(c, -0.3, 0.2, 0.07, 0.03, '#5f8f4588')
  } else if (f.id === 'treetrunk') {
    speckle(c, 90, (x, y, k) => line(c, [[x, y], [x + 0.03 * (k - 0.5), y + 0.08 + 0.12 * k]], k > 0.55 ? tone[0] : tone[3], 0.012 + 0.014 * k))
    dot(c, 0.26, 0.3, 0.08, 0.1, tone[3])
    dot(c, 0.26, 0.3, 0.045, 0.06, tone[2])
  } else if (f.id === 'cauldron') {
    for (const y of [0.74, 0.34]) line(c, [[-0.62, y], [0.62, y]], tone[0] + '99', 0.028)
    for (let x = -0.46; x < 0.5; x += 0.23) dot(c, x, 0.74, 0.016, 0.016, tone[3])
  }
  c.restore()
  shell()
  c.strokeStyle = tone[3]
  c.lineWidth = 0.026 * PX
  c.stroke()
  // The near lip catches the light.
  c.beginPath()
  c.moveTo(X(m0[0]), Y(m0[1]))
  lip(c, nearLip, m0, lipEnd)
  c.strokeStyle = tone[3]
  c.lineWidth = 0.05 * PX
  c.stroke()
  c.strokeStyle = tone[0]
  c.lineWidth = 0.022 * PX
  c.stroke()
  if (f.id === 'treetrunk') {
    for (const [x, y, k] of [[0.5, 1.8, 0.11], [0.62, 1.7, 0.085], [-0.16, 1.73, 0.08], [0.14, 1.88, 0.07]])
      dot(c, x, y, k, k * 0.6, k > 0.09 ? '#4f8a35' : '#6fae45', -0.4)
  } else if (f.id === 'gargoyle') {
    for (const x of [-0.27, -0.12]) {
      c.beginPath()
      to(c, [[x - 0.035, 1.32 + x * 0.06], [x, 1.19], [x + 0.035, 1.33]], true)
      c.fillStyle = '#e8e2d0'
      c.fill()
    }
  }
  return { back, front }
}

const drawn = new Map()
// The two layers of a fixture over its sprite box; `front` goes over the stream. The rendered pictures
// once both are in, until then (or without them) both drawn here: never one of each.
export function fixtureSprite(id) {
  const [back, front] = fixtureLayers(id).map(picture)
  if (back && front) return { back, front }
  let layers = drawn.get(id)
  if (!layers) {
    const f = fixtureOf(id)
    if (!f || typeof document === 'undefined') return null
    drawn.set(id, (layers = paint(f)))
  }
  return layers
}
