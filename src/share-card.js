// Palette PNG for the public score preview and the default picture. The same encoder runs
// in the build and on Pages, with native compression and no canvas or font dependencies.
import { CARD_SIZE } from './scorelink.js'

const { width: W, height: H } = CARD_SIZE

// 5×7 letters, one string per row.
const GLYPHS = {
  0: ['01110','10001','10011','10101','11001','10001','01110'],
  1: ['00100','01100','00100','00100','00100','00100','11111'],
  2: ['01110','10001','00001','00010','00100','01000','11111'],
  3: ['11110','00001','00001','01110','00001','00001','11110'],
  4: ['00010','00110','01010','10010','11111','00010','00010'],
  5: ['11111','10000','10000','11110','00001','00001','11110'],
  6: ['01110','10000','10000','11110','10001','10001','01110'],
  7: ['11111','00001','00010','00100','01000','01000','01000'],
  8: ['01110','10001','10001','01110','10001','10001','01110'],
  9: ['01110','10001','10001','01111','00001','00001','01110'],
  '#': ['01010','01010','11111','01010','11111','01010','01010'],
  ',': ['00000','00000','00000','00000','00110','00100','01000'],
  K: ['10001','10010','10100','11000','10100','10010','10001'],
  L: ['10000','10000','10000','10000','10000','10000','11111'],
  D: ['11110','10001','10001','10001','10001','10001','11110'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  W: ['10001', '10001', '10001', '10101', '10101', '10101', '01010'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  '&': ['01100', '10010', '10100', '01000', '10101', '10010', '01101'],
  '?': ['01110', '10001', '00001', '00010', '00100', '00000', '00100'],
}
export const CARD_LINES = [
  { text: 'PIPISHOT', y: 150, scale: 20, color: [255, 255, 255] },
  { text: 'AIM & PRAY', y: 330, scale: 9, color: [255, 212, 92] },
  { text: 'HOW HIGH CAN YOU SCORE?', y: 470, scale: 6, color: [207, 233, 234] },
]

const hex = (n) => [(n >> 16) & 255, (n >> 8) & 255, n & 255]

function scoreLines({ score, rank }) {
  const points = score.toLocaleString('en-US') + ' PTS'
  const label = rank ? 'WORLD RANK #' + rank.toLocaleString('en-US') : 'AIM & PRAY'
  return [
    { text: 'PIPISHOT', y: 66, scale: 10, color: hex(0xffffff) },
    { text: points, y: 162, scale: Math.min(16, Math.floor(1040 / (6 * points.length - 1))), color: hex(0xffd45c) },
    { text: label, y: 294, scale: Math.min(7, Math.floor(1040 / (6 * label.length - 1))), color: hex(0x96eeeb) },
  ]
}

function cardPixels(info) {
  // Each scanline starts with PNG filter byte zero. Fill spans instead of visiting every pixel.
  const stride = W + 1
  const px = new Uint8Array(stride * H)
  const palette = []
  const colorIndex = color => palette.push(color) - 1
  const top = hex(0x1f5c6b)
  const bottom = hex(0x071a22)
  for (let i = 0; i < 64; i++)
    colorIndex(top.map((c, j) => Math.round(c + (bottom[j] - c) * i / 63)))
  for (let y = 0; y < H; y++) {
    px.fill(Math.floor(64 * y / H), y * stride + 1, (y + 1) * stride)
  }
  const rect = (x0, y0, w, h, color) => {
    const lx = Math.max(0, Math.round(x0)),
      rx = Math.min(W, Math.round(x0 + w))
    const ty = Math.max(0, Math.round(y0)),
      by = Math.min(H, Math.round(y0 + h))
    if (rx <= lx || by <= ty) return
    for (let y = ty; y < by; y++) {
      const start = y * stride + lx + 1
      px.fill(color, start, start + (rx - lx))
    }
  }
  const circle = (cx, cy, r, color) => {
    const r2 = r * r
    for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++) {
      const y = Math.round(cy + dy)
      if (y < 0 || y >= H) continue
      const dx = Math.floor(Math.sqrt(Math.max(0, r2 - dy * dy)))
      const lx = Math.max(0, Math.round(cx - dx)),
        rx = Math.min(W, Math.round(cx + dx))
      if (rx > lx) px.fill(color, y * stride + lx + 1, y * stride + rx + 1)
    }
  }
  const seg = (x0, y0, x1, y1, r, color) => {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / Math.max(1, r * 0.45)))
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      circle(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r, color)
    }
  }

  // Bathroom floor tiles strip & subtle wall horizon
  const tileDark = colorIndex(hex(0x0b252f))
  const tileMid = colorIndex(hex(0x133845))
  const grout = colorIndex(hex(0x1d4b5a))
  const floorY = 536
  rect(46, floorY, W - 92, H - 46 - floorY, tileDark)
  rect(46, floorY, W - 92, 6, grout)
  for (let i = 0; i < 12; i++) {
    const tx = 46 + i * 92
    if (i % 2 === 0) rect(tx, floorY + 6, 92, H - 52 - floorY, tileMid)
    rect(tx, floorY + 6, 2, H - 52 - floorY, grout)
  }

  // Stylized stickman (left) in headband
  const ink = colorIndex(hex(0x061218))
  const white = colorIndex(hex(0xf3f7f8))
  const band = colorIndex(hex(0x142029))
  const sx = 162,
    sy = floorY
  // legs
  seg(sx - 20, sy, sx - 2, sy - 58, 7, ink)
  seg(sx + 24, sy, sx - 2, sy - 58, 7, ink)
  // torso & arms
  seg(sx - 2, sy - 58, sx + 10, sy - 118, 8, ink)
  seg(sx + 8, sy - 104, sx + 34, sy - 74, 5, ink)
  // head + headband + tails
  circle(sx + 10, sy - 150, 29, ink)
  circle(sx + 10, sy - 150, 25, white)
  rect(sx - 16, sy - 166, 52, 8, band)
  seg(sx - 16, sy - 162, sx - 42, sy - 150, 4, band)
  seg(sx - 16, sy - 160, sx - 38, sy - 140, 3, band)

  // Stylized porcelain toilet (right)
  const porcHi = colorIndex(hex(0xf8fbfc))
  const porcMid = colorIndex(hex(0xd6e4e9))
  const porcSh = colorIndex(hex(0x9cb4be))
  const water = colorIndex(hex(0x45b8e8))
  const waterHi = colorIndex(hex(0xb8ecff))
  const tx = 980,
    ty = floorY
  // tank + lid
  rect(tx + 44, ty - 146, 56, 86, ink)
  rect(tx + 48, ty - 142, 48, 78, porcMid)
  rect(tx + 42, ty - 152, 62, 12, porcHi)
  // open hinged lid behind bowl
  rect(tx + 38, ty - 134, 12, 60, ink)
  rect(tx + 40, ty - 132, 8, 56, porcHi)
  // pedestal base + concave body
  rect(tx - 16, ty - 20, 96, 20, ink)
  rect(tx - 12, ty - 17, 88, 17, porcSh)
  rect(tx - 6, ty - 52, 76, 36, porcMid)
  rect(tx - 44, ty - 84, 114, 34, ink)
  rect(tx - 40, ty - 81, 106, 28, porcHi)
  // water rim oval
  rect(tx - 38, ty - 85, 84, 12, ink)
  rect(tx - 34, ty - 83, 76, 8, water)
  rect(tx - 18, ty - 82, 34, 3, waterHi)

  // Glossy golden parabolic stream arc from stickman to toilet bowl
  const goldSh = colorIndex(hex(0xb87c0a))
  const gold = colorIndex(hex(0xffcf2e))
  const goldHi = colorIndex(hex(0xfff5b0))
  const x0 = sx + 38,
    y0 = sy - 76,
    cx = (sx + tx) * 0.5 - 30,
    cy = 376,
    x2 = tx + 2,
    y2 = ty - 80
  for (let i = 0; i <= 90; i++) {
    const p = i / 90,
      q = 1 - p
    const ax = q * q * x0 + 2 * q * p * cx + p * p * x2
    const ay = q * q * y0 + 2 * q * p * cy + p * p * y2
    circle(ax, ay + 2, 7, goldSh)
  }
  for (let i = 0; i <= 90; i++) {
    const p = i / 90,
      q = 1 - p
    const ax = q * q * x0 + 2 * q * p * cx + p * p * x2
    const ay = q * q * y0 + 2 * q * p * cy + p * p * y2
    circle(ax, ay, 5.5, gold)
    circle(ax, ay - 2, 2.2, goldHi)
  }
  // Tiny splash beads at the bowl
  for (const [dx, dy, r] of [[-12, -16, 4], [10, -20, 3.5], [22, -10, 3], [-24, -8, 2.8]])
    circle(tx + dx, ty - 84 + dy, r, goldHi)

  // Frame.
  const frame = colorIndex(hex(0x4b97a0))
  const inset = 30
  const line = 16
  rect(inset, inset, W - 2 * inset, line, frame)
  rect(inset, H - inset - line, W - 2 * inset, line, frame)
  rect(inset, inset, line, H - 2 * inset, frame)
  rect(W - inset - line, inset, line, H - 2 * inset, frame)
  // Words, centred, with a drop shadow.
  const shadow = colorIndex(hex(0x04121a))
  for (const { text, y, scale, color } of info ? scoreLines(info) : CARD_LINES) {
    const advance = 6 * scale
    const x0t = Math.round((W - (text.length * advance - scale)) / 2)
    for (const [dx, paint] of [[Math.ceil(scale / 3), shadow], [0, colorIndex(color)]]) {
      ;[...text].forEach((ch, i) => {
        const glyph = GLYPHS[ch]
        glyph.forEach((bits, gy) => {
          for (let gx = 0; gx < 5; gx++) {
            if (bits[gx] === '1') rect(x0t + i * advance + gx * scale + dx, y + gy * scale + dx, scale, scale, paint)
          }
        })
      })
    }
  }
  return { px, palette: Uint8Array.from(palette.flat()) }
}

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
export function crc32(bytes) {
  let c = 0xffffffff
  for (const b of bytes) c = CRC[(c ^ b) & 255] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const out = new Uint8Array(12 + data.length)
  const view = new DataView(out.buffer)
  view.setUint32(0, data.length)
  const body = new Uint8Array(4 + data.length)
  body.set([...type].map((c) => c.charCodeAt(0)))
  body.set(data, 4)
  out.set(body, 4)
  view.setUint32(8 + data.length, crc32(body))
  return out
}

export async function shareCardPng(info) {
  const { px, palette } = cardPixels(info)
  const compressed = new Response(px).body.pipeThrough(new CompressionStream('deflate'))
  const head = new Uint8Array(13)
  const view = new DataView(head.buffer)
  view.setUint32(0, W)
  view.setUint32(4, H)
  head.set([8, 3, 0, 0, 0], 8) // 8-bit indexed, no interlace
  const parts = [
    Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head),
    chunk('PLTE', palette),
    chunk('IDAT', new Uint8Array(await new Response(compressed).arrayBuffer())),
    chunk('IEND', new Uint8Array(0)),
  ]
  const png = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const p of parts) {
    png.set(p, at)
    at += p.length
  }
  return png
}

