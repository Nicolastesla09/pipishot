// Collision obstacles drawn as believable bathroom architecture: a timber soffit beam, a tiled
// partition, a glass splash deflector, a tiled pillar and a tiled step. The artwork is static, so
// it is painted once into an offscreen canvas (see stamp) and only the wet hit flash is per frame.
import { contact, prng, stamp } from './paint.js'
import { OBSTACLE_KINDS, drawObstacle } from './obstacles.js'
import { pictureRoom } from './scenes.js'
import { arenaWidth } from './camera.js'

const BASE_TILE = {
  wall: { hi: '#d3f0ec', mid: '#97d2cb', lo: '#62aaa6', grout: '#3e6e70' },
  side: { hi: '#6fa7a3', mid: '#548f8d', lo: '#3f7476', grout: '#2c5557' },
  edge: { hi: '#f1fbf8', mid: '#c7e7e2', lo: '#a0cec8', grout: '#5d8a8b' },
  band: { hi: '#3f949c', mid: '#2b7880', lo: '#1c5a62', grout: '#1c3f45' },
  bandSide: { hi: '#2c6e76', mid: '#205a62', lo: '#16444b', grout: '#123238' },
  cream: { hi: '#faf3e2', mid: '#e7dbc2', lo: '#cdbc98', grout: '#a29478' },
  creamSide: { hi: '#cdbf9f', mid: '#b8a883', lo: '#9d8c68', grout: '#7d7058' },
}
const STEEL = {
  skirt: ['#8d9d9b', '#697b79', '#475a5c'],
  skirt2: ['#7b8c8a', '#566866'],
  skirtLine: '#2d3b3c',
  cap: ['#8a9697', '#e6ecec', '#b9c3c3', '#f4f7f6', '#8d9a9b'],
  capLine: '#3d4a4c',
}
const CEIL_WOOD = {
  plaster: ['#b3a894', '#d3c8b3', '#e8decc'],
  panel: ['#c9a06d', '#ab7c4c', '#835a33', '#5e3d20'],
  led: ['#ffe9b0', '#fffbe8'],
}
const GLASS = ['rgba(226,253,249,0.72)', 'rgba(128,210,210,0.5)', 'rgba(70,160,170,0.62)']
// Colour sets: every palette entry carries its surface `kind`, which tiles() uses for surface detail.
const mk = (kind, pals, accent) => {
  const out = {}
  for (const [k, v] of Object.entries(pals)) out[k] = { ...v, kind, accent }
  return out
}
function theme(id, kind, pals, extra = {}) {
  return { id, kind, every: 5, ...STEEL, ceil: CEIL_WOOD, glass: GLASS, ...mk(kind, pals, extra.accent), ...extra }
}
const THEMES = {
  tile: theme('tile', 'tile', BASE_TILE),
  // Brushed steel plates with rivets: spaceship, moon base, factory, subway, rooftop.
  metal: theme(
    'metal',
    'metal',
    {
      wall: { hi: '#c3ced8', mid: '#8795a4', lo: '#5a6776', grout: '#2a323c' },
      side: { hi: '#7a8898', mid: '#5f6d7d', lo: '#444f5c', grout: '#202830' },
      edge: { hi: '#e6edf3', mid: '#b3c0cc', lo: '#8896a4', grout: '#3b4652' },
      band: { hi: '#e1a84a', mid: '#c4872a', lo: '#8c5c14', grout: '#3a2810' },
      bandSide: { hi: '#a8782e', mid: '#8a601e', lo: '#5c3f10', grout: '#2c1e08' },
      cream: { hi: '#c9d3dc', mid: '#9aa8b6', lo: '#6d7b8a', grout: '#303a44' },
      creamSide: { hi: '#8796a6', mid: '#6c7a89', lo: '#4d5967', grout: '#252d36' },
    },
    {
      ceil: { plaster: ['#46515e', '#5d6a79', '#738190'], panel: ['#8995a3', '#667483', '#46525f', '#2c3540'], led: ['#8ef2ff', '#e8fdff'] },
      glass: ['rgba(200,236,255,0.7)', 'rgba(120,184,230,0.5)', 'rgba(70,130,190,0.62)'],
      skirt: ['#7b8794', '#556170', '#38424e'],
      skirt2: ['#697583', '#46515e'],
      cap: ['#6f7b88', '#dde5ec', '#a9b5c1', '#eef3f7', '#7a8693'],
    },
  ),
  // Translucent blue ice blocks with cracks and frost.
  ice: theme(
    'ice',
    'ice',
    {
      wall: { hi: '#f2fcff', mid: '#bfe8f7', lo: '#84c6e6', grout: '#e1f6ff' },
      side: { hi: '#9fd4ec', mid: '#74b8dc', lo: '#4f98c2', grout: '#bfe6f6' },
      edge: { hi: '#ffffff', mid: '#dcf4fc', lo: '#a9dcf0', grout: '#e8f8ff' },
      band: { hi: '#7fc0e6', mid: '#58a2d2', lo: '#3a80b0', grout: '#c9ecfa' },
      bandSide: { hi: '#5aa4cf', mid: '#4088b8', lo: '#2c6a94', grout: '#a9d8ee' },
      cream: { hi: '#f4fdff', mid: '#cdeefa', lo: '#9ad2ea', grout: '#e1f6ff' },
      creamSide: { hi: '#a8d8ee', mid: '#82c0e0', lo: '#5ea2c8', grout: '#c9ecfa' },
    },
    {
      ceil: { plaster: ['#9ccae0', '#c3e4f2', '#e3f6fd'], panel: ['#d7f1fb', '#a6d8ee', '#6fb4d8', '#4f94bc'], led: ['#c8f3ff', '#ffffff'] },
      glass: ['rgba(235,250,255,0.78)', 'rgba(150,215,240,0.55)', 'rgba(90,170,215,0.66)'],
      skirt: ['#a9d4e8', '#7db7d6', '#5693b6'],
      skirt2: ['#8dc3de', '#68a6c8'],
      skirtLine: '#2f6a8c',
      cap: ['#9cc9e0', '#f4fdff', '#cbe9f6', '#ffffff', '#a2cfe4'],
      capLine: '#386f90',
    },
  ),
  // Ship-deck planks, maple boards and garden timber.
  wood: theme(
    'wood',
    'wood',
    {
      wall: { hi: '#dcab6e', mid: '#b47d46', lo: '#82552d', grout: '#3a2210' },
      side: { hi: '#a8733c', mid: '#8a5b2e', lo: '#63401f', grout: '#2c1a0a' },
      edge: { hi: '#ecc088', mid: '#c99358', lo: '#9a6a38', grout: '#4a2f16' },
      band: { hi: '#6e4a26', mid: '#563819', lo: '#3c2610', grout: '#22140a' },
      bandSide: { hi: '#4e341a', mid: '#3c2810', lo: '#2a1b0a', grout: '#190f06' },
      cream: { hi: '#e6bd83', mid: '#c4915a', lo: '#94693a', grout: '#4a2f16' },
      creamSide: { hi: '#b78247', mid: '#946632', lo: '#6c4824', grout: '#34200e' },
    },
    {
      ceil: { plaster: ['#8c7656', '#a89270', '#c2ab86'], panel: ['#b98a52', '#97683a', '#704a26', '#4c3016'], led: ['#ffd98a', '#fff1c8'] },
      skirt: ['#8a6038', '#664323', '#472d14'],
      skirt2: ['#76512c', '#553819'],
      skirtLine: '#2a1a0a',
      cap: ['#7a5230', '#d9a86c', '#b0803f', '#e8c088', '#7a5230'],
      capLine: '#3a2210',
    },
  ),
  // Sandstone (desert), basalt with lava seams (volcano) and moss-covered temple blocks (jungle).
  sandstone: theme(
    'sandstone',
    'stone',
    {
      wall: { hi: '#ecd3a0', mid: '#cfae74', lo: '#a68248', grout: '#6a5128' },
      side: { hi: '#b9955a', mid: '#9a7840', lo: '#745a2c', grout: '#4a3818' },
      edge: { hi: '#f4e1b8', mid: '#dcbc84', lo: '#b69258', grout: '#7a5f32' },
      band: { hi: '#b88a4a', mid: '#98692c', lo: '#6c4616', grout: '#40280c' },
      bandSide: { hi: '#8a6230', mid: '#6e481c', lo: '#4c300e', grout: '#2c1a06' },
      cream: { hi: '#f0dcae', mid: '#d6b57c', lo: '#ad8a50', grout: '#6a5128' },
      creamSide: { hi: '#bf9d62', mid: '#a1804a', lo: '#7a5c2e', grout: '#4a3818' },
    },
    { ceil: { plaster: ['#a98b58', '#c8aa74', '#e2c898'], panel: ['#c9a468', '#a98042', '#7c5a28', '#543a14'], led: ['#ffd98a', '#fff1c8'] }, skirt: ['#a8884e', '#82642f', '#5a4219'], skirt2: ['#94763c', '#6e5424'], skirtLine: '#3a2810', cap: ['#8a6a38', '#e2c690', '#bd9a60', '#efd9aa', '#8a6a38'], capLine: '#4a3418' },
  ),
  basalt: theme(
    'basalt',
    'stone',
    {
      wall: { hi: '#6e6a70', mid: '#4a474f', lo: '#2e2c33', grout: '#120f12' },
      side: { hi: '#46434a', mid: '#322f36', lo: '#201e24', grout: '#0c0a0d' },
      edge: { hi: '#8a868e', mid: '#605c66', lo: '#403d46', grout: '#1a161a' },
      band: { hi: '#7a3a22', mid: '#5a2614', lo: '#3a1408', grout: '#1a0a04' },
      bandSide: { hi: '#522616', mid: '#3a180c', lo: '#240e06', grout: '#120602' },
      cream: { hi: '#7c7880', mid: '#56535b', lo: '#3a3840', grout: '#161216' },
      creamSide: { hi: '#504d55', mid: '#3a373f', lo: '#26242a', grout: '#0e0c10' },
    },
    { accent: '#ff6a1a', ceil: { plaster: ['#2a2428', '#3c343a', '#51474f'], panel: ['#5a5058', '#443c44', '#2e282e', '#1c181c'], led: ['#ff8a3a', '#ffd9a8'] }, skirt: ['#4a464e', '#34313a', '#201e24'], skirt2: ['#3c3942', '#2a2830'], skirtLine: '#100c10', cap: ['#3c3640', '#8a808c', '#5e5662', '#9a909c', '#3c3640'], capLine: '#140e14' },
  ),
  mossy: theme(
    'mossy',
    'stone',
    {
      wall: { hi: '#aab59a', mid: '#7e8c6e', lo: '#566448', grout: '#2c3622' },
      side: { hi: '#6f7c60', mid: '#566348', lo: '#3c4630', grout: '#1e2616' },
      edge: { hi: '#c6d0b4', mid: '#98a688', lo: '#6c7a5c', grout: '#3a4630' },
      band: { hi: '#5f8a4a', mid: '#46703a', lo: '#2e5026', grout: '#16280f' },
      bandSide: { hi: '#42683a', mid: '#335228', lo: '#223a1a', grout: '#0f1c0b' },
      cream: { hi: '#b8c2a6', mid: '#8c9a7a', lo: '#647252', grout: '#34402a' },
      creamSide: { hi: '#7a8868', mid: '#5f6c4e', lo: '#444f38', grout: '#232c1a' },
    },
    { accent: '#4f9a46', ceil: { plaster: ['#4a5a3c', '#627452', '#7e9068'], panel: ['#8a9878', '#65754f', '#46563a', '#2c3a22'], led: ['#c8f0a0', '#f2ffd8'] }, skirt: ['#667456', '#4c5a3e', '#34402a'], skirt2: ['#586648', '#404c32'], skirtLine: '#1c2614', cap: ['#56664a', '#b9c6a6', '#8a9a76', '#cbd8b8', '#56664a'], capLine: '#222e18' },
  ),
  // Dark panels edged in glowing neon tubes.
  neon: theme(
    'neon',
    'neon',
    {
      wall: { hi: '#454b78', mid: '#2c3158', lo: '#1a1d3a', grout: '#080a1a' },
      side: { hi: '#2c3158', mid: '#1f2344', lo: '#13152c', grout: '#05060f' },
      edge: { hi: '#6068a0', mid: '#444b82', lo: '#2c3260', grout: '#0c0e24' },
      band: { hi: '#7a2a8a', mid: '#561a68', lo: '#36104a', grout: '#14061e' },
      bandSide: { hi: '#52206a', mid: '#3a1650', lo: '#260e38', grout: '#0e0414' },
      cream: { hi: '#4e5486', mid: '#343a66', lo: '#222648', grout: '#0a0c1e' },
      creamSide: { hi: '#323862', mid: '#262a4c', lo: '#181b34', grout: '#07081a' },
    },
    { accent: '#35f0ff', ceil: { plaster: ['#1a1d3a', '#252a52', '#313868'], panel: ['#4a5088', '#343a6a', '#222648', '#14162c'], led: ['#ff5df0', '#ffd0fb'] }, skirt: ['#3a4070', '#282c52', '#181a34'], skirt2: ['#303660', '#20244a'], skirtLine: '#080a1a', cap: ['#34406e', '#8ea0ff', '#5a68b0', '#b0bcff', '#34406e'], capLine: '#0a0c20' },
  ),
  // Candy-striped carnival boards.
  circus: theme(
    'circus',
    'circus',
    {
      wall: { hi: '#fff6e6', mid: '#f1dfc0', lo: '#d6bd98', grout: '#7a1c20' },
      side: { hi: '#e8d4b0', mid: '#cdb590', lo: '#aa9168', grout: '#5a1418' },
      edge: { hi: '#ffffff', mid: '#f8ecd4', lo: '#dec8a4', grout: '#8a2a2e' },
      band: { hi: '#ee5e5e', mid: '#d1313a', lo: '#9a1c24', grout: '#5a0e12' },
      bandSide: { hi: '#c4343a', mid: '#a0242c', lo: '#741018', grout: '#3a080c' },
      cream: { hi: '#fff6e6', mid: '#f1dfc0', lo: '#d6bd98', grout: '#7a1c20' },
      creamSide: { hi: '#e8d4b0', mid: '#cdb590', lo: '#aa9168', grout: '#5a1418' },
    },
    { every: 2, ceil: { plaster: ['#b83038', '#d6474e', '#ef6a6e'], panel: ['#f2e4c6', '#d8c49c', '#b09c74', '#7a6a48'], led: ['#ffe27a', '#fff6c8'] }, skirt: ['#c4323a', '#9a2028', '#6c141a'], skirt2: ['#aa282f', '#7c1a20'], skirtLine: '#3a080c', cap: ['#a8841e', '#ffe48a', '#e0b42e', '#fff0b0', '#a8841e'], capLine: '#5a4208' },
  ),
}
// The old places (rooms 55-68): no steel, no glass, no lamp strip. Beams and hung boards of wood, hide or
// bamboo, and walls of the stone or brick of the place.
const stone = (hi, mid, lo, grout) => ({ hi, mid, lo, grout })
function masonry(id, wall, side, edge, cap, more = {}) {
  const pals = { wall, side, edge, band: side, bandSide: side, cream: edge, creamSide: wall }
  return theme(id, 'stone', pals, {
    old: true, board: ['#dcab6e', '#b47d46', '#82552d', '#4e3018'],
    ceil: { plaster: [side.lo, side.mid, wall.mid], panel: ['#b98a52', '#97683a', '#704a26', '#4c3016'], led: CEIL_WOOD.led },
    skirt: [wall.mid, side.mid, side.lo], skirt2: [side.mid, side.lo], skirtLine: wall.grout,
    cap: [side.mid, edge.hi, wall.mid, edge.mid, side.mid], capLine: wall.grout, ...more,
  })
}
const timber = (id, base, board, poles = true) => ({ ...base, id, old: true, poles, board })
Object.assign(THEMES, {
  'old-wood': timber('old-wood', THEMES.wood, ['#c99358', '#8a5b2e', '#63401f', '#2c1a0a']),
  'old-moss': masonry('old-moss', stone('#8f9a72', '#6e7a55', '#4c573a', '#22281a'), stone('#69744f', '#515b3c', '#383f28', '#181c10'),
    stone('#b2bc92', '#89936a', '#5f6846', '#2e3420'), { board: ['#b98a52', '#86602f', '#5c3f1e', '#2a1c0c'] }),
  'old-sand': timber('old-sand', THEMES.sandstone, ['#dcab6e', '#b47d46', '#82552d', '#4e3018'], false),
  'old-grey': masonry('old-grey', stone('#aaa59a', '#817c72', '#5a564e', '#2c2a25'), stone('#77726a', '#5c5850', '#403d37', '#1e1c18'),
    stone('#c8c3b6', '#9c968a', '#6e695f', '#38352e')),
  'old-brick': masonry('old-brick', stone('#c7714c', '#a4523a', '#7a3826', '#d8c3a0'), stone('#98503a', '#7a3a28', '#56261a', '#a89274'),
    stone('#dc8e66', '#b86a48', '#8c4630', '#e4d2b0')),
  'old-marble': masonry('old-marble', stone('#f4efe2', '#d8d0bd', '#b0a58c', '#80745c'), stone('#c6bda8', '#a89e88', '#837963', '#5c5340'),
    stone('#fffdf5', '#ece5d3', '#c8bfa8', '#948a72')),
  'old-hide': masonry('old-hide', stone('#b98a62', '#8e6240', '#664228', '#2e1c0e'), stone('#8a6444', '#6b472c', '#4a2f1b', '#1e1208'),
    stone('#e8dcc0', '#c4b291', '#978462', '#4a3c24'), { board: ['#c59a72', '#9a6e4a', '#6e492e', '#3a2414'] }),
  'old-bamboo': timber('old-bamboo', masonry('old-bamboo', stone('#d9c57a', '#b29a4e', '#82702f', '#3c3210'), stone('#a89446', '#877430', '#5e501e', '#2a2208'),
    stone('#eede9c', '#cdb664', '#9c8840', '#4a3c14')), ['#e2cc7c', '#b8a04e', '#877432', '#463a12']),
})
THEMES['old-iron'] = { ...THEMES['old-brick'], id: 'old-iron', board: ['#6e6a70', '#46434a', '#2e2c33', '#141218'] }
// Which surface each room uses: metal on the spaceship, ice in the cold, planks on ships...
const ROOM_THEME = {
  0: 'wood', 1: 'neon', 2: 'wood', 3: 'tile', 4: 'sandstone', 5: 'ice', 6: 'ice', 7: 'basalt', 8: 'metal', 9: 'tile',
  10: 'circus', 11: 'neon', 12: 'metal', 13: 'metal', 14: 'ice', 15: 'mossy', 16: 'wood', 17: 'neon', 18: 'metal', 19: 'metal',
}
Object.assign(ROOM_THEME, {
  20: 'tile', 21: 'metal', 22: 'sandstone', 23: 'tile', 24: 'ice',
  25: 'tile', 26: 'tile', 27: 'circus', 28: 'metal', 29: 'moss',
  30: 'metal', 31: 'wood', 32: 'sandstone', 33: 'wood', 34: 'metal',
  35: 'ice', 36: 'metal', 37: 'moss', 38: 'metal', 39: 'ice', 40: 'wood', 41: 'wood', 42: 'moss',
  43: 'metal', 44: 'metal', 45: 'wood', 46: 'sandstone', 47: 'wood', 48: 'tile',
  49: 'wood', 50: 'wood', 51: 'wood', 52: 'tile', 53: 'tile', 54: 'tile',
  55: 'old-moss', 56: 'old-hide', 57: 'old-grey', 58: 'old-sand', 59: 'old-brick', 60: 'old-marble', 61: 'old-wood',
  62: 'old-grey', 63: 'old-wood', 64: 'old-bamboo', 65: 'old-wood', 66: 'old-moss', 67: 'old-marble', 68: 'old-iron',
  69: 'tile', 70: 'metal', 71: 'wood', 72: 'wood', 73: 'metal', 74: 'sandstone', 75: 'metal', 76: 'tile', 77: 'metal', 78: 'wood',
})
export const materialOfRoom = (room) => ROOM_THEME[room] || 'tile'
let TH = THEMES.tile
const useTheme = (room) => (TH = THEMES[materialOfRoom(room)] || THEMES.tile)

