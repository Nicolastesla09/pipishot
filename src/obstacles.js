// Moving / springy obstacle artwork: a swinging industrial lamp, a spinning steel fan, a frosted
// glass sliding panel and a circus trampoline. The look follows bumpers.js (layered gradients,
// no blur filters). Every part is painted once into an offscreen canvas (see stamp) and then
// only transformed each frame: the swing/spin uses the exact world->screen affine map, so what
// is drawn is the same geometry that predict() collides with, even in squashed portrait scale.
import { pendulumPose, fanAngle, sliderOffset, PENDULUM_BOB, FAN_HUB, SLIDER_THICK } from './physics.js'
import { contact, prng, stamp } from './paint.js'

const PAL_STEEL = {
  rod: ['#3e4a4d', '#e3ebea', '#8a9798', '#364143'],
  steel: ['#7e8b8d', '#eef3f2', '#aab6b6', '#f7faf9', '#8a9798'],
  shade: ['#d6e1e3', '#8fa3a8', '#4d6066', '#222d32'],
  rim: ['#6e4f13', '#f5d27a', '#c7962b', '#fbe7a4', '#6a4a10'],
  rimLine: '#3b2907',
  bulb: ['#ffffff', '#ffeaa3', '#f1b73a'],
  bulbLine: '#a97a1c',
  motor: ['#9aa7a8', '#4c595c', '#1b2326'],
  cap: ['#ffffff', '#b9c4c6', '#4f5c5f'],
  blade: ['#f2f7f7', '#c3cfd1', '#7b898c', '#3b4649'],
  tip: '#e8b51c',
  disc: 'rgba(205,225,230,0.13)',
  panel: ['#f4fcfc', '#cfe8ea', '#9cc4cb', '#7fb0ba'],
  panelLine: '#1f4a55',
  rail: ['#f4f8f8', '#a5b2b3', '#58676a'],
}
// Every room material re-skins the three moving obstacles: lamp shade, fan paddles, sliding panel.
const PALS = {
  tile: PAL_STEEL,
  metal: PAL_STEEL,
  wood: {
    ...PAL_STEEL,
    rod: ['#4a2f16', '#c99358', '#8a5b2e', '#3a2210'],
    steel: ['#6a4a26', '#e0b277', '#a8733c', '#ecc088', '#6a4a26'],
    shade: ['#e0b074', '#b47d46', '#7a4f27', '#3a2210'],
    rimLine: '#2a1a0a',
    blade: ['#e6bd83', '#c4915a', '#94693a', '#5c3c1c'],
    tip: '#3a2210',
    disc: 'rgba(210,170,110,0.14)',
    panel: ['#e0b074', '#c4915a', '#a8733c', '#7a4f27'],
    panelLine: '#2a1a0a',
    rail: ['#c99358', '#8a5b2e', '#563819'],
  },
  ice: {
    ...PAL_STEEL,
    rod: ['#4f98c2', '#f4fdff', '#a9dcf0', '#3a80b0'],
    steel: ['#74b8dc', '#ffffff', '#bfe8f7', '#ffffff', '#74b8dc'],
    shade: ['#f2fcff', '#bfe8f7', '#7fc0e6', '#3a80b0'],
    rim: ['#3a80b0', '#e8f8ff', '#a9dcf0', '#ffffff', '#3a80b0'],
    rimLine: '#1f5a80',
    bulb: ['#ffffff', '#d6f6ff', '#7fd0f2'],
    bulbLine: '#3a80b0',
    motor: ['#d7f1fb', '#7fc0e6', '#2c6a94'],
    cap: ['#ffffff', '#cdeefa', '#6fb4d8'],
    blade: ['#ffffff', '#cdeefa', '#8cd0ee', '#4f98c2'],
    tip: '#2c6a94',
    disc: 'rgba(200,240,255,0.2)',
    panel: ['#ffffff', '#d7f1fb', '#a6d8ee', '#74b8dc'],
    panelLine: '#2c6a94',
    rail: ['#ffffff', '#a9dcf0', '#5693b6'],
  },
  sandstone: {
    ...PAL_STEEL,
    rod: ['#745a2c', '#e2c690', '#a98042', '#4a3818'],
    steel: ['#8a6a38', '#efd9aa', '#bd9a60', '#f4e1b8', '#8a6a38'],
    shade: ['#ecd3a0', '#cfae74', '#a68248', '#6a5128'],
    rim: ['#6a4a10', '#d8a84a', '#98692c', '#e8c070', '#6a4a10'],
    blade: ['#f0dcae', '#d6b57c', '#ad8a50', '#745a2c'],
    tip: '#7a3a1c',
    disc: 'rgba(230,200,140,0.15)',
    panel: ['#ecd3a0', '#cfae74', '#b8955a', '#8a6a38'],
    panelLine: '#4a3818',
    rail: ['#dcbc84', '#a98042', '#6e5424'],
  },
  basalt: {
    ...PAL_STEEL,
    rod: ['#201e24', '#8a868e', '#46434a', '#120f12'],
    steel: ['#403d46', '#8a868e', '#605c66', '#9a909c', '#403d46'],
    shade: ['#8a868e', '#605c66', '#3a373f', '#161216'],
    rim: ['#5a2614', '#ff8a3a', '#c4501a', '#ffb070', '#5a2614'],
    rimLine: '#1a0a04',
    bulb: ['#fff1c8', '#ff9a4a', '#d4440e'],
    bulbLine: '#7a2a0c',
    motor: ['#605c66', '#3a373f', '#120f12'],
    cap: ['#8a868e', '#4a474f', '#201e24'],
    blade: ['#6e6a70', '#4a474f', '#2e2c33', '#161216'],
    tip: '#ff6a1a',
    disc: 'rgba(120,110,120,0.16)',
    panel: ['#6e6a70', '#4a474f', '#2e2c33', '#1a161a'],
    panelLine: '#0c0a0d',
    rail: ['#7c7880', '#46434a', '#201e24'],
  },
  mossy: {
    ...PAL_STEEL,
    rod: ['#3c4630', '#b9c6a6', '#6c7a5c', '#223a1a'],
    steel: ['#566448', '#c6d0b4', '#8a9a76', '#cbd8b8', '#566448'],
    shade: ['#b8c2a6', '#8c9a7a', '#5f6c4e', '#2c3622'],
    rim: ['#2e5026', '#7fb85a', '#46703a', '#a8d884', '#2e5026'],
    rimLine: '#16280f',
    blade: ['#aab59a', '#7e8c6e', '#566448', '#2c3622'],
    tip: '#4f9a46',
    disc: 'rgba(150,190,120,0.15)',
    panel: ['#b8c2a6', '#8c9a7a', '#6c7a5c', '#4a5a3c'],
    panelLine: '#2c3622',
    rail: ['#aab59a', '#6c7a5c', '#3c4630'],
  },
  neon: {
    ...PAL_STEEL,
    rod: ['#13152c', '#6068a0', '#2c3158', '#080a1a'],
    steel: ['#2c3260', '#8ea0ff', '#444b82', '#b0bcff', '#2c3260'],
    shade: ['#6068a0', '#343a6a', '#1f2344', '#0a0c1e'],
    rim: ['#7a1a8a', '#ff9af6', '#ff3df0', '#ffd0fb', '#7a1a8a'],
    rimLine: '#35f0ff',
    bulb: ['#ffffff', '#ffb0f8', '#ff3df0'],
    bulbLine: '#ff3df0',
    motor: ['#444b82', '#252a52', '#080a1a'],
    cap: ['#8ea0ff', '#343a6a', '#0a0c20'],
    blade: ['#4a5088', '#343a6a', '#222648', '#0c0e24'],
    tip: '#35f0ff',
    disc: 'rgba(80,220,255,0.12)',
    panel: ['#8ef2ff', '#4ab8e0', '#343a6a', '#222648'],
    panelLine: '#35f0ff',
    rail: ['#6068a0', '#343a6a', '#13152c'],
  },
  circus: {
    ...PAL_STEEL,
    rod: ['#7a1c20', '#fff6e6', '#d1313a', '#5a0e12'],
    steel: ['#a8841e', '#fff0b0', '#e0b42e', '#ffe48a', '#a8841e'],
    shade: ['#ff8a8e', '#ee5e5e', '#d1313a', '#741018'],
    rim: ['#a8841e', '#ffe48a', '#e0b42e', '#fff0b0', '#a8841e'],
    rimLine: '#5a4208',
    motor: ['#ff8a8e', '#d1313a', '#5a0e12'],
    cap: ['#fff6e6', '#f1dfc0', '#d1313a'],
    blade: ['#ffffff', '#fff6e6', '#ee5e5e', '#9a1c24'],
    tip: '#2a52be',
    disc: 'rgba(255,200,200,0.14)',
    panel: ['#fff6e6', '#f1dfc0', '#ee9a9a', '#d1313a'],
    panelLine: '#5a0e12',
    rail: ['#fff6e6', '#d1313a', '#741018'],
  },
}
// The old places (rooms 55-68) have no lamps, electric fans, glass or springs: the same shapes are made of
// wood, bamboo, hide or iron, hung on rope.
const rustic = (body, edge, rope = ['#4a3418', '#c9a868']) => ({
  ...PAL_STEEL, old: true, rope, edge,
  rod: ['#4a2f16', '#c99358', '#8a5b2e', '#3a2210'],
  steel: [body[2], body[0], body[1], body[0], body[2]],
  shade: body, blade: body, panel: body,
  motor: [body[0], body[2], body[3]],
  cap: [body[0], body[1], body[3]],
  rail: [body[0], body[1], body[3]],
  panelLine: edge,
  disc: 'rgba(190,150,100,0.1)',
})
const WOODEN = rustic(['#d6a468', '#ab7a42', '#7c5128', '#4a2c12'], '#241506')
const OLD_PALS = {
  'old-bamboo': rustic(['#e6d283', '#bda452', '#8a7632', '#4e4114'], '#2e2608'),
  'old-hide': rustic(['#c59a72', '#9a6e4a', '#6e492e', '#3f2816'], '#1e1006', ['#5a4a32', '#e0d2ae']),
  'old-iron': rustic(['#8d8a90', '#5e5b62', '#3e3c43', '#1e1c22'], '#0a090c'),
}
let P = PAL_STEEL

