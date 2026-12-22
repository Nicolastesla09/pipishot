// The boss stages' office men's room, painted in code like the other rooms: tiled back wall with the
// entrance door in the middle, a return wall on each side and a urinal against each of them.
import { brushes, prng } from './paint.js'
import { al, glow, pool, shade, wash, mottle, speckle, grain, masonry, block, cylinder, floor, filmGrain, occlude, path } from './materials.js'
import { ORIGIN, REAL_M, dimsOf } from './physics.js'
import { urinalOf, scene } from './urinal.js'

const M = 1 / REAL_M // world units in one metre
// One look per boss variant: daylight cream, cool teal, late evening.
const LOOKS = [
  { tones: ['#dcd6c6', '#d5cebd', '#e1dbcc', '#cfc8b6'], grout: '#8f897b', paint: ['#c4bdac', '#b3ac9b'], rail: '#6f7f82',
    side: ['#9aa6a4', '#94a09e', '#a0aba9'], sideGrout: '#565f60', door: ['#8a6a48', '#6e5236'], lamp: '#fff4dc', lampA: 0.3,
    floor: ['#8f887d', '#746e65', '#423e39'], divider: 'frosted', dim: 0 },
  { tones: ['#5e8793', '#66909b', '#567e8a', '#6c95a0'], grout: '#c4cac6', paint: ['#b8c4c4', '#a5b2b4'], rail: '#2f4a55',
    side: ['#c9ced0', '#c1c7ca', '#d0d5d6'], sideGrout: '#7d868c', door: ['#4f6470', '#3b4d58'], lamp: '#eaf6fb', lampA: 0.26,
    floor: ['#737d83', '#59636a', '#2c3338'], divider: 'black', dim: 0 },
  { tones: ['#4a4d57', '#444751', '#50535d', '#3f424b'], grout: '#20222a', paint: ['#3a3940', '#2f2e35'], rail: '#8a6a3c',
    side: ['#7a685e', '#73625a', '#82705f'], sideGrout: '#2c2420', door: ['#5a3a2c', '#44291f'], lamp: '#ffcf8c', lampA: 0.3,
    floor: ['#4c4a4e', '#37353a', '#18171b'], divider: 'frosted', dim: 0.1 },
]
export const DOOR_W = 0.92 // metres
export const DOOR_H = 2.12
export const seamOf = (m) => m.ground - 0.2 * m.u
// Fixtures keep the widths the stream meets: metres sideways are widened like the urinal's collision.
const wide = (m, level, metres) => metres * M * m.sx * (level.scale || 1)

