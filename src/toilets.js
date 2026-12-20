import { TOILET_NAMES, normalizeLang } from './i18n.js'

// 7 distinct toilet structures spanning Past -> Present -> Speculative Future.
// Every sprite is calibrated identically to porcelain.png (640x640):
// Opening center: (260, 342), rim water radius: 132px, floor contact y: 590.

export const TOILETS = [
  { id: 'stone', name: 'Prehistoric Stone' },
  { id: 'roman', name: 'Roman Marble Bench' },
  { id: 'victorian', name: 'Victorian Pull-Chain' },
  { id: 'classic', name: 'Modern Porcelain' },
  { id: 'smart', name: 'Tankless Smart Bidet' },
  { id: 'hover', name: 'Anti-Grav Hover Pod 2150' },
  { id: 'portal', name: 'Quantum Wormhole 3000' },
]

// Surface material response for random splash deflection & particle bursts.
export const TOILET_MATERIALS = {
  stone: {
    id: 'stone',
    restitution: 0.24,
    scatter: 0.62,
    absorb: 0.45,
    fxCount: 9,
    bounceCount: 2,
    fxColors: ['#9e9688', '#fff0a3', '#5f8f45'],
  },
  roman: {
    id: 'roman',
    restitution: 0.56,
    scatter: 0.46,
    absorb: 0.14,
    fxCount: 12,
    bounceCount: 3,
    fxColors: ['#fff8d9', '#f5c633', '#ffffff'],
  },
  victorian: {
    id: 'victorian',
    restitution: 0.38,
    scatter: 0.52,
    absorb: 0.26,
    fxCount: 11,
    bounceCount: 2,
    fxColors: ['#ffe699', '#c48952', '#fff8e0'],
  },
  classic: {
    id: 'classic',
    restitution: 0.64,
    scatter: 0.44,
    absorb: 0.1,
    fxCount: 13,
    bounceCount: 3,
    fxColors: ['#ffffff', '#fff0a8', '#cceeff'],
  },
  smart: {
    id: 'smart',
    restitution: 0.78,
    scatter: 0.34,
    absorb: 0.04,
    fxCount: 14,
    bounceCount: 4,
    fxColors: ['#63efff', '#ffffff', '#ffe57a'],
  },
  hover: {
    id: 'hover',
    restitution: 0.88,
    scatter: 0.58,
    absorb: 0.02,
    fxCount: 16,
    bounceCount: 4,
    fxColors: ['#38f2ff', '#c9ffff', '#ffe266'],
  },
  portal: {
    id: 'portal',
    restitution: 0.94,
    scatter: 0.95,
    absorb: 0.0,
    fxCount: 18,
    bounceCount: 5,
    fxColors: ['#b56bff', '#38f2ff', '#ff59e6'],
  },
}

export function toiletMaterial(id) {
  return TOILET_MATERIALS[id] || TOILET_MATERIALS.classic
}

export function defaultToilet(index) {
  return TOILETS[Math.abs(index) % TOILETS.length].id
}

export function pickRandomToilet(prevId, rand = Math.random) {
  const pool = TOILETS.filter((t) => t.id !== prevId)
  return pool[Math.floor(rand() * pool.length) % pool.length].id
}

export function toiletName(id, lang = 'en') {
  const names = TOILET_NAMES[normalizeLang(lang)]
  return names[id] || names.classic
}

const cache = new Map()

function makeCanvas() {
  if (typeof document === 'undefined') return null
  const el = document.createElement('canvas')
  el.width = 640
  el.height = 640
  return el
}

function grad(c, x0, y0, x1, y1, colors) {
  const g = c.createLinearGradient(x0, y0, x1, y1)
  colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col))
  return g
}