// A twisted rope from y0 to y1, `rw` thick.
function cord(c, y0, y1, rw) {
  c.fillStyle = P.rope[0]
  c.fillRect(-rw / 2, y0, rw, y1 - y0)
  c.fillStyle = P.rope[1]
  for (let y = y0; y < y1; y += rw * 1.6) c.fillRect(-rw / 2, y, rw, Math.min(rw * 0.7, y1 - y))
}
// Grain lines along a part, and the dark lines that show it is several boards.
function grain(c, x, y, w, h, n, upright = false) {
  c.strokeStyle = P.edge
  c.lineWidth = 1
  c.globalAlpha = 0.45
  for (let i = 1; i < n; i++) {
    c.beginPath()
    if (upright) {
      c.moveTo(x + (w * i) / n, y)
      c.lineTo(x + (w * i) / n, y + h)
    } else {
      c.moveTo(x, y + (h * i) / n)
      c.lineTo(x + w, y + (h * i) / n)
    }
    c.stroke()
  }
  c.globalAlpha = 1
}

const parts = new WeakMap()
function partsOf(bm) {
  let p = parts.get(bm)
  if (!p) parts.set(bm, (p = { a: {}, b: {}, c: {}, d: {}, e: {} }))
  return p
}
const q = (n) => Math.round(n / 3) * 3