function ceiling(b, w, top, m, look) {
  const { c } = b
  wash(b, 0, 0, w, top, 0, 0, 0, top, '#20242a', '#4a4e54')
  c.strokeStyle = '#00000050'
  c.lineWidth = 1
  for (let x = w / 2; x < w * 1.5; x += 0.6 * M * m.u) {
    for (const at of [x, w - x]) {
      c.beginPath()
      c.moveTo(at, top)
      c.lineTo(w / 2 + (at - w / 2) * 1.35, 0)
      c.stroke()
    }
  }
  wash(b, 0, top - 5, w, 5, 0, top - 5, 0, top, al(look.lamp, 0.5), '#00000070')
}
function lamp(b, x, y, pw, look) {
  const { c } = b
  c.fillStyle = '#70767a'
  c.fillRect(x - pw / 2 - 3, y - 8, pw + 6, 8)
  c.fillStyle = look.lamp
  c.fillRect(x - pw / 2, y - 3, pw, 6)
  pool(b, x, y + 4, pw, pw * 0.55, look.lamp, look.lampA)
  pool(b, x, y + pw, pw * 1.5, pw * 2, look.lamp, look.lampA * 0.4)
}
function door(b, m, level, look, cx) {
  const { c } = b
  const u = m.u
  const seam = seamOf(m)
  const dw = wide(m, level, DOOR_W),
    dh = DOOR_H * M * u,
    x = cx - dw / 2,
    y = seam - dh,
    frame = Math.max(3, u * 0.07)
  block(b, x - frame, y - frame, dw + frame * 2, dh + frame, '#b9bcbc', { r: 1, shadow: 0 })
  c.fillStyle = b.linear(x, 0, x + dw, 0, look.door[0], look.door[1])
  c.fillRect(x, y, dw, dh)
  grain(c, x, y, dw, dh, 0.14, 1, 9)
  c.strokeStyle = '#00000045'
  c.lineWidth = 1.5
  c.strokeRect(x + dw * 0.12, y + dh * 0.06, dw * 0.76, dh * 0.3)
  c.strokeRect(x + dw * 0.12, y + dh * 0.43, dw * 0.76, dh * 0.42)
  c.fillStyle = '#ffffff20'
  c.fillRect(x + dw * 0.12 + 1.5, y + dh * 0.06 + 1.5, dw * 0.76 - 3, 1)
  // Kick plate, lever handle and hinges.
  block(b, x + 2, seam - dh * 0.09, dw - 4, dh * 0.085, '#a9aeb2', { shadow: 0 })
  cylinder(b, x + dw * 0.82, seam - dh * 0.48, Math.max(3, u * 0.035), u * 0.14, '#c9ced2', 'v', 0.7)
  cylinder(b, x + dw * 0.82 - u * 0.1, seam - dh * 0.48 + u * 0.03, u * 0.1, Math.max(2.5, u * 0.03), '#c9ced2', 'h', 0.7)
  for (const k of [0.12, 0.5, 0.86]) {
    c.fillStyle = '#8a9094'
    c.fillRect(x, y + dh * k, 3, u * 0.09)
  }
  // Men's room pictogram, no lettering.
  const s = Math.min(dw * 0.32, u * 0.2),
    py = y + dh * 0.13
  b.box(cx - s / 2, py, s, s * 1.3, s * 0.14, '#eef0ee', '#30363a', 1)
  b.oval(cx, py + s * 0.27, s * 0.13, s * 0.13, '#22506e')
  b.box(cx - s * 0.2, py + s * 0.45, s * 0.4, s * 0.38, s * 0.08, '#22506e')
  c.fillStyle = '#22506e'
  c.fillRect(cx - s * 0.17, py + s * 0.8, s * 0.13, s * 0.36)
  c.fillRect(cx + s * 0.04, py + s * 0.8, s * 0.13, s * 0.36)
}
function accessories(b, m, level, room) {
  const { c } = b
  const u = m.u,
    seam = seamOf(m)
  const cx = m.X(room.door),
    half = wide(m, level, DOOR_W) / 2
  // Wall clock above the door: nearly home time.
  const r = 0.16 * M * u,
    y = seam - (DOOR_H + 0.36) * M * u
  shade(b, cx + 3, y + 4, r * 1.3, r * 1.3, 0.35)
  b.oval(cx, y, r, r, '#f4f2ea', 0, '#2b3034', Math.max(2, r * 0.16))
  c.strokeStyle = '#22262a'
  c.lineCap = 'round'
  for (const [a, len, lw] of [[2.62, 0.52, 0.12], [-1.15, 0.72, 0.08]]) {
    c.lineWidth = Math.max(1, r * lw)
    c.beginPath()
    c.moveTo(cx, y)
    c.lineTo(cx + Math.cos(a) * r * len, y + Math.sin(a) * r * len)
    c.stroke()
  }
  // Hand dryer and bin between the door and the boss.
  const left = cx - half - wide(m, level, 0.34),
    dw = wide(m, level, 0.24)
  block(b, left - dw / 2, seam - 1.42 * M * u, dw, 0.27 * M * u, '#cdd2d5', { r: 6, shadow: 0 })
  shade(b, left, seam - 1.1 * M * u, dw * 0.55, u * 0.03, 0.4)
  c.fillStyle = '#2b3238'
  c.fillRect(left - dw * 0.22, seam - 1.19 * M * u, dw * 0.44, 3)
  cylinder(b, left - dw * 0.55, seam - 0.55 * M * u, dw * 1.1, 0.55 * M * u, '#8b9296')
}
// A return wall seen nearly edge on: what each urinal stands against.
function sideWall(b, rnd, m, look, x0, x1, top, edge) {
  const { c } = b
  if (x1 <= x0) return
  masonry(b, rnd, x0, top, x1 - x0, m.ground - top, 0.3 * M * m.u, 0.3 * M * m.u, look.side, { grout: look.sideGrout, gap: 1.4, bond: 0, lit: 0.14, dark: 0.12 })
  const sign = edge === x0 ? 1 : -1
  wash(b, x0, top, x1 - x0, m.ground - top, edge, 0, edge + sign * 0.45 * m.u, 0, '#00000055', '#00000008')
  c.fillStyle = '#ffffff55'
  c.fillRect(edge - (sign > 0 ? 0 : 1.5), top, 1.5, m.ground - top)
  wash(b, edge - (sign > 0 ? 14 : 0), top, 14, m.ground - top, edge - sign * 14, 0, edge, 0, '#00000000', '#00000050')
}
// Screen point of (metres from the drain toward the wall, metres up) for the urinal at `tx`; `dir` is
// 1 when its wall is on the right, -1 on the left.
function projector(m, level, tx, dir) {
  const k = wide(m, level, 1),
    x0 = m.X(tx)
  return { k, P: (rx, ry) => [x0 + dir * rx * k, m.Y(ry * M)] }
}
function chrome(b, x, y, w, h, dir = 'v') {
  cylinder(b, x, y, w, h, '#b6bec4', dir, 0.75)
}
// A privacy screen beside the urinal, behind it from where we look.
function divider(b, m, look, u, P) {
  const [ax, top] = P(u.wall, Math.max(1.46, u.back.at(-1)[1] + 0.14))
  const [bx, bottom] = P(u.under.at(-1)[0] - 0.14, 0.34)
  const x = Math.min(ax, bx),
    w = Math.abs(bx - ax),
    h = bottom - top
  const { c } = b
  shade(b, x + w * 0.55, top + h * 0.55, w * 0.62, h * 0.55, 0.3)
  if (look.divider === 'black') {
    b.box(x, top, w, h, 4, b.linear(x, top, x + w, bottom, '#3a4046', '#15181c', '#0b0d10'), '#050607', 1.5)
    wash(b, x, top, w, h, x, top, x + w, top + h * 0.6, al('#ffffff', 0), al('#ffffff', 0.16), al('#ffffff', 0), al('#ffffff', 0))
  } else {
    b.box(x, top, w, h, 4, 'rgba(214,234,238,0.55)', '#8fa4ac', 1.5)
    grain(c, x, top, w, h, 0.22, 1.4)
    wash(b, x, top, w, h, x, top, x + w, top + h * 0.6, al('#ffffff', 0), al('#ffffff', 0.35), al('#ffffff', 0), al('#ffffff', 0))
  }
  for (const k of [0.1, 0.86]) chrome(b, ax - (ax > bx ? 7 : 0), top + h * k, 7, Math.max(6, m.u * 0.05))
}
// The stone niche the latrine sits in.
function niche(b, rnd, m, u, P) {
  const { c } = b
  const [wx] = P(u.wall, 0),
    [fx] = P(-0.36, 0)
  const x = Math.min(wx, fx),
    w = Math.abs(fx - wx),
    top = m.Y(1.85 * M)
  const stones = ['#7d776c', '#6f6a60', '#8a8377', '#666158']
  masonry(b, rnd, x, top, w, m.ground - top, 0.26 * M * m.u, 0.14 * M * m.u, stones, { grout: '#2a261f', gap: 2.4, jitter: 0.3, r: 3, lit: 0.2, dark: 0.3 })
  mottle(b, rnd, x, top, w, m.ground - top, 30, 8, m.u * 0.16, ['#20241a', '#d8ccb0', '#3c4a2c'], 0.18)
  wash(b, x, top, w, m.ground - top, x, 0, x + w, 0, '#00000010', '#00000060')
  block(b, x - 6, top - 0.14 * M * m.u, w + 10, 0.14 * M * m.u, '#8a8274', { r: 3, shadow: 0 })
  grain(c, x, top, w, m.ground - top, 0.2)
}
function latrine(b, rnd, m, level, u, P, k) {
  const { c } = b
  const half = level.drain / 2
  const [fx, sy] = P(-0.23, u.drainY),
    [wx, gy] = P(u.wall, 0),
    x = Math.min(fx, wx),
    w = Math.abs(wx - fx)
  // Stone front of the bench, then the wooden seat board seen a little from above.
  const [, under] = P(0, 0.405)
  shade(b, x + w / 2, gy, w * 0.7, m.u * 0.07, 0.5)
  masonry(b, rnd, x, under, w, gy - under, 0.17 * M * m.u, 0.13 * M * m.u, ['#a49a86', '#948a77', '#b0a690'],
    { grout: '#3a3428', gap: 2.4, jitter: 0.25, r: 3, lit: 0.22, dark: 0.26 })
  wash(b, x, under, w, gy - under, 0, under, 0, under + (gy - under) * 0.4, '#00000070', '#00000000')
  const lift = Math.max(7, 0.075 * M * m.u)
  const out = P(-0.26, u.drainY)[0]
  path(c, [[out, sy], [P(-0.22, 0)[0], sy - lift], [wx, sy - lift], [wx, sy]], b.linear(0, sy - lift, 0, sy, '#8a6238', '#b98a54'), '#2c1a0c', 1.2)
  const [bx, by] = P(-0.26, u.drainY)
  c.fillStyle = b.linear(0, by, 0, under, '#8c6238', '#5c3e22')
  c.fillRect(Math.min(bx, wx), by, Math.abs(wx - bx), under - by)
  grain(c, Math.min(bx, wx), sy - lift, Math.abs(wx - bx), under - sy + lift, 0.22, 9, 1)
  // The round hole: the target.
  const [hx] = P(0, 0)
  const rx = half * k,
    ry = Math.max(3, Math.min(lift * 0.48, rx * 0.34))
  b.oval(hx, sy - 1, rx + 2.5, ry + 1.6, '#d9ab70', 0, '#3a2410', 1)
  b.oval(hx, sy - 1, rx, ry, b.linear(0, sy - ry, 0, sy + ry, '#000000', '#2a1c10'))
}
// A urinal cut through the middle, so the basin and its drain hole can be seen.
function urinal(b, rnd, m, level, look, tx, dir) {
  const { c } = b
  const u = urinalOf(level.urinal)
  const { k, P } = projector(m, level, tx, dir)
  if (u.id === 'latrine') {
    niche(b, rnd, m, u, P)
    latrine(b, rnd, m, level, u, P, k)
    return
  }
  const half = level.drain / 2
  const stone = u.id === 'river'
  divider(b, m, look, u, P)
  const [wx] = P(u.wall, 0)
  const top = u.back.at(-1)[1]
  shade(b, wx - dir * k * 0.06, m.Y(((top + u.lip) / 2) * M), k * 0.3, m.u * 0.62, 0.34)
  const pipe = Math.max(3, m.u * 0.035)
  const [px] = P(u.wall - 0.07, 0)
  if (u.id === 'box') {
    // Exposed flush pipe and valve.
    chrome(b, px - pipe * 0.8, m.Y(1.85 * M), pipe * 1.6, m.Y(top * M) - m.Y(1.85 * M))
    for (const y of [1.2, 1.62]) b.box(px - pipe * 1.5, m.Y(y * M), pipe * 3, pipe * 1.2, 2, '#d7dde1', '#3c444a', 1)
    chrome(b, Math.min(px, wx), m.Y(1.85 * M), Math.abs(wx - px) + pipe, pipe * 1.5, 'h')
    b.oval(px - dir * pipe * 2.4, m.Y(1.62 * M) + pipe * 0.6, pipe * 1.4, pipe * 1.4, '#e8edf0', 0, '#3c444a', 1)
  } else {
    // A small flush button on the wall above.
    const [bx, by] = P(u.wall - 0.015, top + 0.16)
    b.oval(bx - dir * 2, by, pipe * 0.8, pipe * 1.5, b.linear(0, by - pipe, 0, by + pipe, '#eef2f4', '#8a9298'), 0, '#3c444a', 1)
  }
  if (u.id !== 'floor') {
    // Trap and waste pipe underneath.
    chrome(b, P(0.04, 0)[0] - pipe / 2, m.Y((u.drainY - 0.13) * M), pipe, m.Y((u.drainY - 0.34) * M) - m.Y((u.drainY - 0.13) * M))
    const x = P(0.04, 0)[0]
    chrome(b, Math.min(x, wx), m.Y((u.drainY - 0.31) * M), Math.abs(wx - x), pipe, 'h')
  }
  const line = (pts) => {
    for (const [x, y] of pts) c.lineTo(...P(x, y))
  }
  // Glazed (or stone) body.
  const outline = () => {
    c.beginPath()
    line([...u.under, u.inner, [-half, u.drainY], [half, u.drainY], ...u.back])
    line([[u.wall, top]])
    c.closePath()
  }
  outline()
  const front = P(u.under.at(-1)[0], 0)[0]
  c.fillStyle = stone
    ? b.linear(front, 0, wx, 0, '#b4ac9c', '#938a7a', '#645d50')
    : b.linear(front, 0, wx, 0, '#ffffff', '#eef1f2', '#bec7ce')
  c.fill()
  if (stone) {
    c.save()
    c.clip()
    const x = Math.min(front, wx),
      y = m.Y((top + 0.05) * M),
      w = Math.abs(wx - front),
      h = m.Y(0.3 * M) - y
    mottle(b, rnd, x, y, w, h, 26, 4, m.u * 0.09, ['#3a342a', '#e0d6c0', '#6c5c44'], 0.34)
    speckle(c, rnd, x, y, w, h, 220, ['#2a261e88', '#f0e8d866'], 1.6)
    c.restore()
    outline() // the pebbling drew its own paths
  }
  c.strokeStyle = stone ? '#3a342a' : '#39444c'
  c.lineWidth = Math.max(1.4, m.u * 0.012)
  c.lineJoin = 'round'
  c.stroke()
  // The far side of the basin, seen through the opening: up the inside of the back to where the far rim
  // begins, then down that rim to the lip.
  const end = u.back.findIndex(([x, y]) => x === u.farFrom[0] && y === u.farFrom[1])
  const inside = u.back.slice(0, end + 1).map(([x, y]) => [x - 0.012, y])
  const rim = u.farFrom
  c.beginPath()
  line([u.inner, [-half, u.drainY + 0.004], [half, u.drainY + 0.004], ...inside, rim, ...u.far])
  c.closePath()
  const high = m.Y(rim[1] * M),
    low = m.Y(u.drainY * M)
  c.fillStyle = stone ? b.linear(0, high, 0, low, '#050608', '#14171c', '#2c3138') : b.linear(0, high, 0, low, '#97a3ac', '#c6cfd5', '#e9eef0')
  c.fill()
  c.strokeStyle = stone ? '#6e6656' : '#77848d'
  c.lineWidth = stone ? 2.5 : 1
  c.stroke()
  // Highlights on the glaze and the lip.
  c.strokeStyle = stone ? '#ffffff70' : '#ffffffd0'
  c.lineWidth = Math.max(1.5, m.u * 0.014)
  c.lineCap = 'round'
  c.beginPath()
  const inner = inside.filter(([, y]) => y > u.drainY + 0.14 && y < rim[1] - 0.06)
  if (inner.length > 1) line(inner.map(([x, y]) => [x - 0.022, y]))
  c.stroke()
  c.strokeStyle = '#ffffffc0'
  c.beginPath()
  c.moveTo(...P(u.under.at(-1)[0] + 0.01, u.lip - 0.005))
  line([u.under.at(-2)].map(([x, y]) => [x + 0.025, y + 0.02]))
  c.stroke()
  // The drain hole: a chrome collar round the dark opening, as wide as what counts.
  const [hx, hy] = P(0, u.drainY)
  const rx = half * k,
    ry = Math.max(2.5, rx * 0.3)
  b.oval(hx, hy, rx + Math.max(2, m.u * 0.012), ry + 2, '#e4e9ec', 0, '#4c565e', 1)
  b.oval(hx, hy, rx, ry, b.linear(0, hy - ry, 0, hy + ry, '#05070a', '#28313a'))
}
export function paintRestroom(c, m, level) {
  const { w, h, ground, u } = m
  const b = brushes(c)
  const look = LOOKS[level.boss.variant % LOOKS.length]
  const room = scene(level, ORIGIN.x, REAL_M)
  const rnd = prng(4111 + level.boss.variant * 97)
  const seam = seamOf(m)
  const top = seam - 2.8 * M * u // ceiling
  const k = c.getTransform().a || 1
  const off = document.createElement('canvas')
  off.width = Math.max(1, Math.ceil(w * k))
  off.height = Math.max(1, Math.ceil(seam * k))
  const oc = off.getContext('2d')
  oc.setTransform(k, 0, 0, k, 0, 0)
  const o = brushes(oc)
  // Painted wall above, tiles up to the rail.
  const rail = seam - 2.35 * M * u
  wash(o, 0, 0, w, seam, 0, Math.max(0, top), 0, Math.max(1, rail), look.paint[1], look.paint[0])
  mottle(o, rnd, 0, 0, w, seam, Math.round(w / 40), 30, u * 0.5, ['#ffffff', '#20282c'], 0.06)
  const tile = 0.3 * M * u
  masonry(o, rnd, 0, rail, w, seam - rail, tile, tile / 2, look.tones, { grout: look.grout, gap: 1.5, bond: 0.5, lit: 0.18, dark: 0.12 })
  cylinder(o, 0, rail - 0.035 * M * u, w, 0.07 * M * u, look.rail, 'h', 0.45)
  grain(oc, 0, 0, w, seam, 0.07)
  if (top > 0) ceiling(o, w, top, m, look)
  const lampY = Math.max(top, 0) + 4
  const span = m.X(room.wallRight) - m.X(room.wallLeft)
  for (const at of [0.23, 0.77]) lamp(o, m.X(room.wallLeft) + span * at, lampY, Math.min(0.7 * M * u, span * 0.2), look)
  door(o, m, level, look, m.X(room.door))
  accessories(o, m, level, room)
  occlude(o, w, seam, 0.6)
  c.drawImage(off, 0, 0, w, seam)
  floor(b, w, h, seam, rnd, () => {
    c.save()
    c.globalAlpha = 0.16
    c.translate(0, seam)
    c.scale(1, -0.55)
    c.drawImage(off, 0, -seam, w, seam)
    c.restore()
  }, { cols: look.floor, tint: 0.09, joint: '#20242899', pitch: 0.12, gloss: 0.18, rough: 0.08 })
  wash(b, 0, seam, w, u * 0.09, 0, seam, 0, seam + u * 0.09, '#00000066', '#00000000')
  pool(b, m.X(room.door), ground, u * 2, u * 0.22, look.lamp, look.lampA * 0.45)
  // Return walls, then the two urinals that stand against them.
  const ceil = Math.max(0, top)
  const xl = m.X(room.wallLeft),
    xr = m.X(room.wallRight)
  sideWall(b, rnd, m, look, 0, xl, ceil, xl)
  sideWall(b, rnd, m, look, xr, w, ceil, xr)
  urinal(b, rnd, m, level, look, room.bossDrain, -1)
  urinal(b, rnd, m, level, look, level.x, 1)
  if (look.dim) {
    c.fillStyle = al('#0a0c18', look.dim)
    c.fillRect(0, 0, w, h)
  }
  glow(b, m.X(room.door), lampY, u * 1.15, look.lamp, look.lampA * 0.25)
  // The same HUD scrim and grain as the other painted rooms.
  c.fillStyle = b.linear(0, 0, 0, h, [0, '#080b10b0'], [0.17, '#080b1018'], [0.4, '#080b1000'], [Math.min(0.9, ground / h), '#080b1000'], [1, '#07090dc0'])
  c.fillRect(0, 0, w, h)
  filmGrain(c, 0.022)
}