function drawStone(c) {
  // PREHISTORIC PAST: Carved rough boulder basin + stacked stone blocks + standing totem slab
  // Standing monolith slab (replaces tank)
  c.beginPath()
  c.moveTo(410, 588)
  c.lineTo(400, 145)
  c.lineTo(438, 62)
  c.lineTo(525, 48)
  c.lineTo(582, 118)
  c.lineTo(568, 586)
  c.closePath()
  c.fillStyle = grad(c, 400, 50, 582, 580, ['#9c9488', '#787166', '#524c44', '#38332e'])
  c.fill()
  c.lineWidth = 6
  c.strokeStyle = '#29241f'
  c.stroke()

  // Glowing ochre cave-art spiral on monolith
  c.save()
  c.strokeStyle = '#e89d42'
  c.lineWidth = 5
  c.beginPath()
  for (let a = 0; a < Math.PI * 5; a += 0.2) {
    const r = 4 + a * 3.1
    const px = 492 + Math.cos(a) * r
    const py = 185 + Math.sin(a) * r
    if (a === 0) c.moveTo(px, py)
    else c.lineTo(px, py)
  }
  c.stroke()
  // Cracks on stone
  c.strokeStyle = '#2c2722'
  c.lineWidth = 3.5
  c.beginPath()
  c.moveTo(438, 62)
  c.lineTo(454, 128)
  c.lineTo(440, 178)
  c.moveTo(552, 240)
  c.lineTo(516, 286)
  c.stroke()
  c.restore()

  // Stacked rough base blocks
  for (const [x, y, w, h, r] of [
    [160, 492, 290, 96, 24],
    [186, 422, 248, 82, 20],
  ]) {
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    c.fillStyle = grad(c, x, y, x + w, y + h, ['#8d8579', '#665f55', '#423c35'])
    c.fill()
    c.lineWidth = 5.5
    c.strokeStyle = '#26211d'
    c.stroke()
  }

  // Carved boulder basin
  c.beginPath()
  c.moveTo(82, 342)
  c.lineTo(106, 422)
  c.lineTo(162, 466)
  c.lineTo(430, 456)
  c.lineTo(458, 360)
  c.lineTo(426, 326)
  c.closePath()
  c.fillStyle = grad(c, 82, 326, 458, 466, ['#a39b8e', '#756e62', '#47423b'])
  c.fill()
  c.lineWidth = 6
  c.strokeStyle = '#26211d'
  c.stroke()

  // Moss patches
  c.fillStyle = '#5f8f45cc'
  for (const [mx, my, rx, ry] of [
    [138, 426, 28, 12],
    [432, 336, 30, 14],
    [468, 558, 44, 15],
  ]) {
    c.beginPath()
    c.ellipse(mx, my, rx, ry, -0.1, 0, Math.PI * 2)
    c.fill()
  }

  // Stone rim & murky spring pool opening
  c.beginPath()
  c.ellipse(260, 342, 168, 33, 0, 0, Math.PI * 2)
  c.fillStyle = grad(c, 92, 315, 428, 370, ['#bfb7a8', '#8c8476', '#4f4940'])
  c.fill()
  c.lineWidth = 5.5
  c.strokeStyle = '#26211d'
  c.stroke()

  c.beginPath()
  c.ellipse(260, 344, 132, 22, 0, 0, Math.PI * 2)
  c.fillStyle = grad(c, 260, 322, 260, 366, ['#224f52', '#3d8f8b', '#98e0d8'])
  c.fill()
  c.lineWidth = 4
  c.strokeStyle = '#29241f'
  c.stroke()
}