// Per-material detail drawn on top of one tile: rivets, cracks, wood grain, speckle or neon edge.
function surface(b, pl, x, y, w, h, r, v, rnd) {
  const { c, oval } = b
  switch (pl.kind) {
    case 'metal': {
      for (const [rx, ry] of [[x + w * 0.1, y + h * 0.12], [x + w * 0.9, y + h * 0.12], [x + w * 0.1, y + h * 0.88], [x + w * 0.9, y + h * 0.88]]) {
        oval(rx, ry, Math.max(1, w * 0.035), Math.max(1, w * 0.035), 'rgba(235,242,250,0.8)', 0, 'rgba(20,28,36,0.7)', 0.6)
      }
      c.strokeStyle = 'rgba(255,255,255,0.1)'
      c.lineWidth = 1
      c.beginPath()
      for (let k = 1; k < 4; k++) {
        c.moveTo(x + w * 0.16, y + (h * k) / 4)
        c.lineTo(x + w * 0.84, y + (h * k) / 4)
      }
      c.stroke()
      break
    }
    case 'ice': {
      if (v > 0.6) {
        c.strokeStyle = 'rgba(255,255,255,0.7)'
        c.lineWidth = 1
        c.beginPath()
        c.moveTo(x + w * rnd(), y)
        c.lineTo(x + w * (0.3 + 0.4 * rnd()), y + h * 0.5)
        c.lineTo(x + w * rnd(), y + h)
        c.stroke()
      }
      oval(x + w * (0.2 + 0.6 * rnd()), y + h * (0.2 + 0.6 * rnd()), 1.1, 1.1, 'rgba(255,255,255,0.9)')
      break
    }
    case 'wood': {
      c.strokeStyle = 'rgba(50,26,8,0.3)'
      c.lineWidth = 0.9
      for (let k = 0; k < 3; k++) {
        const gy = y + h * (0.2 + 0.3 * k) + (rnd() - 0.5) * h * 0.08
        c.beginPath()
        c.moveTo(x + 1, gy)
        c.quadraticCurveTo(x + w * 0.5, gy + (rnd() - 0.5) * h * 0.2, x + w - 1, gy + (rnd() - 0.5) * h * 0.08)
        c.stroke()
      }
      oval(x + w * 0.07, y + h * 0.5, 1.1, 1.1, 'rgba(40,40,44,0.9)')
      oval(x + w * 0.93, y + h * 0.5, 1.1, 1.1, 'rgba(40,40,44,0.9)')
      break
    }
    case 'stone': {
      for (let k = 0; k < 5; k++) {
        c.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.2)'
        c.fillRect(x + w * rnd(), y + h * rnd(), 1.4, 1.4)
      }
      if (pl.accent && v > 0.55) {
        c.strokeStyle = pl.accent
        c.globalAlpha = 0.75
        c.lineWidth = 1.3
        c.beginPath()
        c.moveTo(x + w * 0.15, y + h * rnd())
        c.lineTo(x + w * 0.5, y + h * 0.5)
        c.lineTo(x + w * 0.85, y + h * rnd())
        c.stroke()
        c.globalAlpha = 1
      }
      break
    }
    case 'neon': {
      if (pl.accent && v > 0.3) {
        c.save()
        c.strokeStyle = v > 0.7 ? '#ff3df0' : pl.accent
        c.globalAlpha = 0.85
        c.lineWidth = 1.5
        c.beginPath()
        c.moveTo(x + w * 0.1, y + h - 1.5)
        c.lineTo(x + w * 0.9, y + h - 1.5)
        c.stroke()
        c.restore()
      }
      break
    }
    case 'circus': {
      oval(x + w * 0.5, y + h * 0.5, Math.min(w, h) * 0.07, Math.min(w, h) * 0.07, 'rgba(255,230,150,0.7)')
      break
    }
  }
}