// What moves: the door while the boss comes in, and a ring that draws the eye to the drain hole.
export function drawRestroom(b, m, g, t) {
  const level = g.level
  const { c } = b
  const state = g.bossState
  const e = state ? state.entrance : 1
  const open = e >= 1 ? 0 : e < 0.15 ? e / 0.15 : e < 0.6 ? 1 : Math.max(0, 1 - (e - 0.6) / 0.3)
  if (open > 0.01) {
    const room = scene(level, ORIGIN.x, REAL_M)
    const look = LOOKS[level.boss.variant % LOOKS.length]
    const seam = seamOf(m)
    const dw = wide(m, level, DOOR_W),
      dh = DOOR_H * M * m.u,
      x = m.X(room.door) - dw / 2,
      y = seam - dh
    c.fillStyle = b.linear(0, y, 0, seam, '#1c222a', '#39424a')
    c.fillRect(x, y, dw, dh)
    // The leaf swings into the corridor.
    const leaf = dw * (1 - 0.82 * open)
    path(c, [[x, y], [x + leaf, y + dh * 0.035 * open], [x + leaf, seam - dh * 0.035 * open], [x, seam]],
      b.linear(x, 0, x + leaf, 0, look.door[1], look.door[0]))
  }
  const dims = dimsOf(level)
  const x = m.X(level.x),
    y = m.Y(dims.floor),
    rx = dims.drain * m.sx * level.scale
  const pulse = g.motion ? 0.5 + 0.5 * Math.sin(t * 3.2) : 0.5
  b.oval(x, y, rx + 4 + 2 * pulse, Math.max(2.5, rx * 0.3) + 3 + pulse, null, 0, al('#62d8ff', 0.45 + 0.4 * pulse), 1.8)
}