function drawRoman(c) {
  // CLASSICAL ANTIQUITY: Corinthian fluted marble columns + sculpted marble bench + lion spout
  // Classical arched marble backdrop
  c.beginPath()
  c.moveTo(418, 588)
  c.lineTo(418, 130)
  c.arc(500, 130, 82, Math.PI, 0, false)
  c.lineTo(582, 588)
  c.closePath()
  c.fillStyle = grad(c, 418, 48, 582, 588, ['#fffdf7', '#e8e0cf', '#c4b89f', '#8f826a'])
  c.fill()
  c.lineWidth = 5
  c.strokeStyle = '#5c4f38'
  c.stroke()

  // Gold laurel arch trim & brass lion-head spout
  c.beginPath()
  c.arc(500, 136, 62, Math.PI, 0, false)
  c.strokeStyle = '#d9ae43'
  c.lineWidth = 7
  c.stroke()
  c.beginPath()
  c.arc(500, 210, 26, 0, Math.PI * 2)
  c.fillStyle = grad(c, 474, 184, 526, 236, ['#fff3b0', '#d4a135', '#78560d'])
  c.fill()
  c.lineWidth = 3.5
  c.strokeStyle = '#4f3808'
  c.stroke()
  // Tiny decorative trickle line
  c.fillStyle = '#75e6ffcc'
  c.fillRect(496, 234, 8, 92)

  // Fluted marble column pedestals supporting the bench
  for (const cx of [146, 366]) {
    c.beginPath()
    c.roundRect(cx, 405, 86, 178, 8)
    c.fillStyle = grad(c, cx, 405, cx + 86, 405, ['#fffdf7', '#dfd6c3', '#f5efe2', '#b0a38b'])
    c.fill()
    c.lineWidth = 4.5
    c.strokeStyle = '#5c4f38'
    c.stroke()
    // Fluting grooves
    c.strokeStyle = '#9e917888'
    c.lineWidth = 3
    for (let fx = cx + 18; fx < cx + 76; fx += 18) {
      c.beginPath()
      c.moveTo(fx, 418)
      c.lineTo(fx, 568)
      c.stroke()
    }
    // Gold base plinth
    c.fillStyle = grad(c, cx - 10, 566, cx + 96, 590, ['#fff0a8', '#c9972e', '#6e4e0a'])
    c.strokeStyle = '#4f3808'
    c.lineWidth = 3.5
    c.beginPath()
    c.roundRect(cx - 10, 566, 106, 24, 5)
    c.fill()
    c.stroke()
  }

  // Sculpted marble bench seat block
  c.beginPath()
  c.roundRect(86, 336, 396, 82, [18, 18, 12, 12])
  c.fillStyle = grad(c, 86, 336, 482, 418, ['#ffffff', '#ece5d6', '#c2b59c'])
  c.fill()
  c.lineWidth = 5
  c.strokeStyle = '#5c4f38'
  c.stroke()
  // Gold frieze band
  c.fillStyle = grad(c, 86, 378, 482, 392, ['#fff2ad', '#d1a036', '#8a6412'])
  c.fillRect(88, 378, 392, 14)

  // Rim & azure Roman bath basin opening
  c.beginPath()
  c.ellipse(260, 342, 166, 31, 0, 0, Math.PI * 2)
  c.fillStyle = grad(c, 94, 315, 426, 368, ['#fffef8', '#e6dcc8', '#a89a80'])
  c.fill()
  c.lineWidth = 5
  c.strokeStyle = '#5c4f38'
  c.stroke()

  c.beginPath()
  c.ellipse(260, 344, 132, 22, 0, 0, Math.PI * 2)
  c.fillStyle = grad(c, 260, 322, 260, 366, ['#0f5e85', '#2cb6db', '#a6f4ff'])
  c.fill()
  c.lineWidth = 3.5
  c.strokeStyle = '#5c4f38'
  c.stroke()
}

