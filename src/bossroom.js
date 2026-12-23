// The boss stages' office men's room: rendered pictures of the room and its fixtures (see
// tools/restroom.py) put together for the screen at hand, with a urinal against each side wall.
import { brushes } from './paint.js'
import { al, filmGrain } from './materials.js'
import { ORIGIN, REAL_M, dimsOf } from './physics.js'
import { urinalOf, scene } from './urinal.js'
import { PICTURES, urinalPicture, sheet, ready, place, seenAt, shrink } from './restroomart.js'
import { picture, lookOf } from './scenes.js'

const M = 1 / REAL_M // world units in one metre
// Fourteen men's rooms. The first three (daylight cream, cool teal, late evening) are built into the
// page, the others are loaded on demand. `tone` settles the fixtures, which are rendered once, into
// the light of the room.
export const LOOKS = [
  null, '#0c2a3a1c', '#2a14084d', '#3a22082e', null, '#3c0c5c48', null,
  '#2838102c', '#14280c30', '#48200840', '#32200a28', '#46180430', '#0828542c', '#44180a34',
].map((tone) => ({ tone }))
// The picture of this stage's room, or one of the built-in three while it is not there.
function roomPicture(level) {
  const n = lookOf(level)
  const img = n < 3 ? null : picture('wc-' + n)
  return img ? { img, look: LOOKS[n] } : { img: sheet('room' + (n % 3)), look: LOOKS[n % 3] }
}
const DOOR = { half: 0.46, top: 2.12, depth: 0.925 } // metres
// Fixtures keep the widths the stream meets: metres sideways are widened like the urinal's collision.
const wide = (m, level) => M * m.sx * (level.scale || 1)

// Repeat a picture sideways, every other copy mirrored so the edges meet.
function across(c, img, picture, cx, y, kx, ky, w) {
  const span = (picture.x[1] - picture.x[0]) * kx
  const n = Math.max(0, Math.ceil((w / 2 - span / 2) / span))
  for (let i = -n; i <= n; i++) place(c, img, picture, cx + i * span, y, i % 2 ? -kx : kx, ky)
}
// A side wall seen from the room: its receding face, then its tiled front as far as the screen goes.
function pier(c, img, m, x, dir, kx, ky) {
  const { at, x: [x0, x1], z } = PICTURES.pier
  const perMetre = at[2] / (x1 - x0)
  const front = { at: [at[0] - x0 * perMetre, at[1], x1 * perMetre, at[3]], x: [0, x1], z }
  const reach = dir > 0 ? m.w - x : x
  for (let i = Math.floor(reach / (x1 * kx)); i > 0; i--) place(c, img, front, x + dir * i * x1 * kx, m.ground, dir * kx, ky)
  place(c, img, PICTURES.pier, x, m.ground, dir * kx, ky)
  // Its reflection in the polished floor, fading with distance.
  const rows = 8,
    tall = 0.07 // metres in one row
  const metre = at[3] / z[1]
  for (let i = 0; i < rows; i++) {
    c.globalAlpha = 0.24 * (1 - i / rows) ** 2
    const top = at[1] + at[3] - (i + 1) * tall * metre
    c.save()
    c.translate(x, m.ground + i * tall * ky)
    c.scale(dir, -1)
    for (let from = 0; from < reach; from += x1 * kx) c.drawImage(img, front.at[0], top, front.at[2], tall * metre, from, -tall * ky, x1 * kx, tall * ky)
    c.restore()
  }
  c.globalAlpha = 1
}
// The hole that counts, as wide as this stage's: a chrome collar, or a sawn edge in the latrine's board.
function hole(b, m, level, tx, kx) {
  const u = urinalOf(level.urinal)
  const x = m.X(tx),
    y = m.Y(u.drainY * M)
  const rx = (level.drain / 2) * kx
  if (u.id === 'latrine') {
    const ry = Math.max(3, rx * 0.3)
    b.oval(x, y - ry - 1, rx + 2.5, ry + 1.6, '#c08d55', 0, '#3a2410', 1)
    b.oval(x, y - ry - 1, rx, ry, b.linear(0, y - ry * 2, 0, y, '#000000', '#2a1c10'))
    return
  }
  const ry = Math.max(2.5, rx * 0.3)
  b.oval(x, y, rx + Math.max(2, m.u * 0.012), ry + 2, '#e4e9ec', 0, '#4c565e', 1)
  b.oval(x, y, rx, ry, b.linear(0, y - ry, 0, y + ry, '#05070a', '#28313a'))
}
// The two urinals and their screens, on a layer of their own so the room's light can tint them.
function fixtures(m, level, look, room, kx, ky, ratio) {
  const off = document.createElement('canvas')
  off.width = Math.ceil(m.w * ratio)
  off.height = Math.ceil(m.h * ratio)
  const c = off.getContext('2d')
  c.setTransform(ratio, 0, 0, ratio, 0, 0)
  const b = brushes(c)
  const img = sheet('fixtures')
  for (const [x, dir] of [[room.wallLeft, -1], [room.wallRight, 1]]) {
    if (level.urinal !== 'latrine') place(c, img, PICTURES.divider, m.X(x), m.ground, dir * kx, ky)
    place(c, img, urinalPicture(level.urinal), m.X(x), m.ground, dir * kx, ky)
  }
  hole(b, m, level, room.bossDrain, kx)
  hole(b, m, level, level.x, kx)
  if (look.tone) {
    c.globalCompositeOperation = 'source-atop'
    c.fillStyle = look.tone
    c.fillRect(0, 0, m.w, m.h)
  }
  return off
}
// The colour this stage's room lays over what stands in it.
export const roomTone = (level) => roomPicture(level).look.tone
// Returns false while the sheets are still loading, so the caller can come back.
// `grade` tints the room before the urinals go in.
export function paintRestroom(c, m, level, grade) {
  const { w, h, ground, u } = m
  const { img, look } = roomPicture(level)
  const b = brushes(c)
  c.fillStyle = '#14181c'
  c.fillRect(0, 0, w, h)
  if (!ready(img, sheet('fixtures'))) return false
  const room = scene(level, ORIGIN.x, REAL_M)
  const cx = m.X(room.door)
  const kx = wide(m, level),
    ky = M * u
  // On tall screens the ceiling and the floor stretch to the edges.
  const { ceil, floor, wall } = PICTURES
  const over = Math.max(1, (ground / ky - ceil.z[0]) / (ceil.z[1] - ceil.z[0]))
  const under = Math.max(1, ((h - ground) / ky + floor.z[1]) / (floor.z[1] - floor.z[0]))
  across(c, img, ceil, cx, ground + ceil.z[0] * (over - 1) * ky, kx, ky * over, w)
  across(c, img, floor, cx, ground + floor.z[1] * (under - 1) * ky, kx, ky * under, w)
  place(c, img, wall, cx, ground, kx, ky)
  pier(c, img, m, m.X(room.wallLeft), -1, kx, ky)
  pier(c, img, m, m.X(room.wallRight), 1, kx, ky)
  grade?.(c)
  c.drawImage(fixtures(m, level, look, room, kx, ky, c.getTransform().a || 1), 0, 0, w, h)
  // The same HUD scrim and grain as the painted rooms.
  c.fillStyle = b.linear(0, 0, 0, h, [0, '#080b10b0'], [0.17, '#080b1018'], [0.4, '#080b1000'], [Math.min(0.9, ground / h), '#080b1000'], [1, '#07090dc0'])
  c.fillRect(0, 0, w, h)
  filmGrain(c, 0.022)
  return true
}