// An old place's wall: matt, uneven blocks in broken courses, no two the same size.
function courses(b, x, y, w, h, rows, pal, rnd) {
  const { c, linear } = b
  c.save()
  c.beginPath()
  c.rect(x, y, w, h)
  c.clip()
  c.fillStyle = pal.grout
  c.fillRect(x, y, w, h)
  const ch = h / rows
  for (let j = 0; j < rows; j++) {
    let left = x - ch * (j % 2 ? 0.9 : 0.1) * (0.7 + 0.6 * rnd())
    while (left < x + w) {
      const bw = ch * (1.25 + 1.1 * rnd()),
        g = ch * 0.07
      const at = [[left + g, y + j * ch + g], [left + bw - g, y + j * ch + g], [left + bw - g, y + (j + 1) * ch - g], [left + g, y + (j + 1) * ch - g]]
        .map(([px, py]) => [px + (rnd() - 0.5) * ch * 0.13, py + (rnd() - 0.5) * ch * 0.13])
      const path = () => {
        c.beginPath()
        at.forEach(([px, py], k) => {
          const [nx, ny] = at[(k + 1) % 4]
          if (k) c.quadraticCurveTo(px, py, px + (nx - px) * 0.14, py + (ny - py) * 0.14)
          else c.moveTo(px + (nx - px) * 0.14, py + (ny - py) * 0.14)
          c.lineTo(px + (nx - px) * 0.86, py + (ny - py) * 0.86)
        })
        c.closePath()
      }
      path()
      c.fillStyle = linear(left, y + j * ch, left, y + (j + 1) * ch, pal.hi, pal.mid, pal.mid, pal.lo)
      c.fill()
      const v = rnd()
      c.fillStyle = v < 0.5 ? `rgba(0,0,0,${v * 0.5})` : `rgba(255,240,215,${(v - 0.5) * 0.26})`
      c.fill()
      // Pits and grains.
      for (let k = 0; k < 9; k++) {
        c.fillStyle = rnd() < 0.62 ? 'rgba(20,12,4,0.22)' : 'rgba(255,240,215,0.2)'
        const s = ch * (0.03 + 0.07 * rnd())
        c.fillRect(left + g + (bw - 2 * g - s) * rnd(), y + (j + 0.12 + 0.72 * rnd()) * ch, s * 1.5, s)
      }
      left += bw
    }
  }
  c.restore()
}
// The same of timber or bamboo: upright poles, lashed together.
function poles(b, x, y, w, h, pal, rnd, step) {
  const { c, linear } = b
  c.save()
  c.beginPath()
  c.rect(x, y, w, h)
  c.clip()
  c.fillStyle = '#1c1208'
  c.fillRect(x, y, w, h)
  const n = Math.max(1, Math.round(w / step)),
    pw = w / n
  for (let i = 0; i < n; i++) {
    const px = x + i * pw
    c.fillStyle = linear(px, 0, px + pw, 0, pal.lo, pal.hi, pal.mid, pal.lo, pal.grout)
    c.fillRect(px + 0.4, y, pw - 0.8, h)
    c.fillStyle = `rgba(20,10,0,${rnd() * 0.22})`
    c.fillRect(px + 0.4, y, pw - 0.8, h)
    for (let at = y + step * rnd() * 2; at < y + h; at += step * (1.6 + 1.6 * rnd())) {
      c.fillStyle = 'rgba(30,16,4,0.45)'
      c.fillRect(px + 0.4, at, pw - 0.8, Math.max(1, step * 0.07))
      c.fillStyle = 'rgba(255,240,205,0.25)'
      c.fillRect(px + 0.4, at + Math.max(1, step * 0.07), pw - 0.8, 1)
    }
  }
  if (h > step * 3)
    for (const f of [0.16, 0.84])
      for (let k = 0; k < 3; k++) {
        c.fillStyle = linear(0, y + h * f + k * step * 0.17, 0, y + h * f + (k + 1) * step * 0.17, '#d6b67c', '#8a6636', '#3a2610')
        c.fillRect(x, y + h * f + k * step * 0.17, w, step * 0.16)
      }
  c.restore()
}