function drawVictorian(c) {
  // 19TH CENTURY (1880): High-mounted mahogany oak cistern + tall brass flush pipe + pull-chain
  // High overhead oak cistern tank
  c.beginPath()
  c.roundRect(410, 26, 186, 126, 14)
  c.fillStyle = grad(c, 410, 26, 596, 152, ['#9e5f34', '#6b3b1b', '#40210d'])
  c.fill()
  c.lineWidth = 5
  c.strokeStyle = '#291408'
  c.stroke()
  // Ornate brass corner brackets & top crown
  c.fillStyle = grad(c, 400, 18, 606, 40, ['#fff2ad', '#cc942b', '#664509'])
  c.beginPath()
  c.roundRect(400, 18, 206, 22, 8)
  c.fill()
  c.stroke()

  // Tall gleaming brass flush pipe down to bowl
  c.fillStyle = grad(c, 466, 150, 496, 400, ['#6e4b08', '#ffe994', '#c99228', '#5e3e05'])
  c.strokeStyle = '#3d2804'
  c.lineWidth = 3.5
  c.beginPath()
  c.roundRect(466, 150, 28, 240, 6)
  c.fill()
  c.stroke()
  // Curved elbow into bowl
  c.beginPath()
  c.moveTo(494, 382)
  c.quadraticCurveTo(494, 422, 444, 422)
  c.lineTo(444, 396)
  c.quadraticCurveTo(466, 396, 466, 382)
  c.closePath()
  c.fill()
  c.stroke()

  // Hanging brass pull-chain + white porcelain handle
  c.strokeStyle = '#ffd566'
  c.lineWidth = 4
  c.setLineDash([7, 5])
  c.beginPath()
  c.moveTo(426, 152)
  c.lineTo(426, 284)
  c.stroke()
  c.setLineDash([])
  c.fillStyle = '#fffaf0'
  c.strokeStyle = '#4f3808'
  c.lineWidth = 3.5
  c.beginPath()
  c.roundRect(415, 284, 22, 40, 11)
  c.fill()
  c.stroke()

  // Decorated Victorian porcelain pedestal & floral trim
  c.beginPath()
  c.moveTo(192, 456)
  c.quadraticCurveTo(186, 530, 206, 588)
  c.lineTo(418, 590)
  c.quadraticCurveTo(436, 540, 426, 448)
  c.closePath()
  c.fillStyle = grad(c, 192, 448, 430, 588, ['#fffbf0', '#e8dfc9', '#bfb193'])
  c.fill()
  c.lineWidth = 5
  c.strokeStyle = '#4f3e27'
  c.stroke()
  // Gold Victorian filigree stripe on pedestal
  c.strokeStyle = '#cfa032'
  c.lineWidth = 6
  c.beginPath()
  c.moveTo(204, 542)
  c.quadraticCurveTo(310, 558, 424, 540)
  c.stroke()

  // Bowl shell
  c.beginPath()
  c.moveTo(86, 340)
  c.quadraticCurveTo(90, 420, 154, 464)
  c.quadraticCurveTo(222, 492, 320, 482)
  c.lineTo(450, 436)
  c.lineTo(452, 342)
  c.closePath()
  c.fillStyle = grad(c, 86, 340, 452, 486, ['#fffcf2', '#ebe2cd', '#bdae91'])
  c.fill()
  c.lineWidth = 5
  c.strokeStyle = '#4f3e27'
  c.stroke()

  // Dark mahogany wooden toilet seat rim
  c.beginPath()
  c.ellipse(260, 342, 168, 33, 0, 0, Math.PI * 2)
  c.fillStyle = grad(c, 92, 315, 428, 370, ['#a66233', '#6b3816', '#3d1e0b'])
  c.fill()
  c.lineWidth = 5
  c.strokeStyle = '#291408'
  c.stroke()

  // Raised wooden oval lid
  c.beginPath()
  c.ellipse(398, 224, 32, 122, -0.14, 0, Math.PI * 2)
  c.fillStyle = grad(c, 366, 102, 430, 346, ['#9c5d32', '#6b3918', '#381b0a'])
  c.fill()
  c.lineWidth = 4.5
  c.strokeStyle = '#291408'
  c.stroke()

  // Water basin
  c.beginPath()
  c.ellipse(260, 344, 132, 22, 0, 0, Math.PI * 2)
  c.fillStyle = grad(c, 260, 322, 260, 366, ['#115575', '#2ca4c9', '#9ef0ff'])
  c.fill()
  c.lineWidth = 3.5
  c.strokeStyle = '#291408'
  c.stroke()
}