// What moves: the door while the boss comes in, and a ring that draws the eye to the drain hole.
export function drawRestroom(b, m, g, t) {
  const level = g.level
  const { c } = b
  const state = g.bossState
  const e = state ? state.entrance : 1
  const open = state?.visit !== undefined ? state.door : e >= 1 ? 0 : e < 0.15 ? e / 0.15 : e < 0.6 ? 1 : Math.max(0, 1 - (e - 0.6) / 0.3)
  const { img } = roomPicture(level)
  if (open > 0.01 && ready(img)) {
    const cx = m.X(scene(level, ORIGIN.x, REAL_M).door)
    const kx = wide(m, level),
      ky = M * m.u
    const half = DOOR.half * shrink(DOOR.depth),
      top = seenAt(DOOR.top, DOOR.depth),
      { at, x: [x0], z: [z0, z1] } = PICTURES.wall
    const px = at[2] / -x0 / 2,
      pz = at[3] / (z1 - z0)
    const x = cx - half * kx,
      y = m.ground - top * ky,
      dw = 2 * half * kx,
      dh = (top - z0) * ky
    c.fillStyle = b.linear(0, y, 0, y + dh, '#10141a', '#2c333a')
    c.fillRect(x, y, dw, dh)
    // The leaf swings into the corridor, away from the light.
    const leaf = dw * (1 - 0.82 * open)
    c.drawImage(img, at[0] + (-half - x0) * px, at[1] + (z1 - top) * pz, 2 * half * px, (top - z0) * pz, x, y, leaf, dh)
    c.fillStyle = al('#05070a', 0.45 * open)
    c.fillRect(x, y, leaf, dh)
  }
  const dims = dimsOf(level)
  const x = m.X(level.x),
    y = m.Y(dims.floor),
    rx = dims.drain * m.sx * level.scale
  const pulse = g.motion ? 0.5 + 0.5 * Math.sin(t * 3.2) : 0.5
  b.oval(x, y, rx + 4 + 2 * pulse, Math.max(2.5, rx * 0.3) + 3 + pulse, null, 0, al('#62d8ff', 0.45 + 0.4 * pulse), 1.8)
}