// Grid of glazed ceramic tiles with grout, a bevelled edge and a faint per-tile tint.
function tiles(b, x, y, w, h, cols, rows, pal, rnd, band, bandPal) {
  if (TH.old) return TH.poles ? poles(b, x, y, w, h, pal, rnd, h / rows) : courses(b, x, y, w, h, rows, pal, rnd)
  band = band ? Math.min(band, TH.every) : band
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
      surface(b, pl, tx, ty, tw, th, r, v, rnd)
      c.lineWidth = 1
      c.strokeStyle = pl.kind === 'tile' ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.28)'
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
    linear(x, y, x + w, y, ...TH.cap),
    TH.capLine,
    1,
  )
  box(x + 1, y + 0.5, w - 2, Math.max(1, h * 0.28), 1, light ? '#ffffffcc' : '#ffffff88')
}

// Soffit / bulkhead slab above the segment: plaster body, wood-panelled lower face whose bottom
// edge sits exactly on the collider, a recessed LED strip and a soft AO + light spill below.
// Joined to a back wall it runs to the edge of the set; otherwise it ends in clean slab edges.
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
      if (!TH.old) {
        c.save()
        c.translate(len * 0.5, 0)
        c.scale(len * 0.44, u * 0.55)
        oval(0, 0, 1, 1, radial(0, 0, 0, 0, 0, 1, 'rgba(255,233,178,0.34)', 'rgba(255,233,178,0.12)', 'rgba(255,233,178,0)'))
        c.restore()
      }
      if (ctx.hung) {
        // Over a picture nothing is walled up: the beam hangs, and the place is seen behind it.
        const rw = Math.max(2.4, u * (TH.old ? 0.04 : 0.028))
        for (const f of [0.07, 0.36, 0.64, 0.93]) {
          const x = L * f
          c.fillStyle = TH.old ? '#4a3418' : linear(x - rw / 2, 0, x + rw / 2, 0, '#8f979e', '#4a5158', '#1e2226')
          c.fillRect(x - rw / 2, -reach, rw, reach - lower)
          if (TH.old) {
            c.fillStyle = '#b8965a'
            for (let y = -reach; y < -lower; y += rw * 1.6) c.fillRect(x - rw / 2, y, rw, rw * 0.7)
          }
          box(x - rw * 1.5, -lower - rw * 0.8, rw * 3, rw * 1.1, rw * 0.3, TH.old ? '#8a6636' : '#3a4046', '#14100a', 0.8)
        }
      } else {
        // Painted plaster above.
        c.fillStyle = linear(0, -reach, 0, -lower, ...TH.ceil.plaster)
        c.fillRect(0, -reach, L, reach - lower)
        const n = Math.min(520, Math.round((L * reach) / 320))
        for (let i = 0; i < n; i++) {
          c.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.38)' : 'rgba(86,70,50,0.2)'
          c.fillRect(rnd() * L, -reach + rnd() * (reach - lower), 1, 1)
        }
        // Uneven wear, then shade toward the ceiling so the slab sits in the room's light.
        for (let i = Math.min(60, Math.round((L * reach) / 2600)); i > 0; i--) {
          const x = rnd() * L,
            y = -reach + rnd() * (reach - lower),
            r = u * (0.12 + rnd() * 0.35)
          const tone = rnd() < 0.5 ? '70,52,34' : '255,246,228'
          c.fillStyle = radial(x, y, 0, x, y, r, `rgba(${tone},0.1)`, `rgba(${tone},0)`)
          c.fillRect(x - r, Math.max(-reach, y - r), r * 2, Math.min(r * 2, -lower - y + r))
        }
        c.fillStyle = linear(0, -reach, 0, -lower, 'rgba(9,10,14,0.78)', 'rgba(9,10,14,0.5)', 'rgba(9,10,14,0.2)')
        c.fillRect(0, -reach, L, reach - lower)
      }
      c.fillStyle = 'rgba(40,28,14,0.55)'
      c.fillRect(0, -lower - 1.6, L, 1.6)
      c.fillStyle = 'rgba(255,255,255,0.45)'
      c.fillRect(0, -lower - 2.6, L, 1)
      // Wood-panelled lower face.
      c.fillStyle = linear(0, -lower, 0, 0, ...TH.ceil.panel)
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
      // Recessed LED strip; on an old beam, wooden pegs.
      const sy0 = -lower * 0.5 - u * 0.018
      const x0 = len * 0.05,
        sw = len * 0.9
      if (TH.old) {
        for (let x = x0; x <= x0 + sw; x += u * 0.55) oval(x, -lower * 0.5, u * 0.022, u * 0.022, '#2a1a0c', 0, '#d8b078', 0.8)
      } else {
        box(x0, sy0, sw, u * 0.042, u * 0.02, '#241509', '#120a04', 0.8)
        box(x0 + 2, sy0 + u * 0.013, sw - 4, u * 0.016, u * 0.008, linear(x0, 0, x0 + sw, 0, TH.ceil.led[0], TH.ceil.led[1], TH.ceil.led[0]))
      }
      // Lit lower edge exactly on the collider.
      c.fillStyle = 'rgba(25,14,6,0.65)'
      c.fillRect(0, -1.6, L, 1.6)
      c.fillStyle = 'rgba(255,240,205,0.35)'
      c.fillRect(0, -3.2, L, 1.2)
      c.strokeStyle = 'rgba(34,22,10,0.7)'
      c.lineWidth = 1
      c.beginPath()
      c.moveTo(0.5, 0)
      c.lineTo(0.5, ctx.hung ? -lower : -reach)
      if (!ctx.join) {
        c.moveTo(L - 0.5, 0)
        c.lineTo(L - 0.5, ctx.hung ? -lower : -reach)
      }
      c.stroke()
      if (!ctx.join && !ctx.hung) {
        c.fillStyle = linear(L - u * 0.08, 0, L, 0, 'rgba(0,0,0,0)', 'rgba(0,0,0,0.28)')
        c.fillRect(L - u * 0.08, -reach, u * 0.08, reach)
      }
    },
  }
}