function drawSmart(c) {
  // MODERN PRESENT: Ultra-sleek curved TANKLESS smart bidet pod with glowing touch UI
  // Soft cyan ambient floor underglow
  const glow = c.createRadialGradient(315, 585, 20, 315, 585, 190)
  glow.addColorStop(0, '#30e6ff66')
  glow.addColorStop(1, '#30e6ff00')
  c.fillStyle = glow
  c.fillRect(100, 520, 440, 100)

  // Seamless sweeping monoblock body (NO tall rear tank!)
  c.beginPath()
  c.moveTo(86, 342)
  c.bezierCurveTo(86, 440, 148, 495, 210, 535)
  c.lineTo(222, 588)
  c.lineTo(486, 588)
  c.bezierCurveTo(516, 490, 528, 365, 502, 304)
  c.bezierCurveTo(484, 268, 412, 268, 366, 294)
  c.lineTo(86, 342)
  c.closePath()
  c.fillStyle = grad(c, 86, 270, 515, 588, ['#ffffff', '#e6eff4', '#b8cbd6', '#8399a6'])
  c.fill()
  c.lineWidth = 5
  c.strokeStyle = '#243540'
  c.stroke()

  // Brushed chrome sweep strip
  c.strokeStyle = '#30e6ff'
  c.lineWidth = 6
  c.beginPath()
  c.moveTo(118, 412)
  c.bezierCurveTo(240, 456, 390, 434, 488, 364)
  c.stroke()

  // Floating side smart touch panel
  c.fillStyle = '#0d222e'
  c.strokeStyle = '#52edff'
  c.lineWidth = 3.5
  c.beginPath()
  c.roundRect(416, 178, 128, 66, 14)
  c.fill()
  c.stroke()
  // Thin chrome mounting stem
  c.fillStyle = '#9bb2bf'
  c.fillRect(468, 244, 16, 46)
  for (let i = 0; i < 4; i++) {
    c.beginPath()
    c.arc(438 + i * 27, 211, 7, 0, Math.PI * 2)
    c.fillStyle = i === 1 ? '#5effa8' : '#30e6ff'
    c.fill()
  }

  // Rim & heated seat ring
  c.beginPath()
  c.ellipse(260, 342, 168, 32, 0, 0, Math.PI * 2)
  c.fillStyle = grad(c, 92, 315, 428, 370, ['#f7fcff', '#d0dfe8', '#8ba1ad'])
  c.fill()
  c.lineWidth = 5
  c.strokeStyle = '#243540'
  c.stroke()

  // Basin with clean LED rim glow
  c.beginPath()
  c.ellipse(260, 344, 132, 22, 0, 0, Math.PI * 2)
  c.fillStyle = grad(c, 260, 322, 260, 366, ['#064d6e', '#12a8d4', '#8cf7ff'])
  c.fill()
  c.lineWidth = 3.5
  c.strokeStyle = '#30e6ff'
  c.stroke()
}