// Draw `build` rotated into the world frame (e1 = sprite +x, e2 = sprite +y, both unit world
// vectors with y up) at screen point (px, py). Sprites are built isotropic at `ru` px per metre.
function framed(c, owner, sig, px, py, e1x, e1y, e2x, e2y, ru, sx, sy, dpr, build, rev = 0) {
  c.save()
  c.translate(px, py)
  c.transform((sx * e1x) / ru, (-sy * e1y) / ru, (sx * e2x) / ru, (-sy * e2y) / ru, 0, 0)
  stamp(c, owner, sig, rev, 0, 0, dpr, ru, ru, build)
  c.restore()
}


// ---------------------------------------------------------------- pendulum
function mountArt(reach, ru) {
  const rw = Math.max(3, ru * 0.045)
  return {
    x: -ru * 0.2,
    y: -reach,
    w: ru * 0.4,
    h: reach + ru * 0.08,
    draw(b) {
      const { c, linear, box, oval, radial } = b
      if (P.old) {
        cord(c, -reach, 0, rw)
        box(-ru * 0.13, -ru * 0.07, ru * 0.26, ru * 0.08, 3, linear(0, -ru * 0.07, 0, ru * 0.01, ...P.shade), P.edge, 1)
        return
      }
      c.fillStyle = linear(-rw, 0, rw, 0, ...P.rod)
      c.fillRect(-rw / 2, -reach, rw, reach)
      box(-ru * 0.13, -ru * 0.07, ru * 0.26, ru * 0.05, 2, linear(-ru * 0.13, 0, ru * 0.13, 0, ...P.steel), '#2b3638', 1)
      box(-ru * 0.065, -ru * 0.025, ru * 0.13, ru * 0.045, 2, linear(-ru * 0.065, 0, ru * 0.065, 0, '#5d6a6b', '#cbd5d4', '#566264'), '#232d2f', 1)
      oval(0, ru * 0.02, ru * 0.034, ru * 0.034, radial(-ru * 0.01, ru * 0.01, 0, 0, ru * 0.02, ru * 0.04, '#fff', '#8d9a9a', '#364143'), 0, '#1d2527', 1)
    },
  }
}
function lampArt(bm, ru) {
  const L = bm.length * ru
  const W = (bm.bob ?? PENDULUM_BOB) * ru
  const H = Math.min(W * 0.56, L * 0.4)
  const cw = Math.max(2.6, ru * 0.034)
  return {
    x: -W / 2 - ru * 0.35,
    y: -ru * 0.02,
    w: W + ru * 0.7,
    h: L + ru * 0.42,
    draw(b) {
      const { c, linear, box, oval, radial } = b
      // Chain: alternating face-on and edge-on links.
      const step = ru * 0.082
      const chainEnd = L - H - ru * 0.025
      let i = 0
      if (P.old) cord(c, ru * 0.01, chainEnd, cw * 1.3)
      else for (let y = ru * 0.035; y + step * 0.6 < chainEnd; y += step * 0.74, i++) {
        const h = Math.min(step * 1.3, chainEnd - y)
        if (i % 2) {
          box(-cw * 0.42, y, cw * 0.84, h, 1.4, linear(-cw * 0.42, 0, cw * 0.42, 0, '#39454a', '#e6eeee', '#4a575c'), '#1a2224', 0.8)
        } else {
          box(-cw, y, cw * 2, h, cw, null, '#1b2326', cw * 0.86 + 1.4)
          box(-cw, y, cw * 2, h, cw, null, linear(-cw, 0, cw, 0, '#cfd9db', '#7c898d', '#c2cdcf'), cw * 0.86)
        }
      }
      // Cast iron socket where the chain meets the shade.
      box(-cw * 1.9, chainEnd - ru * 0.012, cw * 3.8, ru * 0.06, 2, linear(-cw * 1.9, 0, cw * 1.9, 0, '#2b3235', '#7b878b', '#1b2124'), '#0e1315', 1)
      // Heavy cone shade: rim on the collider (y = L), sloped sides and flat cap match the shell.
      const top = L - H
      const q0 = W * 0.09
      const shade = new Path2D()
      shade.moveTo(-W / 2, L)
      shade.quadraticCurveTo(-W * 0.44, top + H * 0.34, -q0, top)
      shade.lineTo(q0, top)
      shade.quadraticCurveTo(W * 0.44, top + H * 0.34, W / 2, L)
      shade.closePath()
      c.fillStyle = linear(-W / 2, 0, W / 2, 0, [0, P.shade[0]], [0.16, P.shade[1]], [0.5, P.shade[2]], [1, P.shade[3]])
      c.fill(shade)
      c.strokeStyle = '#0a1012'
      c.lineWidth = 1.5
      c.stroke(shade)
      if (P.old) {
        // A hood of boards, bound at the rim.
        c.save()
        c.clip(shade)
        grain(c, -W / 2, top, W, H, 6, true)
        c.restore()
        box(-W / 2 - 2, L - ru * 0.03, W + 4, ru * 0.06, ru * 0.02, linear(0, L - ru * 0.03, 0, L + ru * 0.03, ...P.shade), P.edge, 1)
        for (const f of [-0.3, 0, 0.3]) oval(W * f, L, ru * 0.014, ru * 0.014, P.edge)
        return
      }
      // Specular strip and ribs.
      c.strokeStyle = 'rgba(255,255,255,0.55)'
      c.lineWidth = Math.max(1.4, ru * 0.014)
      c.beginPath()
      c.moveTo(-W * 0.4, L - H * 0.1)
      c.quadraticCurveTo(-W * 0.34, top + H * 0.4, -q0 * 1.4, top + H * 0.08)
      c.stroke()
      c.strokeStyle = 'rgba(0,0,0,0.35)'
      c.lineWidth = 1
      for (const f of [0.34, 0.62]) {
        c.beginPath()
        const inset = (W / 2 - q0) * (1 - f) + W * 0.02
        c.moveTo(-q0 - inset * 0.9, top + H * f)
        c.lineTo(q0 + inset * 0.9, top + H * f)
        c.stroke()
      }
      // Brass rim ring.
      box(-W / 2 - 2, L - ru * 0.022, W + 4, ru * 0.044, ru * 0.02, linear(-W / 2, 0, W / 2, 0, ...P.rim), P.rimLine, 1)
      // Exposed bulb with a warm halo.
      c.save()
      c.translate(0, L + ru * 0.055)
      c.scale(W * 0.52, ru * 0.3)
      oval(0, 0, 1, 1, radial(0, 0, 0, 0, 0, 1, 'rgba(255,236,170,0.55)', 'rgba(255,214,120,0.18)', 'rgba(255,200,90,0)'))
      c.restore()
      oval(0, L + ru * 0.05, ru * 0.062, ru * 0.052, radial(-ru * 0.012, L + ru * 0.04, 0, 0, L + ru * 0.05, ru * 0.07, ...P.bulb), 0, P.bulbLine, 1)
    },
  }
}
function drawPendulum(c, m, bm, g, dpr, ru) {
  const { X, Y, sx, sy } = m
  const p = partsOf(bm)
  const { s, c: cs } = pendulumPose(bm, g.time)
  const px = X(bm.px),
    py = Y(bm.py)
  const reach = Math.ceil((py + 8) / 48) * 48
  stamp(c, p.a, `m${reach}`, reach, px, py, dpr, sx, sy, (ssx, ssy) => mountArt(reach, ssy))
  framed(c, p.b, `${q(bm.length * ru)}|${bm.bob ?? PENDULUM_BOB}`, px, py, cs, s, s, -cs, ru, sx, sy, dpr, () => lampArt(bm, ru))
}