// An old place's deflector: a board (or stretched hide) hung on two ropes, in the same space.
function boardArt(bm, sx, sy, reach, seed, ctx) {
  const u = sy
  const dx = (bm.x2 - bm.x1) * sx,
    dy = -(bm.y2 - bm.y1) * sy
  const len = Math.hypot(dx, dy) || 1
  const T = u * 0.14
  const pad = u * 0.4
  const top = Math.min(0, dy) - reach
  const ropeTop = ctx?.hangTo ?? top
  return {
    x: Math.min(0, dx) - pad,
    y: top,
    w: Math.abs(dx) + pad * 2,
    h: Math.max(0, dy) + pad + T * 0.5 - top,
    draw(b) {
      const { c, linear, box, oval } = b
      const rnd = prng(seed)
      const rw = Math.max(2.6, u * 0.036)
      const holds = [0.16, 0.84]
      for (const f of holds) {
        c.fillStyle = '#4a3418'
        c.fillRect(dx * f - rw * 0.5, ropeTop - 2, rw, dy * f - ropeTop + 2)
        c.fillStyle = '#c9a868'
        for (let y = ropeTop; y < dy * f; y += rw * 1.6) c.fillRect(dx * f - rw * 0.5, y, rw, rw * 0.7)
      }
      c.save()
      c.rotate(Math.atan2(dy, dx))
      contact(b, len * 0.5, T * 0.5 + u * 0.07, len * 0.5 + u * 0.06, u * 0.14, 0.2)
      box(0, -T * 0.5, len, T, T * 0.14, linear(0, -T * 0.5, 0, T * 0.5, ...TH.board), '#1c1006', 1.2)
      c.strokeStyle = 'rgba(40,20,6,0.35)'
      c.lineWidth = 1
      for (let k = 0; k < 4; k++) {
        const y = -T * 0.3 + T * 0.2 * k
        c.beginPath()
        c.moveTo(2, y)
        c.quadraticCurveTo(len * rnd(), y + (rnd() - 0.5) * T * 0.3, len - 2, y)
        c.stroke()
      }
      c.fillStyle = 'rgba(255,230,190,0.45)'
      c.fillRect(1, -T * 0.5 + 1, len - 2, 1.2)
      c.restore()
      // Lashings where the ropes go round it.
      for (const f of holds) for (const k of [-0.035, 0.035])
        oval(dx * f + k * u, dy * f + k * u * (dy / len), u * 0.022, T * 0.56, '#b8965a', Math.atan2(dy, dx), '#3a2810', 0.8)
    },
  }
}

