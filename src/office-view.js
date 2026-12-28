import { prng, stops } from './paint.js'
import { path } from './materials.js'

const WIDTH = 2160, HEIGHT = 1200, HORIZON = 600
// Ceiling, shadow and practical light for each of the office plates.
const FINISHES = [
  ['#796b57', '#29231e', '#ffe4b9'],
  ['#65717a', '#222a31', '#d5eeff'],
  ['#897779', '#322932', '#ffe9e2'],
  ['#364050', '#151c2a', '#c7dcff'],
  ['#343c39', '#111c1c', '#c9e9de'],
  ['#695441', '#251d19', '#ffdb9f'],
  ['#282931', '#171820', '#ffd29b'],
  ['#606766', '#222a2a', '#e4f3ee'],
  ['#233d59', '#0d1a2b', '#bcdeff'],
  ['#a18a79', '#30201c', '#ffe1b9'],
]

function ceiling(c, w, top, horizon, k, color, shadow, light) {
  const middle = w / 2
  const run = (slope, y) => middle + slope * (horizon - y)
  const plane = (left, right, far, near, fill) => path(c, [
    [run(left, far), far], [run(right, far), far], [run(right, near), near], [run(left, near), near],
  ], fill)
  c.save()
  c.beginPath()
  c.rect(0, 0, w, top + 1)
  c.clip()
  c.fillStyle = stops(c.createLinearGradient(0, 0, 0, top), [shadow, color])
  c.fillRect(0, 0, w, top + 1)

  // The longitudinal rails converge on the plate's vanishing point.
  for (const side of [-1, 1]) {
    const outer = side * 0.7, rail = side * 0.34
    plane(outer, side * 6, top, 0, '#070a1228')
    plane(rail - 0.028, rail + 0.028, top, 0, '#070a1238')
    plane(rail + 0.028, rail + 0.035, top, 0, light + '1d')
  }

  // Cross members grow farther apart toward the camera. Recessed fixtures sit between them.
  for (let step = 120; top - step * k > -100 * k; step *= 1.68) {
    const y = top - step * k
    const trim = step * k * 0.055
    c.fillStyle = '#070a1230'
    c.fillRect(0, y, w, trim)
    c.fillStyle = light + '18'
    c.fillRect(0, y + trim, w, Math.max(0.5, trim * 0.2))
    const far = y - step * k * 0.18
    const near = y - step * k * 0.49
    for (const x of [-0.2, 0.2]) {
      plane(x - 0.045, x + 0.045, far + trim, near - trim, '#0b111a55')
      plane(x - 0.025, x + 0.025, far, near, light + '18')
      plane(x - 0.011, x + 0.011, far, near, light + '65')
    }
  }
  c.fillStyle = stops(c.createLinearGradient(0, 0, 0, top), [shadow + '99', shadow + '00'])
  c.fillRect(0, 0, w, top)
  c.restore()
}

const SKY_TOP = 378, SKY_BOTTOM = 402
function skyGlass(b, left, top, wide, k, extra) {
  const { c, linear } = b
  const high = top + SKY_TOP * k - extra
  const low = top + SKY_BOTTOM * k
  c.fillStyle = linear(0, high, 0, low, [0, '#101d3100'], [0.24, '#101d3155'], [1, '#101d3100'])
  c.fillRect(left, high, wide, low - high)
  const rnd = prng(72)
  // Leave a little distance from the window's vertical mullions as well as the city below.
  for (let i = 0; i < 20; i++) {
    const pane = Math.floor(rnd() * 7)
    const x = left + (220 + pane * 289 + rnd() * 190) * k
    const y = high + (0.15 + 0.58 * rnd()) * (low - high)
    if (x >= left + wide) continue
    b.oval(x, y, 0.4 + rnd() * 0.5, 0.4, '#dceaff55')
  }
}

function sideWalls(b, paintPlate, w, h, left, top, horizon, k, shadow, light, room) {
  const { c, linear } = b
  const foot = horizon + 330 * k
  const header = top + 222 * k
  const trim = 32 * k
  const sourceWidth = Math.min(room === 72 ? 540 : 200, left / k)
  const mirrorWidth = Math.min(left, sourceWidth * k * 1.2)
  const edge = left - mirrorWidth
  for (const sign of [-1, 1]) {
    c.save()
    if (sign > 0) {
      c.translate(w, 0)
      c.scale(-1, 1)
    }
    c.fillStyle = shadow
    c.fillRect(0, top, left, h - top)
    c.save()
    c.translate(left, 0)
    c.scale(sign, 1)
    paintPlate(sign < 0 ? 0 : WIDTH - sourceWidth, sourceWidth, sign < 0 ? 0 : -mirrorWidth, mirrorWidth + 0.5)
    c.restore()
    c.fillStyle = linear(edge, 0, left, 0, edge > 0 ? shadow : shadow + 'ab', shadow + '42', shadow + '1a')
    c.fillRect(edge, top, mirrorWidth, h - top)
    c.fillStyle = linear(left - trim, 0, left + trim, 0, '#10141b00', '#10141bcc', '#10141b00')
    c.fillRect(left - trim, header, 2 * trim, foot - header)
    c.fillStyle = light + '38'
    c.fillRect(left + trim * 0.15, header, Math.max(0.7, k * 4), foot - header)
    c.restore()
  }
}

export function paintOffice(b, img, w, h, ground, u, room) {
  // Blender's camera is level with the horizon at row 600. The wall has 200 source pixels per
  // metre. At 0.0036u per source pixel the wall projects at 0.72u per metre.
  // The nearest chair's feet (row 1020) land about one sixth of a runner's height behind his feet.
  const k = u * 0.0036
  const horizon = ground - 1.84 * u
  const top = horizon - HORIZON * k
  const bottom = top + HEIGHT * k
  const left = (w - WIDTH * k) / 2
  const extra = room === 72 ? Math.max(0, Math.min(top * 0.46, u * (h / w - 0.8) * 2.6)) : 0
  const roof = top - extra
  const [overhead, shadow, light] = FINISHES[room - 69]
  const { c, linear } = b
  function plate(sourceX, sourceWidth, x, wide) {
    const band = (from, to, at, height = (to - from) * k) =>
      c.drawImage(img, sourceX, from, sourceWidth, to - from, x, at, wide, height)
    if (extra) {
      band(0, SKY_TOP, roof)
      band(SKY_TOP, SKY_BOTTOM, roof + SKY_TOP * k, (SKY_BOTTOM - SKY_TOP) * k + extra)
      band(SKY_BOTTOM, HEIGHT, top + SKY_BOTTOM * k)
    } else band(0, HEIGHT, top)
    // The foreground starts with the plate's own edge colours, including the light on the floor.
    if (bottom < h) band(HEIGHT - 3, HEIGHT, bottom - 1, h - bottom + 1)
  }

  plate(0, WIDTH, left, WIDTH * k)
  if (extra > 0) skyGlass(b, left, top, WIDTH * k, k, extra)
  if (left > 0) sideWalls(b, plate, w, h, left, roof, horizon, k, shadow, light, room)
  if (roof > 0) {
    ceiling(c, w, roof, horizon, k, overhead, shadow, light)
    const blend = 65 * k
    c.fillStyle = linear(0, roof, 0, roof + blend, overhead, overhead + '00')
    c.fillRect(0, roof, w, blend)
  }
  if (bottom < h) {
    const blend = 115 * k
    c.fillStyle = linear(0, bottom - blend, 0, h, [0, shadow + '00'], [blend / (h - bottom + blend), shadow + '33'], [1, shadow])
    c.fillRect(0, bottom - blend, w, h - bottom + blend)
  }
}