function drawHover(c) {
  // NEAR FUTURE 2150: Anti-Gravity Levitating Hover Pod (FLOATING above floor, no pedestal!)
  // Glowing floor projection landing pad
  c.beginPath()
  c.ellipse(302, 586, 176, 18, 0, 0, Math.PI * 2)
  c.fillStyle = grad(c, 126, 586, 478, 586, ['#0c202e', '#145a73', '#0c202e'])
  c.fill()
  c.lineWidth = 3.5
  c.strokeStyle = '#2ef2ff'
  c.stroke()

  // Anti-gravity plasma lift beams hitting landing pad
  const beam = c.createLinearGradient(302, 470, 302, 586)
  beam.addColorStop(0, '#5ef7ffcc')
  beam.addColorStop(0.5, '#22d4ff44')
  beam.addColorStop(1, '#22d4ff08')
  c.fillStyle = beam
  c.beginPath()
  c.moveTo(190, 474)
  c.lineTo(414, 474)
  c.lineTo(458, 584)
  c.lineTo(146, 584)
  c.closePath()
  c.fill()

  // Angular rear stabilizer wings/fins
  c.fillStyle = grad(c, 420, 210, 580, 360, ['#e8f2f8', '#7d92a3', '#2d3b47'])
  c.strokeStyle = '#12202b'
  c.lineWidth = 4.5
  c.beginPath()
  c.moveTo(418, 336)
  c.lineTo(548, 224)
  c.lineTo(582, 248)
  c.lineTo(486, 396)
  c.closePath()
  c.fill()
  c.stroke()
  // Neon wing edge
  c.strokeStyle = '#38f2ff'
  c.lineWidth = 5
  c.beginPath()
  c.moveTo(546, 226)
  c.lineTo(432, 332)
  c.stroke()

  // Sleek floating hover-pod chassis
  c.beginPath()
  c.moveTo(86, 344)
  c.lineTo(126, 434)
  c.lineTo(208, 474)
  c.lineTo(426, 466)
  c.lineTo(494, 384)
  c.lineTo(438, 326)
  c.closePath()
  c.fillStyle = grad(c, 86, 326, 494, 474, ['#f0f8fc', '#b6cad6', '#526878', '#22313d'])
  c.fill()
  c.lineWidth = 5
  c.strokeStyle = '#12202b'
  c.stroke()

  // Under-chassis anti-grav thruster rings
  for (const tx of [224, 376]) {
    c.beginPath()
    c.ellipse(tx, 470, 52, 12, 0, 0, Math.PI * 2)
    c.fillStyle = '#0e1d26'
    c.fill()
    c.lineWidth = 4
    c.strokeStyle = '#38f2ff'
    c.stroke()
    c.beginPath()
    c.ellipse(tx, 470, 34, 7, 0, 0, Math.PI * 2)
    c.fillStyle = '#aefbff'
    c.fill()
  }

  // Metallic rim
  c.beginPath()
  c.ellipse(260, 342, 168, 32, 0, 0, Math.PI * 2)
  c.fillStyle = grad(c, 92, 315, 428, 370, ['#ffffff', '#94c4db', '#274659'])
  c.fill()
  c.lineWidth = 5
  c.strokeStyle = '#12202b'
  c.stroke()

  // Glowing future hydro basin
  c.beginPath()
  c.ellipse(260, 344, 132, 22, 0, 0, Math.PI * 2)
  c.fillStyle = grad(c, 260, 322, 260, 366, ['#062f4f', '#00d9ff', '#b3ffff'])
  c.fill()
  c.lineWidth = 3.5
  c.strokeStyle = '#38f2ff'
  c.stroke()
}