// Tempered-glass splash deflector hung from two rods.
function cushionArt(bm, sx, sy, reach, seed, ctx) {
  if (TH.old) return boardArt(bm, sx, sy, reach, seed, ctx)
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
      box(0, -T * 0.5, len, T, T * 0.14, linear(0, -T * 0.5, 0, T * 0.5, ...TH.glass))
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
// edge of the set, floor to top, with a lighter front edge, a large tiled face, coping and skirting.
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
      tiles(b, edge, tileTop, cols * tileS, tileH, cols, rows, TH.wall, rnd, 5, TH.band)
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
      tiles(b, 0, tileTop, edge, tileH, 1, rows, TH.edge, rnd, 5, TH.band)
      c.fillStyle = linear(0, 0, edge, 0, 'rgba(255,255,255,0.35)', 'rgba(255,255,255,0)')
      c.fillRect(0, tileTop, edge, tileH)
      c.fillStyle = 'rgba(8,24,28,0.55)'
      c.fillRect(edge - 0.5, tileTop, 1.3, tileH)
      c.fillStyle = 'rgba(8,24,28,0.7)'
      c.fillRect(-0.5, tileTop, 1, tileH)
      // Stone skirting along the floor.
      box(-u * 0.02, floorRel - skirt, R + u * 0.02, skirt, 2, linear(0, floorRel - skirt, 0, floorRel, ...TH.skirt), TH.skirtLine, 1)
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
  useTheme(level.room)
  const hung = pictureRoom(level.room)
  const { X, Y, sx, sy } = m
  const { c } = b
  const dpr = c.getTransform().a
  const list = level.bumpers
  // A stall partition ends at the edge of the set, not the far end of a panoramic display.
  // The beam above it shares this edge. Both retain their original collision faces.
  const arenaEdge = (m.w + arenaWidth(m.w, m.h)) / 2
  for (let i = 0; i < list.length; i++) {
    const bm = list[i]
    if (bm.kind === 'bag') continue // trialart.js
    if (OBSTACLE_KINDS[bm.kind]) {
      drawObstacle(b, m, bm, i, g, materialOfRoom(level.room))
      continue
    }
    const art = KIND[bm.kind] || cushionArt
    const x1 = X(bm.x1),
      y1 = Y(bm.y1)
    const dx = X(bm.x2) - x1,
      dy = Y(bm.y2) - y1
    // Bodies that run to the canvas edge / rods that rise to the top repaint only when more reach is needed.
    const rev = Math.ceil((y1 + 8) / 48)
    const right = Math.max(0, Math.ceil((arenaEdge - x1 + 4) / 48) * 48)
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
    const reach = bm.kind === 'backwall' ? Math.max(right, sy * 0.45)
      : join ? Math.max(right, dx + sy * 0.45) : right
    const ctx = { right: reach, join, capped, hangTo, hung }
    const seed = Math.round(bm.x1 * 97 + bm.y1 * 31 + bm.x2 * 13 + bm.y2 * 7 + i * 101)
    stamp(c, bm, `${TH.id}|${hung}|${bm.kind}|${right}|${join}|${capped}|${hangTo === null ? '' : Math.round(hangTo / 4)}`, rev, x1, y1, dpr, sx, sy, (ssx, ssy) =>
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
      tiles(b, 0, tileTop, w - side, tileH, 2, rows, TH.wall, rnd, 5, TH.band)
      tiles(b, w - side, tileTop, side, tileH, 1, rows, TH.side, rnd, 5, TH.bandSide)
      // Strong cylindrical-style shading: lit left, deep shade on the side face.
      c.fillStyle = linear(0, 0, w, 0, TH.old ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.3)', 'rgba(255,255,255,0)', 'rgba(8,28,34,0.28)', 'rgba(4,16,22,0.5)')
      c.fillRect(0, tileTop, w, tileH)
      if (!TH.old) {
        c.fillStyle = 'rgba(255,255,255,0.3)'
        c.fillRect(w * 0.12, tileTop, Math.max(1.5, w * 0.05), tileH)
      }
      c.fillStyle = 'rgba(8,24,28,0.6)'
      c.fillRect(w - side - 0.5, tileTop, 1.3, tileH)
      c.strokeStyle = 'rgba(14,34,38,0.8)'
      c.lineWidth = 1
      c.strokeRect(-0.5, tileTop, w + 1, tileH)
      // Stepped stone base and steel coping.
      b.box(-0.06 * w, d - skirt, w * 1.12, skirt, 2, linear(0, d - skirt, 0, d, ...TH.skirt), TH.skirtLine, 1)
      b.box(-0.1 * w, d - skirt * 0.4, w * 1.2, skirt * 0.4, 2, linear(0, d - skirt * 0.4, 0, d, ...TH.skirt2), TH.skirtLine, 1)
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
      tiles(b, 0, tileTop, w, tileH, cols, rows, TH.cream, rnd)
      c.fillStyle = linear(0, tileTop, 0, tileTop + tileH, 'rgba(0,0,0,0.2)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.12)')
      c.fillRect(0, tileTop, w, tileH)
      b.box(-0.01 * w, d - skirt, w * 1.02, skirt, 2, linear(0, d - skirt, 0, d, ...TH.skirt), TH.skirtLine, 1)
      cap(b, -0.02 * w, 0, w * 1.04, tread + 1.5, true)
    },
  }
}

export function obstruction(b, m, center, width, height, column, room = 0) {
  useTheme(room)
  const { X, Y, sx, sy } = m
  const dpr = b.c.getTransform().a
  const x = X(center - width * 0.5),
    y = Y(height)
  const make = column ? pillarArt : stepArt
  stamp(b.c, column ? pillarKey : stepKey, `${TH.id}|${width}|${height}`, 0, x, y, dpr, sx, sy, (ssx, ssy) =>
    make(width * ssx, height * ssy, ssx, ssy),
  )
}
