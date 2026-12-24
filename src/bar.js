// The open bar: drinks that change the physics. They are poured in free mode only (code t-free-1..3), so
// nothing here can touch a career, a Reality Check or a dare. What is active hangs on the game's own copy
// of the level (level.brew), where the guide, the stream and a replay all read it.
//
// The rules, the same for every drink:
//   - a refill takes water back up to a full tank, or to two tanks while beer is working; what beer added
//     beyond one tank is lost the moment it wears off
//   - two may work at once; the same one again starts its time afresh, it does not stack; a third pushes
//     out the one with the least time left
//   - speeds multiply, never past SPEED_MAX; tea steadies whatever shake the others bring
//   - the percentage is always out of one full tank, whatever was drunk
import { hashUnit } from './hazards.js'

export const FULL = 200 // units in a tank (physics.js TANK)
export const MIX = 2
export const SPEED_MAX = 1.45
const RAMP = 0.35 // s for a shake to come and go
const CLIMB = 1.1 // s of steady fire until a recoil is all there
const DROP = 0.35 // ... and after letting go, until it is gone
export const SLIDE = 0.5 // world units coffee with an energy drink pushes him back
// Beer: from when in its time the aim turns round, and how long before that it says so.
export const FLIPS = [[4.5, 7], [10.5, 13]]
export const FLIP_WARN = 1.5

// refill: tank units. lasts: s. speed, wind, sway: factors. shake: [degrees, rate]. recoil: degrees.
// late: s it goes on after letting go. slow: how many times longer between drops.
export const BREWS = {
  water: { refill: 70, lasts: 0, color: '#4fc3f7', accent: '#c9f1ff', vessel: 'bottle' },
  coffee: { refill: 30, lasts: 9, speed: 1.18, shake: [2.4, 23], color: '#8a5530', accent: '#e8cfae', vessel: 'glass' },
  beer: { refill: 110, lasts: 14, roomy: true, drunk: 0.6, color: '#f2b01e', accent: '#fff2c4', vessel: 'mug' },
  energy: { refill: 30, lasts: 8, speed: 1.2, wind: 0.12, recoil: 9, color: '#39ffd0', accent: '#eaff3b', vessel: 'can' },
  beet: { refill: 40, lasts: 14, marks: true, color: '#c2185b', accent: '#ff8fc0', vessel: 'glass' },
  tea: { refill: 50, lasts: 12, speed: 0.88, steady: 0.25, color: '#7fae3c', accent: '#dcefb0', vessel: 'glass' },
  chilli: { refill: 10, lasts: 7, speed: 1.34, late: 0.7, color: '#f0391c', accent: '#ffb08a', vessel: 'bottle' },
  ice: { refill: 60, lasts: 12, cool: true, shake: [1.4, 41], color: '#a9e2ff', accent: '#ffffff', vessel: 'glass' },
  milk: { refill: 60, lasts: 10, speed: 0.95, slow: 2, color: '#f4f1e6', accent: '#ffffff', vessel: 'carton' },
  mystery: { color: '#b06cff', accent: '#ecd9ff', vessel: 'bottle' },
}
export const DRINK_IDS = Object.keys(BREWS)
const SECRETS = DRINK_IDS.filter((id) => id !== 'water' && id !== 'mystery')
export const secretOf = (seed, n) => SECRETS[Math.floor(hashUnit(seed, 900 + n) * SECRETS.length)]

const clamp01 = (x) => Math.max(0, Math.min(1, x))
export const freshBrew = (seed) => ({ seed, poured: 0, list: [], push: 0, back: 0, marks: [], anchor: null })

// Those at work now, the newest last.
export const activeBrews = (level, time) => (level?.brew ? level.brew.list.filter((it) => time < it.until) : [])
const steadiness = (list) => list.reduce((k, it) => k * (BREWS[it.id].steady ?? 1), 1)
export const roomFor = (level, time) => (activeBrews(level, time).some((it) => BREWS[it.id].roomy) ? -FULL : 0)

// The factors the launch and the flight are multiplied by.
export function brewFactors(level, time) {
  const list = activeBrews(level, time)
  const f = { speed: 1, wind: 1, sway: steadiness(list), slow: 1, late: 0 }
  for (const { id } of list) {
    const b = BREWS[id]
    f.speed *= b.speed ?? 1
    f.wind *= b.wind ?? 1
    f.slow = Math.max(f.slow, b.slow ?? 1)
    f.late = Math.max(f.late, b.late ?? 0)
    // Warm air is what bends the aim on a hot day; a cold drink leaves none of that.
    if (b.cool && /^(?:heat|humid)$/.test(level.weather)) f.sway = 0
  }
  f.speed = Math.min(SPEED_MAX, f.speed)
  return f
}
// 'warn' and 'on' while beer turns the aim round, with how far along that is.
export function flipState(level, time) {
  const beer = activeBrews(level, time).find((it) => it.id === 'beer')
  if (beer) {
    const t = time - beer.from
    for (const [from, to] of FLIPS) {
      if (t >= from && t < to) return { phase: 'on', k: (t - from) / (to - from) }
      if (t >= from - FLIP_WARN && t < from) return { phase: 'warn', k: (t - from + FLIP_WARN) / FLIP_WARN }
    }
  }
  return { phase: '', k: 0 }
}
// Degrees the drinks add to an aim at `angle`: shakes, recoil, and the aim turned round its anchor.
export function brewAngle(level, time, angle) {
  if (!level?.brew) return 0
  const list = activeBrews(level, time),
    steady = steadiness(list)
  let add = 0
  for (const it of list) {
    const { shake, recoil } = BREWS[it.id]
    if (shake) add += shake[0] * steady * Math.sin(shake[1] * time) * clamp01(Math.min(time - it.from, it.until - time) / RAMP)
    if (recoil) add += recoil * level.brew.push
  }
  if (level.brew.anchor !== null && flipState(level, time).phase === 'on') add += 2 * (level.brew.anchor - angle)
  return add
}