function drawPortal(c) {
  // FAR FUTURE 3000 AD: Quantum Wormhole Teleportation Ring Toilet
  // Cosmic swirling void glow behind rings
  const halo = c.createRadialGradient(280, 330, 30, 280, 330, 220)
  halo.addColorStop(0, '#9c4dff88')
  halo.addColorStop(0.55, '#28e6ff38')
  halo.addColorStop(1, '#28e6ff00')
  c.fillStyle = halo
  c.fillRect(40, 80, 520, 480)

  // Obsidian & gold quantum emitter pylons anchored to floor
  for (const [x1, x2] of [
    [130, 178],
    [438, 492],
  ]) {
    c.beginPath()
    c.moveTo(x1, 588)
    c.lineTo(x1 + 16, 362)
    c.lineTo(x2 - 8, 362)
    c.lineTo(x2, 588)
    c.closePath()
    c.fillStyle = grad(c, x1, 362, x2, 588, ['#30214a', '#18102b', '#0a0614'])
    c.fill()
    c.lineWidth = 4.5
    c.strokeStyle = '#f2c94c'
    c.stroke()
  }

  // Floor anchor base ring
  c.beginPath()
  c.ellipse(310, 584, 188, 16, 0, 0, Math.PI * 2)
  c.fillStyle = grad(c, 122, 584, 498, 584, ['#170e2b', '#3f2278', '#170e2b'])
  c.fill()
  c.lineWidth = 4
  c.strokeStyle = '#ffd859'
  c.stroke()

  // Floating vertical rear quantum gyro-ring (replaces tank!)
  c.save()
  c.translate(458, 232)
  c.beginPath()
  c.ellipse(0, 0, 92, 134, -0.22, 0, Math.PI * 2)
  c.strokeStyle = '#f2c94c'
  c.lineWidth = 14
  c.stroke()
  c.strokeStyle = '#40f2ff'
  c.lineWidth = 5
  c.stroke()
  c.beginPath()
  c.ellipse(0, 0, 68, 102, -0.22, 0, Math.PI * 2)
  c.strokeStyle = '#ff4de1'
  c.lineWidth = 4
  c.stroke()
  c.restore()

  // Floating gold-and-obsidian containment bowl ring
  c.beginPath()
  c.moveTo(92, 344)
  c.quadraticCurveTo(130, 444, 260, 456)
  c.quadraticCurveTo(390, 444, 428, 344)
  c.closePath()
  c.fillStyle = grad(c, 92, 344, 428, 456, ['#2b1a4d', '#140b29', '#090414'])
  c.fill()
  c.lineWidth = 5
  c.strokeStyle = '#ffd859'
  c.stroke()

  // Outer energy ring rim
  c.beginPath()
  c.ellipse(260, 342, 168, 33, 0, 0, Math.PI * 2)
  c.fillStyle = grad(c, 92, 315, 428, 370, ['#fff1a8', '#d9a41a', '#593e06'])
  c.fill()
  c.lineWidth = 5
  c.strokeStyle = '#1b0f33'
  c.stroke()

  // Swirling violet-cyan wormhole vortex opening
  c.beginPath()
  c.ellipse(260, 344, 132, 22, 0, 0, Math.PI * 2)
  const v = c.createRadialGradient(260, 344, 8, 260, 344, 132)
  v.addColorStop(0, '#070214')
  v.addColorStop(0.35, '#8c2eff')
  v.addColorStop(0.7, '#28e6ff')
  v.addColorStop(1, '#ff59e6')
  c.fillStyle = v
  c.fill()
  c.lineWidth = 3.5
  c.strokeStyle = '#5ef7ff'
  c.stroke()

  // Starlight sparks around quantum ring
  c.fillStyle = '#ffffff'
  for (const [sx, sy, sr] of [
    [138, 290, 4],
    [388, 264, 5],
    [490, 128, 4.5],
    [526, 304, 4],
    [186, 426, 3.5],
  ]) {
    c.beginPath()
    c.arc(sx, sy, sr, 0, Math.PI * 2)
    c.fill()
  }
}

const RENDERERS = {
  stone: drawStone,
  roman: drawRoman,
  victorian: drawVictorian,
  smart: drawSmart,
  hover: drawHover,
  portal: drawPortal,
}

function renderSkin(id) {
  const canvas = makeCanvas()
  if (!canvas) return null
  const fn = RENDERERS[id]
  if (!fn) return null
  const c = canvas.getContext('2d')
  c.lineJoin = 'round'
  c.lineCap = 'round'
  fn(c)
  return canvas
}

export function toiletSprite(id, classicImg) {
  if (!id || id === 'classic') return classicImg
  if (cache.has(id)) return cache.get(id)
  const sprite = renderSkin(id)
  if (!sprite) return classicImg
  cache.set(id, sprite)
  return sprite
}