// ---------------------------------------------------------------- fan
function fanBackArt(bm, ru, reach) {
  const R = FAN_HUB * ru * 1.2
  const rw = Math.max(3.4, ru * 0.05)
  return {
    x: -R - 2,
    y: -reach,
    w: R * 2 + 4,
    h: reach + R + 2,
    draw(b) {
      const { c, linear, box, oval, radial } = b
      // Down-rod from the ceiling.
      c.fillStyle = linear(-rw, 0, rw, 0, ...P.rod)
      c.fillRect(-rw / 2, -reach, rw, reach)
      // An old wheel turns on a plain post.
      if (P.old) return void oval(0, 0, R, R, radial(-R * 0.3, -R * 0.3, 0, 0, 0, R, ...P.motor), 0, P.edge, 1.4)
      box(-ru * 0.06, -ru * 0.3, ru * 0.12, ru * 0.045, 2, linear(-ru * 0.06, 0, ru * 0.06, 0, ...P.steel), '#2b3638', 1)
      // Motor housing.
      oval(0, 0, R, R, radial(-R * 0.3, -R * 0.3, 0, 0, 0, R, ...P.motor), 0, '#0c1214', 1.4)
      oval(0, 0, R * 0.8, R * 0.8, null, 0, 'rgba(255,255,255,0.18)', 1)
    },
  }
}
function fanCapArt(ru) {
  const R = FAN_HUB * ru * 0.75
  return {
    x: -R - 2,
    y: -R - 2,
    w: R * 2 + 4,
    h: R * 2 + 4,
    draw(b) {
      const { c, oval, radial } = b
      oval(0, 0, R, R, radial(-R * 0.35, -R * 0.4, 0, 0, 0, R, ...P.cap), 0, P.old ? P.edge : '#1a2123', 1.2)
      if (P.old) return void oval(0, 0, R * 0.34, R * 0.34, P.edge)
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4
        oval(Math.cos(a) * R * 0.58, Math.sin(a) * R * 0.58, R * 0.1, R * 0.1, '#3b4649')
      }
      c.strokeStyle = 'rgba(255,255,255,0.7)'
      c.lineWidth = 1
      c.beginPath()
      c.arc(0, 0, R * 0.72, Math.PI * 1.08, Math.PI * 1.55)
      c.stroke()
    },
  }
}
// One steel paddle pointing along +x from the hub; its centre line is the collider.
function bladeArt(bm, ru) {
  const r = bm.r * ru
  const r0 = FAN_HUB * ru
  const hw = (bm.hw ?? Math.min(0.11, bm.r * 0.12)) * ru
  const w0 = hw * 0.96,
    w1 = hw * 0.82
  return {
    x: 0,
    y: -hw - 2,
    w: r + 3,
    h: hw * 2 + 4,
    draw(b) {
      const { c, linear, oval } = b
      // Broad steel paddle, slightly waisted, rounded at the tip. Stays inside the collider box.
      const path = new Path2D()
      path.moveTo(r0, -w0)
      path.bezierCurveTo(r * 0.4, -w0 * 0.92, r * 0.72, -w1 * 0.95, r - hw * 0.5, -w1)
      path.quadraticCurveTo(r - 0.5, -w1 * 0.85, r - 0.5, -w1 * 0.3)
      path.lineTo(r - 0.5, w1 * 0.3)
      path.quadraticCurveTo(r - 0.5, w1 * 0.85, r - hw * 0.5, w1)
      path.bezierCurveTo(r * 0.72, w1 * 0.95, r * 0.4, w0 * 0.92, r0, w0)
      path.closePath()
      c.fillStyle = linear(0, -w0, 0, w0, ...P.blade)
      c.fill(path)
      c.strokeStyle = '#121a1c'
      c.lineWidth = 1.5
      c.stroke(path)
      c.save()
      c.clip(path)
      if (P.old) {
        // A wooden paddle: grain, and two pegs at the root.
        grain(c, r0, -w0, r - r0, w0 * 2, 4)
        c.restore()
        for (const f of [0.12, 0.22]) oval(r0 + (r - r0) * f, 0, hw * 0.18, hw * 0.18, P.edge)
        return
      }
      // Pitch: leading half catches the light, trailing half falls into shade, with a crease.
      c.fillStyle = 'rgba(255,255,255,0.4)'
      c.fillRect(r0, -w0, r, w0 * 0.85)
      c.fillStyle = 'rgba(10,18,20,0.22)'
      c.fillRect(r0, w0 * 0.1, r, w0)
      c.strokeStyle = 'rgba(14,24,26,0.6)'
      c.lineWidth = 1.3
      c.beginPath()
      c.moveTo(r0, -w0 * 0.08)
      c.lineTo(r, -w0 * 0.08)
      c.stroke()
      // Brushed-steel streaks along the span.
      c.strokeStyle = 'rgba(255,255,255,0.22)'
      c.lineWidth = 0.8
      for (let k = -3; k <= 3; k++) {
        c.beginPath()
        c.moveTo(r0 + (r - r0) * 0.05, w0 * k * 0.26)
        c.lineTo(r - hw, w0 * k * 0.24)
        c.stroke()
      }
      // Hazard stripes at the tip.
      c.fillStyle = P.tip
      c.fillRect(r - hw * 1.9, -hw, hw * 0.6, hw * 2)
      c.fillRect(r - hw * 0.95, -hw, hw * 0.45, hw * 2)
      c.restore()
      for (const f of [0.1, 0.2, 0.3]) {
        const x = r0 + (r - r0) * f
        for (const y of [-w0 * 0.5, w0 * 0.5]) {
          oval(x, y, hw * 0.12, hw * 0.12, '#222c2e')
          oval(x - 0.4, y - 0.5, hw * 0.05, hw * 0.05, '#fff')
        }
      }
    },
  }
}
function drawFan(c, m, bm, g, dpr, ru) {
  const { X, Y, sx, sy } = m
  const p = partsOf(bm)
  const cx = X(bm.cx),
    cy = Y(bm.cy)
  const reach = Math.ceil((cy + 8) / 48) * 48
  stamp(c, p.a, `f${reach}|${q(ru)}`, reach, cx, cy, dpr, sx, sy, (ssx, ssy) => fanBackArt(bm, ssy, reach))
  const n = Math.max(1, Math.round(bm.blades || 3))
  const a0 = fanAngle(bm, g.time)
  // Faint swept disc stands in for motion blur.
  c.save()
  c.translate(cx, cy)
  c.scale(sx, sy)
  c.beginPath()
  c.arc(0, 0, bm.r, 0, Math.PI * 2)
  c.fillStyle = P.disc
  c.fill()
  c.lineWidth = 0.06
  c.strokeStyle = 'rgba(235,245,248,0.28)'
  c.stroke()
  c.restore()
  const sig = `${q(bm.r * ru)}|${q(ru)}`
  for (let i = 0; i < n; i++) {
    const a = a0 + (i * Math.PI * 2) / n
    framed(c, p.b, sig, cx, cy, Math.cos(a), Math.sin(a), Math.sin(a), -Math.cos(a), ru, sx, sy, dpr, () => bladeArt(bm, ru))
  }
  stamp(c, p.c, `h${q(ru)}`, 0, cx, cy, dpr, sx, sy, (ssx, ssy) => fanCapArt(ssy))
}

