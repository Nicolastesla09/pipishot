import { TOILET_NAMES, normalizeLang } from './i18n.js'

// 7 distinct toilet structures spanning Past -> Present -> Speculative Future.
// Every sprite is calibrated identically to porcelain.webp (640x640):
// Opening center: (260, 342), rim water radius: 132px, floor contact y: 590.

export const TOILETS = [
  { id: 'stone', name: 'Prehistoric Stone' },
  { id: 'roman', name: 'Roman Marble Bench' },
  { id: 'medieval', name: 'Medieval Castle Garderobe' },
  { id: 'outhouse', name: 'Rustic Timber Outhouse' },
  { id: 'squat', name: 'Asian Ceramic Basin' },
  { id: 'victorian', name: 'Victorian Pull-Chain' },
  { id: 'classic', name: 'Modern Porcelain' },
  { id: 'gold', name: '24K Golden Throne' },
  { id: 'smart', name: 'Tankless Smart Bidet' },
  { id: 'hover', name: 'Anti-Grav Hover Pod 2150' },
  { id: 'portal', name: 'Quantum Wormhole 3000' },
]

// Seats of the old places (rooms 55-68), kept out of TOILETS in the same way. Pictures of them are
// fetched with the stage (scenes.js); `stand` paints in until one is there.
export const ERA_TOILETS = [
  { id: 'eggshell', name: 'Giant Eggshell', stand: 'stone' },
  { id: 'bonepit', name: 'Bone-Rimmed Pit', stand: 'stone' },
  { id: 'limestone', name: 'Limestone Seat', stand: 'stone' },
  { id: 'brick', name: 'Fired-Brick Privy', stand: 'stone' },
  { id: 'kawaya', name: 'Cedar Kawaya', stand: 'outhouse' },
  { id: 'bamboo', name: 'Bamboo Perch', stand: 'outhouse' },
  { id: 'lacquer', name: 'Lacquer Bucket', stand: 'outhouse' },
  { id: 'glyph', name: 'Carved Stone Seat', stand: 'stone' },
  { id: 'closestool', name: 'Velvet Close Stool', stand: 'victorian' },
]
const ERA_STAND = Object.fromEntries(ERA_TOILETS.map((t) => [t.id, t.stand]))
export const isEraToilet = (id) => Object.hasOwn(ERA_STAND, id)
// The older seats of TOILETS that have a picture too; without it they are painted as ever.
export const PICTURED = ['stone', 'roman', 'medieval', 'outhouse', 'victorian']
export const hasPicture = (id) => isEraToilet(id) || PICTURED.includes(id)

// Used only by the Haunted Restroom; kept out of TOILETS so it never turns up anywhere else.
export const HAUNTED_TOILET = 'haunted'