// What is drunk. Returns { id, secret, refill, out, floor }: the drink that works, whether it was the
// mystery bottle, which one it pushed out, and the least `spent` may now be.
export function pour(level, id, time) {
  const { brew } = level
  const secret = id === 'mystery'
  if (secret) id = secretOf(brew.seed, brew.poured)
  brew.poured++
  const drink = BREWS[id]
  let out = null
  brew.list = activeBrews(level, time)
  if (drink.lasts) {
    const again = brew.list.findIndex((it) => it.id === id)
    if (again >= 0) brew.list.splice(again, 1)
    else if (brew.list.length >= MIX) {
      out = brew.list.reduce((a, b) => (b.until < a.until ? b : a))
      brew.list.splice(brew.list.indexOf(out), 1)
    }
    brew.list.push({ id, from: time, until: time + drink.lasts, secret })
  }
  if (id === 'beer') brew.anchor = null
  brew.last = { id, secret, at: time }
  return { id, secret, refill: drink.refill, out: out?.id || null, floor: roomFor(level, time) }
}

// Once per step. Returns what wore off just now.
export function stepBrew(level, time, dt, firing, angle) {
  const { brew } = level
  const gone = brew.list.filter((it) => time >= it.until)
  if (gone.length) brew.list = activeBrews(level, time)
  const works = (id) => brew.list.some((it) => it.id === id)
  const kick = works('energy')
  brew.push = clamp01(brew.push + (firing && kick ? dt / CLIMB : -dt / DROP))
  const slide = firing && kick && works('coffee')
  brew.back = Math.max(0, Math.min(SLIDE, brew.back + (slide ? dt * 0.55 : -dt * 0.9)))
  const drunk = brew.list.find((it) => BREWS[it.id].drunk)
  level.drunk = drunk ? BREWS[drunk.id].drunk * steadiness(brew.list) : 0
  // The aim turns round the angle it had as the turning began.
  if (flipState(level, time).phase !== 'on') brew.anchor = null
  else brew.anchor ??= angle
  return gone.map((it) => it.id)
}

// Beetroot: where each drop came down stays marked for a while, never over the bowl's mouth.
export const MARK_LIFE = 20
const MARKS = 60
export function markDrop(level, x, y, time, mouth) {
  if (!activeBrews(level, time).some((it) => BREWS[it.id].marks)) return
  if (Math.abs(x - mouth.x) < mouth.half && y > mouth.y - 0.12) return
  const { marks } = level.brew
  const near = marks.find((m) => Math.hypot(m.x - x, m.y - y) < 0.05)
  if (near) {
    near.at = time
    near.n = Math.min(6, near.n + 1)
  } else marks.push({ x, y, at: time, n: 1 })
  if (marks.length > MARKS) marks.shift()
}

// ---- Looks -----------------------------------------------------------------------------------------
// The stream's colours, by the newest drink that has any: casing, body, light, core, shade.
const TINT = {
  coffee: ['#1c0d02e0', '#a86b35', '#d9a066ef', '#fbe6c8ed', '#6e4018c9'],
  energy: ['#063b3ce0', '#25f5c4', '#c8ff4aef', '#ffffffed', '#12b7d8c9'],
  beet: ['#2a0417e0', '#d01f6b', '#ff6fa9ef', '#ffd9e8ed', '#8c0f47c9'],
  tea: ['#14230ae0', '#9ccc52', '#d8f29aef', '#f7ffdced', '#6b9a2dc9'],
  chilli: ['#310600e0', '#ff4a1f', '#ff9a3cef', '#ffe9a8ed', '#c51d08c9'],
  ice: ['#0d2c3fe0', '#a7e3ff', '#e4f8ffef', '#ffffffed', '#6bbbe6c9'],
  milk: ['#3a352be0', '#f3efe2', '#ffffffef', '#ffffffed', '#cfc8b4c9'],
}
export function tintOf(level, time) {
  const list = activeBrews(level, time).filter((it) => TINT[it.id])
  return list.length ? TINT[list.at(-1).id] : null
}

// The HUD sign: the turning of the controls comes before anything else.
export function brewSign(level, time) {
  const { phase, k } = flipState(level, time)
  if (phase) return { key: phase === 'on' ? 'flipOn' : 'flipSoon', icon: 'stagger', state: phase, fill: phase === 'on' ? 1 - k : k }
  return null
}