// ---------------------------------------------------------------- slider
// A thick frosted-glass panel in an aluminium frame with a pull handle, hung from / guided by two
// rails that run the full travel. Built in world metres (sprite +x along the panel).
function panelArt(bm, ru, Lw) {
  const L = Lw * ru,
    T = (bm.thick ?? SLIDER_THICK) * ru
  return {
    x: -ru * 0.1,
    y: -T * 0.7,
    w: L + ru * 0.2,
    h: T * 1.4,
    draw(b) {
      const { c, linear, box, oval } = b
      const rnd = prng(Math.round(L * 7))
      box(0, -T / 2, L, T, T * 0.1, linear(0, -T / 2, 0, T / 2, ...P.panel), P.panelLine, 1.2)
      if (P.old) {
        // Planks held by two bands, and a knotted rope to pull it by.
        grain(c, 0, -T / 2, L, T, 4)
        for (const x of [L * 0.14, L * 0.82]) box(x, -T * 0.56, L * 0.05, T * 1.12, 2, linear(x, 0, x + L * 0.05, 0, ...P.cap), P.edge, 1)
        oval(L * 0.45, 0, T * 0.16, T * 0.16, null, 0, P.rope[1], Math.max(2, ru * 0.02))
        return
      }
      c.save()
      c.beginPath()
      c.rect(0, -T / 2, L, T)
      c.clip()
      // Frosting speckle, then glossy diagonal reflections and a darker seal edge.
      const n = Math.min(900, Math.round(L * T * 0.04))
      for (let i = 0; i < n; i++) {
        c.fillStyle = rnd() < 0.55 ? 'rgba(255,255,255,0.6)' : 'rgba(60,110,125,0.22)'
        c.fillRect(rnd() * L, -T / 2 + rnd() * T, 1, 1)
      }
      for (const [f, wd, al] of [[0.14, 0.05, 0.55], [0.33, 0.018, 0.4], [0.66, 0.07, 0.38]]) {
        c.fillStyle = `rgba(255,255,255,${al})`
        c.beginPath()
        c.moveTo(L * f, -T / 2)
        c.lineTo(L * (f + wd), -T / 2)
        c.lineTo(L * (f + wd) - T * 0.7, T / 2)
        c.lineTo(L * f - T * 0.7, T / 2)
        c.closePath()
        c.fill()
      }
      c.fillStyle = 'rgba(25,70,85,0.28)'
      c.fillRect(0, T * 0.32, L, T * 0.18)
      c.restore()
      // Aluminium frame caps on both ends.
      const f = Math.max(5, ru * 0.075)
      for (const x0 of [0, L - f]) {
        box(x0, -T * 0.56, f, T * 1.12, 2, linear(x0, 0, x0 + f, 0, ...P.steel), '#26323a', 1)
        for (const y of [-T * 0.3, T * 0.3]) oval(x0 + f / 2, y, f * 0.13, f * 0.13, '#2b3639')
      }
      // Recessed pull handle.
      const hx = L * 0.42
      box(hx - 2, -T * 0.7, 4, T * 1.4, 2, linear(hx - 2, 0, hx + 2, 0, '#6e7b7d', '#f6fafa', '#6a797c'), '#1c2527', 1)
    },
  }
}
// Guide rail (steel channel with end stops and a dark running groove).
function railArt(Lw, ru) {
  const L = Lw * ru,
    T = Math.max(7, ru * 0.11)
  return {
    x: -T,
    y: -T * 1.1,
    w: L + T * 2,
    h: T * 2.2,
    draw(b) {
      const { c, linear, box } = b
      box(0, -T / 2, L, T, T * 0.3, linear(0, -T / 2, 0, T / 2, ...P.rail), P.old ? P.edge : '#1a2326', 1)
      if (P.old) {
        for (const x of [0, L]) box(x - 3.5, -T * 0.95, 7, T * 1.9, 2, P.rope[0], P.edge, 1)
        return
      }
      c.fillStyle = 'rgba(8,16,18,0.7)'
      c.fillRect(3, -T * 0.13, L - 6, T * 0.26)
      c.fillStyle = 'rgba(255,255,255,0.6)'
      c.fillRect(3, -T / 2 + 1, L - 6, 1.2)
      for (const x of [0, L]) box(x - 3.5, -T * 0.95, 7, T * 1.9, 2, linear(x - 3.5, 0, x + 3.5, 0, ...P.steel), '#1a2326', 1)
    },
  }
}
function hangerArt(reach, ru) {
  const rw = Math.max(3, ru * 0.04)
  return {
    x: -rw,
    y: -reach,
    w: rw * 2,
    h: reach,
    draw(b) {
      const { c, linear } = b
      if (P.old) return cord(c, -reach, 0, rw)
      c.fillStyle = linear(-rw, 0, rw, 0, ...P.rod)
      c.fillRect(-rw / 2, -reach, rw, reach)
    },
  }
}
function drawSlider(c, m, bm, g, dpr, ru) {
  const { X, Y, sx, sy } = m
  const p = partsOf(bm)
  const dxm = bm.dx || 0,
    dym = bm.dy || 0
  const trk = Math.hypot(2 * dxm, 2 * dym)
  if (trk > 0.01) {
    const ux = (2 * dxm) / trk,
      uy = (2 * dym) / trk
    // Horizontal travel: the higher rail hangs from the ceiling on two steel rods.
    if (!dym) {
      const hy = Math.max(bm.y1, bm.y2)
      for (const side of [-1, 1]) {
        const hx = X(side < 0 ? Math.min(bm.x1, bm.x2) - dxm : Math.max(bm.x1, bm.x2) + dxm)
        const top = Y(hy)
        const reach = Math.ceil((top + 8) / 48) * 48
        stamp(c, side < 0 ? p.d : p.e, `h${reach}`, reach, hx, top, dpr, sx, sy, (ssx, ssy) => hangerArt(reach, ssy))
      }
    }
    for (const [owner, ex, ey] of [
      [p.a, bm.x1, bm.y1],
      [p.b, bm.x2, bm.y2],
    ]) {
      framed(c, owner, `r${q(trk * ru)}`, X(ex - dxm), Y(ey - dym), ux, uy, uy, -ux, ru, sx, sy, dpr, () => railArt(trk, ru))
    }
  }
  const { ox, oy } = sliderOffset(bm, g.time)
  const Lw = Math.hypot(bm.x2 - bm.x1, bm.y2 - bm.y1) || 1
  const ux = (bm.x2 - bm.x1) / Lw,
    uy = (bm.y2 - bm.y1) / Lw
  framed(c, p.c, `${q(Lw * ru)}|${bm.thick ?? SLIDER_THICK}`, X(bm.x1 + ox), Y(bm.y1 + oy), ux, uy, uy, -ux, ru, sx, sy, dpr, () => panelArt(bm, ru, Lw))
}