// Surface material response for random splash deflection & particle bursts.
export const TOILET_MATERIALS = {
  haunted: {
    id: 'haunted',
    restitution: 0.42,
    scatter: 0.52,
    absorb: 0.24,
    fxCount: 10,
    bounceCount: 2,
    fxColors: ['#cfc9b4', '#8d7b55', '#e8e6da'],
  },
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
  medieval: {
    id: 'medieval',
    restitution: 0.3,
    scatter: 0.55,
    absorb: 0.36,
    fxCount: 10,
    bounceCount: 2,
    fxColors: ['#b8b2a6', '#7e7668', '#ffe8a3'],
  },
  outhouse: {
    id: 'outhouse',
    restitution: 0.34,
    scatter: 0.5,
    absorb: 0.32,
    fxCount: 10,
    bounceCount: 2,
    fxColors: ['#c48a52', '#8c5a2b', '#ffe699'],
  },
  squat: {
    id: 'squat',
    restitution: 0.68,
    scatter: 0.4,
    absorb: 0.08,
    fxCount: 13,
    bounceCount: 3,
    fxColors: ['#ffffff', '#94d6ff', '#fff0a8'],
  },
  gold: {
    id: 'gold',
    restitution: 0.72,
    scatter: 0.42,
    absorb: 0.06,
    fxCount: 14,
    bounceCount: 3,
    fxColors: ['#ffe873', '#ffbf2b', '#fffbe0'],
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
  eggshell: {
    id: 'eggshell',
    restitution: 0.5,
    scatter: 0.5,
    absorb: 0.2,
    fxCount: 11,
    bounceCount: 2,
    fxColors: ['#f3ead2', '#cbb994', '#7f9a54'],
  },
  bonepit: {
    id: 'bonepit',
    restitution: 0.28,
    scatter: 0.6,
    absorb: 0.4,
    fxCount: 9,
    bounceCount: 2,
    fxColors: ['#e8dcc0', '#8a6b48', '#5a4632'],
  },
  limestone: {
    id: 'limestone',
    restitution: 0.42,
    scatter: 0.52,
    absorb: 0.3,
    fxCount: 10,
    bounceCount: 2,
    fxColors: ['#efe6d0', '#c4b291', '#fff0b8'],
  },
  brick: {
    id: 'brick',
    restitution: 0.36,
    scatter: 0.55,
    absorb: 0.34,
    fxCount: 10,
    bounceCount: 2,
    fxColors: ['#d0815a', '#8c4a30', '#ffd9a0'],
  },
  kawaya: {
    id: 'kawaya',
    restitution: 0.34,
    scatter: 0.5,
    absorb: 0.32,
    fxCount: 10,
    bounceCount: 2,
    fxColors: ['#b98a5a', '#6b4526', '#ffe699'],
  },
  bamboo: {
    id: 'bamboo',
    restitution: 0.38,
    scatter: 0.56,
    absorb: 0.26,
    fxCount: 11,
    bounceCount: 2,
    fxColors: ['#d9c27a', '#8c7a3a', '#fff0b8'],
  },
  lacquer: {
    id: 'lacquer',
    restitution: 0.5,
    scatter: 0.46,
    absorb: 0.14,
    fxCount: 12,
    bounceCount: 3,
    fxColors: ['#e0533a', '#f2c46a', '#fff4dc'],
  },
  glyph: {
    id: 'glyph',
    restitution: 0.26,
    scatter: 0.6,
    absorb: 0.42,
    fxCount: 9,
    bounceCount: 2,
    fxColors: ['#9aa58c', '#5f8f45', '#ffe8a3'],
  },
  closestool: {
    id: 'closestool',
    restitution: 0.58,
    scatter: 0.46,
    absorb: 0.12,
    fxCount: 12,
    bounceCount: 3,
    fxColors: ['#ffffff', '#f2d478', '#d8647a'],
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

// Era- and culture-appropriate toilet pools for every room.
const ROOM_TOILET_POOLS = {
  0: ['outhouse', 'squat', 'classic'],
  1: ['smart', 'squat', 'classic'],
  2: ['outhouse', 'victorian', 'squat'],
  3: ['smart', 'gold', 'classic'],
  4: ['stone', 'roman', 'medieval'],
  5: ['outhouse', 'medieval', 'classic'],
  6: ['smart', 'classic', 'gold'],
  7: ['stone', 'roman', 'squat'],
  8: ['classic', 'smart', 'hover'],
  9: ['classic', 'victorian', 'gold'],
  10: ['outhouse', 'victorian', 'gold'],
  11: ['smart', 'gold', 'classic'],
  12: ['classic', 'squat', 'smart'],
  13: ['hover', 'portal', 'smart'],
  14: ['stone', 'medieval', 'smart'],
  15: ['stone', 'roman', 'outhouse'],
  16: ['outhouse', 'victorian', 'medieval'],
  17: ['smart', 'hover', 'portal'],
  18: ['classic', 'squat', 'victorian'],
  19: ['hover', 'portal', 'smart'],
  20: ['classic', 'smart', 'squat'],
  21: ['smart', 'gold', 'hover'],
  22: ['stone', 'roman', 'medieval'],
  23: ['roman', 'squat', 'smart'],
  24: ['outhouse', 'classic', 'smart'],
  25: ['classic', 'smart', 'squat'],
  26: ['classic', 'smart', 'squat'],
  27: ['outhouse', 'victorian', 'classic'],
  28: ['classic', 'hover', 'smart'],
  29: ['outhouse', 'squat', 'classic'],
  30: ['classic', 'smart', 'hover'],
  31: ['classic', 'outhouse', 'victorian'],
  32: ['stone', 'roman', 'outhouse'],
  33: ['victorian', 'gold', 'medieval'],
  34: ['hover', 'portal', 'smart'],
  35: ['classic', 'squat', 'smart'],
  36: ['hover', 'portal', 'smart'],
  37: ['outhouse', 'squat', 'gold'],
  38: ['classic', 'victorian', 'smart'],
  39: ['smart', 'hover', 'classic'],
  40: ['outhouse', 'squat', 'classic'],
  41: ['smart', 'squat', 'classic'],
  42: [HAUNTED_TOILET],
  43: ['classic', 'smart', 'squat'],
  44: ['classic', 'smart', 'gold'],
  45: ['victorian', 'classic', 'gold'],
  46: ['stone', 'roman', 'gold'],
  47: ['victorian', 'classic', 'gold'],
  48: ['classic', 'smart', 'squat'],
  49: ['outhouse', 'squat', 'classic'],
  50: ['medieval', 'stone', 'outhouse'],
  51: ['classic', 'smart', 'victorian'],
  52: ['classic', 'squat', 'smart'],
  53: ['victorian', 'classic', 'gold'],
  54: ['smart', 'classic', 'roman'],
  55: ['eggshell'],
  56: ['bonepit', 'stone'],
  57: ['stone', 'bonepit'],
  58: ['limestone'],
  59: ['brick', 'limestone'],
  60: ['roman'],
  61: ['outhouse'],
  62: ['medieval'],
  63: ['kawaya'],
  64: ['bamboo'],
  65: ['lacquer'],
  66: ['glyph'],
  67: ['closestool'],
  68: ['victorian'],
  69: ['classic', 'smart', 'squat'],
  70: ['classic', 'squat', 'smart'],
  71: ['smart', 'classic', 'gold'],
  72: ['classic', 'smart', 'squat'],
  73: ['squat', 'classic', 'smart'],
  74: ['smart', 'classic', 'gold'],
  75: ['squat', 'classic', 'smart'],
  76: ['classic', 'squat', 'smart'],
  77: ['smart', 'classic', 'squat'],
  78: ['gold', 'classic', 'smart'],
  79: ['classic', 'smart', 'gold'],
  80: ['smart', 'gold', 'classic'],
  81: ['classic', 'smart', 'gold'],
}
export const toiletPool = (room) => ROOM_TOILET_POOLS[room] || TOILETS.map((t) => t.id)

export function toiletForRoom(room, prevId, rand = Math.random) {
  const base = toiletPool(room)
  const pool = base.filter((id) => id !== prevId)
  const choices = pool.length ? pool : base
  return choices[Math.floor(rand() * choices.length) % choices.length]
}

export function toiletName(id, lang = 'en') {
  const names = TOILET_NAMES[normalizeLang(lang)]
  return names[id] || names.classic
}

const cache = new Map()
// Set while a skin is painted without its raised lid (lid stages draw a moving one instead).
let lidless = false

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
  if (!lidless) {
    c.beginPath()
    c.ellipse(398, 224, 32, 122, -0.14, 0, Math.PI * 2)
    c.fillStyle = grad(c, 366, 102, 430, 346, ['#9c5d32', '#6b3918', '#381b0a'])
    c.fill()
    c.lineWidth = 4.5
    c.strokeStyle = '#291408'
    c.stroke()
  }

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

function drawMedieval(c) {
  // MEDIEVAL CASTLE GARDEROBE: Carved stone bench, iron-strapped timber seat, recessed wall niche.
  // Rear stone castle corbel block
  c.beginPath()
  c.roundRect(416, 188, 138, 400, [14, 14, 4, 4])
  c.fillStyle = grad(c, 416, 188, 554, 588, ['#8f8a80', '#69645b', '#47433c', '#2e2b26'])
  c.fill()
  c.lineWidth = 5
  c.strokeStyle = '#211e1a'
  c.stroke()
  // Stone masonry courses
  c.strokeStyle = '#2f2b25aa'
  c.lineWidth = 2.6
  for (let y = 240; y < 580; y += 52) {
    c.beginPath()
    c.moveTo(418, y)
    c.lineTo(552, y)
    c.stroke()
  }
  // Carved timber garderobe bench box
  c.beginPath()
  c.roundRect(112, 366, 396, 224, [10, 10, 4, 4])
  c.fillStyle = grad(c, 112, 366, 508, 590, ['#9c8f7d', '#756b5d', '#4d463d'])
  c.fill()
  c.lineWidth = 5.5
  c.strokeStyle = '#211e1a'
  c.stroke()
  // Stone arch corbel cut
  c.beginPath()
  c.arc(260, 590, 96, Math.PI, 0)
  c.fillStyle = '#26221e'
  c.fill()
  c.strokeStyle = '#4a453c'
  c.lineWidth = 4
  c.stroke()
  // Iron bracket straps with studs
  for (const bx of [154, 424]) {
    c.fillStyle = '#333840'
    c.fillRect(bx, 376, 18, 128)
    for (const sy of [394, 434, 474]) {
      c.beginPath()
      c.arc(bx + 9, sy, 3.5, 0, Math.PI * 2)
      c.fillStyle = '#c4a86e'
      c.fill()
    }
  }
  // Heavy dark oak bench rim
  c.beginPath()
  c.ellipse(260, 342, 170, 33, 0, 0, Math.PI * 2)
  c.fillStyle = grad(c, 90, 314, 430, 370, ['#875a36', '#5e3c22', '#382110'])
  c.fill()
  c.lineWidth = 5
  c.strokeStyle = '#211408'
  c.stroke()
  // Dark water pit opening
  c.beginPath()
  c.ellipse(260, 344, 132, 22, 0, 0, Math.PI * 2)
  c.fillStyle = grad(c, 260, 322, 260, 366, ['#113640', '#246c7d', '#7cccd8'])
  c.fill()
  c.lineWidth = 3.5
  c.strokeStyle = '#211408'
  c.stroke()
}

function drawOuthouse(c) {
  // RUSTIC TIMBER OUTHOUSE BENCH: Warm weathered cedar boards, iron nails, crescent backrest.
  // Low plank backrest with carved crescent moon
  c.beginPath()
  c.roundRect(434, 228, 108, 362, [10, 10, 2, 2])
  c.fillStyle = grad(c, 434, 228, 542, 590, ['#b57b45', '#87562c', '#573419'])
  c.fill()
  c.lineWidth = 5
  c.strokeStyle = '#2e1a0b'
  c.stroke()
  // Crescent cutout hint
  c.save()
  c.fillStyle = '#2e1a0b'
  c.beginPath()
  c.arc(492, 278, 22, 0.4, Math.PI * 1.65, false)
  c.arc(500, 274, 17, Math.PI * 1.55, 0.55, true)
  c.closePath()
  c.fill()
  c.restore()
  // Wooden privy box base
  c.beginPath()
  c.roundRect(88, 346, 412, 244, [12, 12, 4, 4])
  c.fillStyle = grad(c, 88, 346, 500, 590, ['#c98f55', '#966335', '#613c1d'])
  c.fill()
  c.lineWidth = 5.5
  c.strokeStyle = '#2e1a0b'
  c.stroke()
  // Vertical plank grooves
  c.strokeStyle = '#3d220e88'
  c.lineWidth = 3
  for (let x = 148; x < 480; x += 62) {
    c.beginPath()
    c.moveTo(x, 354)
    c.lineTo(x, 586)
    c.stroke()
  }
  // Wooden plank lid rim
  c.beginPath()
  c.ellipse(260, 342, 170, 33, 0, 0, Math.PI * 2)
  c.fillStyle = grad(c, 90, 314, 430, 370, ['#dfa566', '#a86e39', '#6e431f'])
  c.fill()
  c.lineWidth = 5
  c.strokeStyle = '#2e1a0b'
  c.stroke()
  // Rustic water opening
  c.beginPath()
  c.ellipse(260, 344, 132, 22, 0, 0, Math.PI * 2)
  c.fillStyle = grad(c, 260, 322, 260, 366, ['#114a60', '#2b95b5', '#9ee6f5'])
  c.fill()
  c.lineWidth = 3.5
  c.strokeStyle = '#2e1a0b'
  c.stroke()
}

function drawSquat(c) {
  // ASIAN CERAMIC BASIN (Washiki style): Tiled step platform, cobalt-trimmed porcelain rim, curved front hood, chrome flush pipe.
  // Stepped glazed tile plinth base
  c.beginPath()
  c.roundRect(76, 366, 438, 224, [14, 14, 4, 4])
  c.fillStyle = grad(c, 76, 366, 514, 590, ['#eef5f8', '#cbdce4', '#9cb4c2'])
  c.fill()
  c.lineWidth = 5
  c.strokeStyle = '#2c485c'
  c.stroke()
  // Subtle tile grid lines
  c.strokeStyle = '#688ca055'
  c.lineWidth = 2
  for (let y = 420; y < 580; y += 56) {
    c.beginPath()
    c.moveTo(80, y)
    c.lineTo(510, y)
    c.stroke()
  }
  for (let x = 156; x < 480; x += 80) {
    c.beginPath()
    c.moveTo(x, 370)
    c.lineTo(x, 586)
    c.stroke()
  }
  // Curved porcelain splash hood at rear
  c.beginPath()
  c.moveTo(392, 344)
  c.quadraticCurveTo(418, 272, 466, 278)
  c.quadraticCurveTo(506, 286, 502, 368)
  c.lineTo(392, 368)
  c.closePath()
  c.fillStyle = grad(c, 392, 274, 504, 368, ['#ffffff', '#dcebf2', '#9ab8c7'])
  c.fill()
  c.lineWidth = 5
  c.strokeStyle = '#2c485c'
  c.stroke()
  // Chrome flush valve stem
  c.fillStyle = grad(c, 456, 232, 476, 282, ['#5c6e78', '#f0f7fa', '#7f94a0'])
  c.fillRect(458, 236, 16, 46)
  // Cobalt-trimmed oval ceramic rim
  c.beginPath()
  c.ellipse(260, 342, 168, 32, 0, 0, Math.PI * 2)
  c.fillStyle = grad(c, 92, 314, 428, 370, ['#ffffff', '#d6ecf7', '#2f6da8'])
  c.fill()
  c.lineWidth = 5
  c.strokeStyle = '#1f446b'
  c.stroke()
  // Clean water basin
  c.beginPath()
  c.ellipse(260, 344, 132, 22, 0, 0, Math.PI * 2)
  c.fillStyle = grad(c, 260, 322, 260, 366, ['#0b5e85', '#2bb5e0', '#b0f4ff'])
  c.fill()
  c.lineWidth = 3.5
  c.strokeStyle = '#1f446b'
  c.stroke()
}

function drawGold(c) {
  // 24K ROYAL GOLDEN THRONE: Brushed gold cistern, crimson velvet crest, gleaming sculpted bowl.
  // Tall golden cistern tank
  c.beginPath()
  c.roundRect(410, 48, 178, 322, [22, 22, 12, 12])
  c.fillStyle = grad(c, 410, 48, 588, 370, ['#fff6b0', '#f7c838', '#c2830e', '#754b04'])
  c.fill()
  c.lineWidth = 5.5
  c.strokeStyle = '#472c02'
  c.stroke()
  // Crimson velvet inlay & crown cap
  c.fillStyle = '#9e1928'
  c.beginPath()
  c.roundRect(434, 86, 130, 118, 12)
  c.fill()
  c.lineWidth = 3.5
  c.strokeStyle = '#ffd95e'
  c.stroke()
  // Ruby-tipped flush handle
  c.fillStyle = '#f7c838'
  c.fillRect(390, 96, 30, 12)
  c.beginPath()
  c.arc(388, 102, 10, 0, Math.PI * 2)
  c.fillStyle = '#e81e3f'
  c.fill()
  c.strokeStyle = '#472c02'
  c.lineWidth = 2.5
  c.stroke()
  // Ornate golden pedestal
  c.beginPath()
  c.moveTo(192, 444)
  c.quadraticCurveTo(186, 526, 208, 588)
  c.lineTo(498, 588)
  c.quadraticCurveTo(516, 480, 496, 356)
  c.lineTo(240, 356)
  c.closePath()
  c.fillStyle = grad(c, 188, 356, 514, 588, ['#fff3a8', '#e6b229', '#a66d08', '#5e3c03'])
  c.fill()
  c.lineWidth = 5.5
  c.strokeStyle = '#472c02'
  c.stroke()
  // Sculpted golden bowl
  c.beginPath()
  c.moveTo(86, 342)
  c.quadraticCurveTo(96, 434, 174, 466)
  c.lineTo(448, 456)
  c.lineTo(466, 342)
  c.closePath()
  c.fillStyle = grad(c, 86, 342, 466, 466, ['#fff9cc', '#f2bf2c', '#b3750b', '#664104'])
  c.fill()
  c.lineWidth = 5.5
  c.strokeStyle = '#472c02'
  c.stroke()
  // Raised gleaming golden lid
  if (!lidless) {
    c.beginPath()
    c.ellipse(394, 224, 30, 122, -0.14, 0, Math.PI * 2)
    c.fillStyle = grad(c, 364, 102, 424, 346, ['#fff5b0', '#e8b322', '#8a5906'])
    c.fill()
    c.lineWidth = 4.5
    c.strokeStyle = '#472c02'
    c.stroke()
  }
  // Rim & sparkling royal blue basin
  c.beginPath()
  c.ellipse(260, 342, 168, 32, 0, 0, Math.PI * 2)
  c.fillStyle = grad(c, 92, 314, 428, 370, ['#fffce0', '#f5c22e', '#8c5c05'])
  c.fill()
  c.lineWidth = 5
  c.strokeStyle = '#472c02'
  c.stroke()
  c.beginPath()
  c.ellipse(260, 344, 132, 22, 0, 0, Math.PI * 2)
  c.fillStyle = grad(c, 260, 322, 260, 366, ['#0b5880', '#24b5e6', '#b8f7ff'])
  c.fill()
  c.lineWidth = 3.5
  c.strokeStyle = '#ffd95e'
  c.stroke()
}

// The porcelain photo sprite without its raised lid: cut the lid away, then fill the hole behind
// it with the tank it was hiding.
function drawOpenClassic(c, img) {
  c.drawImage(img, 0, 0, 640, 640)
  c.globalCompositeOperation = 'destination-out'
  c.beginPath()
  c.moveTo(398, 42)
  c.bezierCurveTo(372, 46, 358, 90, 362, 140)
  c.bezierCurveTo(368, 222, 394, 304, 434, 328)
  c.bezierCurveTo(462, 340, 472, 312, 468, 260)
  c.bezierCurveTo(464, 190, 444, 100, 420, 58)
  c.bezierCurveTo(414, 48, 406, 42, 398, 42)
  c.fill()
  c.globalCompositeOperation = 'destination-over'
  // Tank lid (drawn first, so it stays in front of the body with destination-over).
  c.beginPath()
  c.moveTo(402, 46)
  c.lineTo(512, 35)
  c.lineTo(592, 110)
  c.quadraticCurveTo(597, 126, 584, 129)
  c.lineTo(474, 137)
  c.quadraticCurveTo(462, 130, 454, 116)
  c.closePath()
  c.fillStyle = grad(c, 410, 36, 560, 137, ['#eef2ee', '#dde2dd', '#b9bfba'])
  c.fill()
  c.beginPath()
  c.roundRect(420, 112, 163, 240, 20)
  c.fillStyle = grad(c, 420, 0, 583, 0, ['#8f9791', '#c9cfc9', '#e8ebe6', '#d3d8d2'])
  c.fill()
  c.globalCompositeOperation = 'source-over'
}

// A long-neglected washroom fixture: yellowed, crazed porcelain, limescale and a rusted pipe.
function drawHaunted(c) {
  const ink = '#2b261c'
  const piece = (path, fill, lw = 4.5) => {
    c.beginPath()
    path()
    c.closePath()
    c.fillStyle = fill
    c.fill()
    c.lineWidth = lw
    c.strokeStyle = ink
    c.stroke()
  }
  // Tank and its chipped lid.
  piece(() => c.roundRect(436, 112, 142, 250, 14), grad(c, 436, 112, 578, 362, ['#cfc8ac', '#a89f80', '#6f664c']))
  piece(() => {
    c.moveTo(424, 88)
    c.lineTo(588, 80)
    c.lineTo(592, 118)
    c.lineTo(540, 122)
    c.lineTo(528, 112)
    c.lineTo(514, 124)
    c.lineTo(426, 124)
  }, grad(c, 424, 80, 590, 124, ['#d8d2b8', '#9d9576']))
  // Rusty supply pipe and handle.
  piece(() => c.roundRect(586, 300, 16, 290, 5), grad(c, 586, 0, 602, 0, ['#4a2c18', '#a9683a', '#3a2214']), 3)
  piece(() => c.roundRect(566, 300, 32, 14, 5), '#6e4224', 3)
  piece(() => c.roundRect(418, 150, 30, 11, 5), '#7d6a4a', 3)
  // Pedestal and bowl.
  piece(() => {
    c.moveTo(196, 448)
    c.quadraticCurveTo(206, 520, 176, 590)
    c.lineTo(452, 590)
    c.quadraticCurveTo(424, 520, 430, 436)
  }, grad(c, 180, 440, 450, 590, ['#c9c1a3', '#988f70', '#575039']))
  piece(() => {
    c.moveTo(92, 342)
    c.quadraticCurveTo(100, 440, 196, 470)
    c.quadraticCurveTo(300, 488, 398, 452)
    c.lineTo(470, 396)
    c.lineTo(520, 366)
    c.lineTo(520, 340)
    c.lineTo(428, 342)
  }, grad(c, 92, 342, 470, 486, ['#ded7bc', '#b3aa89', '#6d654b']))
  // Rust and water stains running down.
  for (const [x, y, w, h] of [[150, 372, 14, 74], [214, 380, 7, 52], [352, 374, 18, 66], [468, 210, 10, 120], [512, 130, 6, 90], [300, 500, 26, 70]]) {
    c.fillStyle = grad(c, x, y, x, y + h, ['rgba(120,82,32,0.6)', 'rgba(120,82,32,0.25)', 'rgba(120,82,32,0)'])
    c.beginPath()
    c.ellipse(x, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2)
    c.fill()
  }
  // Hairline cracks.
  c.strokeStyle = '#37301f'
  c.lineWidth = 2.6
  for (const line of [
    [[122, 382], [142, 402], [138, 416], [160, 436], [158, 448]],
    [[142, 402], [170, 406]],
    [[486, 130], [500, 176], [490, 204], [512, 252], [508, 270]],
    [[500, 176], [524, 190]],
    [[268, 484], [280, 520], [268, 544], [286, 590]],
    [[398, 376], [382, 404], [396, 424]],
  ]) {
    c.beginPath()
    for (const [x, y] of line) c.lineTo(x, y)
    c.stroke()
  }
  // Grimy rim and dark, murky water.
  piece(() => c.ellipse(260, 342, 168, 32, 0, 0, Math.PI * 2), grad(c, 92, 314, 428, 370, ['#e6e0c6', '#bab190', '#6f664a']), 5)
  c.beginPath()
  c.ellipse(260, 344, 132, 22, 0, 0, Math.PI * 2)
  c.fillStyle = grad(c, 260, 322, 260, 366, ['#0b120f', '#22332b', '#4d6150'])
  c.fill()
  c.lineWidth = 4
  c.strokeStyle = '#5b4a2a'
  c.stroke()
}

const RENDERERS = {
  haunted: drawHaunted,
  stone: drawStone,
  roman: drawRoman,
  medieval: drawMedieval,
  outhouse: drawOuthouse,
  squat: drawSquat,
  victorian: drawVictorian,
  gold: drawGold,
  smart: drawSmart,
  hover: drawHover,
  portal: drawPortal,
}

function renderSkin(id, fn = RENDERERS[id]) {
  const canvas = makeCanvas()
  if (!canvas) return null
  if (!fn) return null
  const c = canvas.getContext('2d')
  c.lineJoin = 'round'
  c.lineCap = 'round'
  fn(c)
  return canvas
}

// `picture` is the rendered seat once it has been fetched; without it one is painted.
export function toiletSprite(id, classicImg, noLid = false, picture = null) {
  if (picture) return picture
  if (isEraToilet(id)) id = ERA_STAND[id]
  const classic = !id || id === 'classic'
  if (classic && (!noLid || !(classicImg?.naturalWidth || classicImg?.width))) return classicImg
  const key = (classic ? 'classic' : id) + (noLid ? ':open' : '')
  if (cache.has(key)) return cache.get(key)
  lidless = noLid
  const sprite = classic ? renderSkin(id, (c) => drawOpenClassic(c, classicImg)) : renderSkin(id)
  lidless = false
  if (!sprite) return classicImg
  cache.set(key, sprite)
  return sprite
}
