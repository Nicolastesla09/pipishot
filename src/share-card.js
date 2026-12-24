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
    { text: 'PIPISHOT', y: 92, scale: 12, color: hex(0xffffff) },
    { text: points, y: 247, scale: Math.min(19, Math.floor(1080 / (6 * points.length - 1))), color: hex(0xffd45c) },
    { text: label, y: 453, scale: Math.min(10, Math.floor(1080 / (6 * label.length - 1))), color: hex(0x96eeeb) },
  ]
}

function cardPixels(info) {
  // Each scanline starts with PNG filter byte zero. Fill spans instead of visiting every pixel.
  const stride = W + 1
  const px = new Uint8Array(stride * H)
  const palette = []
  const colorIndex = color => palette.push(color) - 1
  const top = hex(0x1d5663)
  const bottom = hex(0x071820)
  for (let i = 0; i < 128; i++)
    colorIndex(top.map((c, j) => Math.round(c + (bottom[j] - c) * i / 127)))
  for (let y = 0; y < H; y++) {
    px.fill(Math.floor(128 * y / H), y * stride + 1, (y + 1) * stride)
  }
  const rect = (x0, y0, w, h, color) => {
    for (let y = y0; y < y0 + h; y++) {
      const start = y * stride + x0 + 1
      px.fill(color, start, start + w)
    }
  }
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
    const x0 = Math.round((W - (text.length * advance - scale)) / 2)
    for (const [dx, paint] of [[Math.ceil(scale / 3), shadow], [0, colorIndex(color)]]) {
      ;[...text].forEach((ch, i) => {
        const glyph = GLYPHS[ch]
        glyph.forEach((bits, gy) => {
          for (let gx = 0; gx < 5; gx++) {
            if (bits[gx] === '1') rect(x0 + i * advance + gx * scale + dx, y + gy * scale + dx, scale, scale, paint)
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