// ---------------------------------------------------------------- trampoline pad
function padLegs(w, h, sy) {
  return {
    x: -sy * 0.12,
    y: -h,
    w: w + sy * 0.24,
    h: h + sy * 0.04,
    draw(b) {
      const { c, linear, box } = b
      const post = Math.max(4, sy * 0.05)
      const posts = [0, w]
      const extra = Math.floor(w / (sy * 0.95))
      for (let i = 1; i <= extra; i++) posts.push((w * i) / (extra + 1))
      for (const x of posts) {
        box(x - post / 2, -h, post, h, 1.5, linear(x - post / 2, 0, x + post / 2, 0, ...(P.old ? ['#4a2c12', '#c99358', '#6c4824'] : ['#3a4549', '#d6dfe0', '#6c7a7d'])), '#192123', 0.9)
        box(x - post * 1.1, -sy * 0.022, post * 2.2, sy * 0.026, 2, P.old ? '#6e6a62' : '#20282a', '#0b1012', 0.8)
      }
      contact(b, w * 0.5, sy * 0.005, w * 0.55 + sy * 0.1, sy * 0.06, 0.4)
    },
  }
}
function padSprings(w, h, sy) {
  return {
    x: -sy * 0.05,
    y: 0,
    w: w + sy * 0.1,
    h,
    draw(b) {
      const { c, linear } = b
      const pitch = Math.max(6, sy * 0.1)
      const n = Math.max(2, Math.floor(w / pitch))
      const coil = Math.max(1.6, sy * 0.02)
      if (P.old) {
        // Rope laced from a pole under it to the mat.
        c.strokeStyle = P.rope[1]
        c.lineWidth = coil
        c.beginPath()
        c.moveTo(0, 0)
        for (let i = 0; i <= n * 2; i++) c.lineTo((w * i) / (n * 2), i % 2 ? h : 0)
        c.stroke()
        c.fillStyle = P.rope[0]
        c.fillRect(0, h - coil * 1.5, w, coil * 1.5)
        return
      }
      for (let i = 0; i < n; i++) {
        const x = (w * (i + 0.5)) / n
        const half = Math.min(pitch * 0.34, sy * 0.032)
        c.beginPath()
        const turns = Math.max(3, Math.round(h / (sy * 0.016)))
        c.moveTo(x, 0)
        for (let k = 0; k < turns; k++) {
          const y0 = (h * k) / turns,
            y1 = (h * (k + 1)) / turns
          c.lineTo(x + (k % 2 ? -half : half), (y0 + y1) / 2)
          c.lineTo(x, y1)
        }
        c.strokeStyle = '#2a0b0b'
        c.lineWidth = coil + 1.2
        c.stroke()
        c.strokeStyle = linear(x - half, 0, x + half, 0, '#7d1717', '#ff7a6a', '#c42b25')
        c.lineWidth = coil
        c.stroke()
      }
    },
  }
}
function padTop(w, sy) {
  const band = Math.max(5, sy * 0.08)
  const R = Math.max(3, sy * 0.05)
  return {
    x: -sy * 0.05,
    y: -R - 2,
    w: w + sy * 0.1,
    h: R * 2 + band + 4,
    draw(b) {
      const { c, linear, oval, radial } = b
      const cx = w / 2
      // Padded frame cover: straight sides, curved lower edge (the round frame seen from above).
      const body = new Path2D()
      body.moveTo(0, 0)
      body.lineTo(0, band)
      body.ellipse(cx, band, cx, R, 0, Math.PI, 0, true)
      body.lineTo(w, 0)
      body.closePath()
      if (P.old) {
        c.fillStyle = linear(0, 0, 0, band + R, ...P.shade)
        c.fill(body)
        c.strokeStyle = P.edge
        c.lineWidth = 1.2
        c.stroke(body)
        oval(cx, 0, cx, R, linear(0, -R, 0, R, P.shade[0], P.shade[1], P.shade[2]), 0, P.rope[1], Math.max(1.4, sy * 0.016))
        for (let i = 1; i < 8; i++) oval((w * i) / 8, band + R * Math.sin((Math.PI * i) / 8), sy * 0.008, sy * 0.008, P.rope[1])
        return
      }
      c.fillStyle = linear(0, 0, 0, band + R, '#5b95e6', '#2a5fb0', '#143a74', '#0b2150')
      c.fill(body)
      c.strokeStyle = '#091a3a'
      c.lineWidth = 1.2
      c.stroke(body)
      c.fillStyle = linear(0, 0, w, 0, 'rgba(255,255,255,0.28)', 'rgba(255,255,255,0)', 'rgba(0,0,0,0.3)')
      c.fill(body)
      // Taut mat: a flat dark ellipse inside a yellow piped border; the collider is its centre line.
      oval(cx, 0, cx, R, linear(0, -R, 0, R, '#8fa0c8', '#27324f', '#0e1424'), 0, '#f2c230', Math.max(1.4, sy * 0.016))
      oval(cx, 0, cx * 0.93, R * 0.78, null, 0, 'rgba(255,255,255,0.2)', 1)
      oval(cx - cx * 0.3, -R * 0.25, cx * 0.4, R * 0.28, radial(0, 0, 0, 0, 0, 1, 'rgba(255,255,255,0.35)', 'rgba(255,255,255,0)'))
    },
  }
}
function drawPad(c, m, bm, g, dpr, i) {
  const { X, Y, sx, sy } = m
  const p = partsOf(bm)
  const y = bm.y ?? bm.y1
  const x0 = X(bm.x1),
    w = X(bm.x2) - x0
  const band = Math.max(5, sy * 0.08)
  const R = Math.max(3, sy * 0.05)
  const total = y * sy
  const legH = Math.min(total * 0.4, sy * 0.14)
  const topY = band + R * 0.6
  const springH = Math.max(sy * 0.04, total - topY - legH)
  const age = g.time - (g.bumperFlash[i] ?? -9)
  const dip = age >= 0 && age < 0.3 ? sy * 0.05 * Math.sin((Math.PI * age) / 0.3) : 0
  const key = `${Math.round(w)}|${Math.round(y * 100)}`
  stamp(c, p.a, `L${key}`, 0, x0, Y(0), dpr, sx, sy, (ssx, ssy) => padLegs(w, legH + 2, ssy))
  // Springs squash under the mat while it rebounds.
  c.save()
  c.translate(x0, Y(y) + topY + dip * 0.5)
  c.scale(1, Math.max(0.2, 1 - (dip * 0.5) / springH))
  stamp(c, p.b, `S${key}`, 0, 0, 0, dpr, sx, sy, (ssx, ssy) => padSprings(w, springH, ssy))
  c.restore()
  c.save()
  c.translate(0, dip)
  stamp(c, p.c, `T${Math.round(w)}`, 0, x0, Y(y), dpr, sx, sy, (ssx, ssy) => padTop(w, ssy))
  c.restore()
}

// Expanding ring at the contact point of a recent hit on any of the new kinds.
function hitRing(c, m, g, i) {
  const age = g.time - (g.bumperFlash[i] ?? -9)
  const hit = g.bumperHit?.[i]
  if (!hit || age < 0 || age > 0.3) return
  const k = age / 0.3
  c.save()
  c.strokeStyle = `rgba(235,252,255,${(0.85 * (1 - k)).toFixed(3)})`
  c.lineWidth = 2
  c.beginPath()
  c.arc(m.X(hit.x), m.Y(hit.y), m.u * (0.05 + 0.2 * k), 0, Math.PI * 2)
  c.stroke()
  c.restore()
}

export const OBSTACLE_KINDS = { pendulum: 1, fan: 1, slider: 1, pad: 1 }

export function drawObstacle(b, m, bm, i, g, material = 'tile') {
  P = material.startsWith('old-') ? OLD_PALS[material] || WOODEN : PALS[material] || PAL_STEEL
  const { c } = b
  const dpr = c.getTransform().a
  const ru = m.sy
  if (bm.kind === 'pendulum') drawPendulum(c, m, bm, g, dpr, ru)
  else if (bm.kind === 'fan') drawFan(c, m, bm, g, dpr, ru)
  else if (bm.kind === 'slider') drawSlider(c, m, bm, g, dpr, ru)
  else drawPad(c, m, bm, g, dpr, i)
  if (bm.kind !== 'pad') hitRing(c, m, g, i)
}
