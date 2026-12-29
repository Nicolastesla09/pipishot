// The mood a new-order stage is dealt (level.mood): a grade painted once over the room, a few quiet
// things moving behind the players, and the words and sounds that go with it. Only the background is
// touched: the stream, the aim dots, the tag and every obstacle keep their own colours, and rain
// on the floor follows the same slip rule as weather-driven rain. Stages without a mood (order versions 1 and 2) look as before.

// The stickman's own remarks in each mood (lines-<lang>.js).
import { arenaWidth } from './camera.js'
import { isOldPlace } from './places.js'
import { omensAt } from './haunt.js'

export const MOOD_LINES = { comic: 'moodComic', calm: 'moodCalm', sad: 'moodSad', horror: 'moodHorror' }
export const MOOD_FIRST = 4.5 // s into a stage before the first of them
export const MOOD_EVERY = 19

// Rooms with blossom or leaves about: petals fall there, elsewhere it is thin indoor rain.
const PETAL_ROOMS = new Set([0, 2, 15, 22, 37, 40, 41, 49, 64, 65])
export const sadFall = (room) => (PETAL_ROOMS.has(room) ? 'petals' : 'rain')
// Tokyo, the storm deck, Rainhouse, Cargo Port and Monsoon Roof have rain in the
// artwork itself. This also covers indoor drizzle, independently of reduced motion.
const RAIN_SCENES = new Set([1, 16, 29, 31, 85])
export function rainyScene(level) {
  if (level.weather === 'rain' || level.weather === 'storm') return true
  if (!level.urinal && RAIN_SCENES.has(level.room)) return true
  return level.mood === 'sad' && level.weather !== 'snow' && (!!level.boss || sadFall(level.room) === 'rain')
}

export const horrorAccent = (room) => (room % 2 ? '#ff3a30' : '#3affa0')

const frac = (x) => x - Math.floor(x)
const noise = (n) => frac(Math.sin(n * 91.7 + 3.1) * 43758.5453)
// A level in 0..1 that steps at most once every `step` seconds, easing over to the next one.
function stepped(t, step, seed) {
  const k = Math.floor(t / step),
    into = Math.min(1, (t - k * step) / (step * 0.45))
  const from = noise(k - 1 + seed),
    to = noise(k + seed)
  return from + (to - from) * into * into * (3 - 2 * into)
}
export const SHADE_STEP = 0.65 // s: the light changes under twice a second
export const SHADE_MAX = 0.3 // never anywhere near black
// How much the horror light has sunk. Nothing moves with reduced motion.
export function shadeAlpha(mood, time, motion = true) {
  if (mood !== 'horror' || !motion) return 0
  const v = stepped(time, SHADE_STEP, 7)
  return v > 0.45 ? SHADE_MAX * (v - 0.45) / 0.55 : 0
}
export const lampAlpha = (time, motion = true) => (motion && stepped(time, 0.7, 41) < 0.3 ? 0.35 : 1)

export const GAGS = ['duck', 'roll', 'pigeon']
const GAG_EVERY = 13,
  GAG_FOR = 6
// The comic gag on stage now, if any: { kind, k } with k running 0..1.
export function gagAt(index, time) {
  const t = time + GAG_EVERY - 3
  const turn = Math.floor(t / GAG_EVERY),
    into = t - turn * GAG_EVERY
  if (turn < 1 || into >= GAG_FOR) return null
  return { kind: GAGS[(index + turn) % GAGS.length], k: into / GAG_FOR }
}

// ---- The grade, baked into the static background layer -------------------------------------------
// The men's room is graded before the urinals go in (bossroom.js), so they keep their own colour;
// its tiles take the comic warmth as a plain tint and horror sits a quarter lighter.
export function gradeMood(c, w, h, mood, room = 0, mensRoom = false) {
  if (!mood || mood === 'calm') return
  c.save()
  const fill = (op, style) => {
    c.globalCompositeOperation = op
    c.fillStyle = style
    c.fillRect(0, 0, w, h)
  }
  if (mood === 'comic') {
    if (mensRoom) fill('source-over', 'rgba(255,150,90,0.12)')
    else {
      fill('saturation', 'rgba(255,128,0,0.16)')
      fill('soft-light', 'rgba(255,176,64,0.42)')
    }
  } else if (mood === 'sad') {
    // Cool light that keeps the room's own colours, heavier overhead.
    fill('saturation', 'rgba(128,128,128,0.25)')
    const cool = c.createLinearGradient(0, 0, 0, h)
    cool.addColorStop(0, 'rgba(62,80,140,0.74)')
    cool.addColorStop(0.5, 'rgba(128,150,206,0.38)')
    cool.addColorStop(1, 'rgba(160,178,216,0.28)')
    fill('multiply', cool)
  } else if (mood === 'horror') {
    if (mensRoom) c.globalAlpha = 0.75
    fill('saturation', 'rgba(128,128,128,0.55)')
    fill('multiply', 'rgba(96,112,110,0.7)')
    const glow = c.createRadialGradient(w * 0.86, h * 0.3, 0, w * 0.86, h * 0.3, Math.max(w, h) * 0.6)
    glow.addColorStop(0, horrorAccent(room) + '2e')
    glow.addColorStop(1, horrorAccent(room) + '00')
    fill('source-over', glow)
    const dark = c.createRadialGradient(w * 0.5, h * 0.52, Math.min(w, h) * 0.3, w * 0.5, h * 0.52, Math.max(w, h) * 0.68)
    dark.addColorStop(0, 'rgba(0,4,6,0)')
    dark.addColorStop(1, 'rgba(0,4,6,0.82)')
    fill('source-over', dark)
  }
  c.restore()
}

// ---- What moves ----------------------------------------------------------------------------------
// Soft sprites, painted once: a frame is a handful of drawImage calls and two short paths.
const sprites = {}
function sprite(name, w, h, paint) {
  if (!sprites[name]) {
    const el = document.createElement('canvas')
    el.width = w
    el.height = h
    paint(el.getContext('2d'), w, h)
    sprites[name] = el
  }
  return sprites[name]
}
function radial(g, x, y, r, inner, outer) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r)
  grad.addColorStop(0, inner)
  grad.addColorStop(1, outer)
  g.fillStyle = grad
  g.fillRect(x - r, y - r, r * 2, r * 2)
}
const beam = () =>
  sprite('beam', 128, 256, (g, w, h) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = 'rgba(255,238,200,0.022)'
      g.beginPath()
      g.moveTo(w * 0.5 - 6 - i * 2, 0)
      g.lineTo(w * 0.5 + 6 + i * 2, 0)
      g.lineTo(w - 24 + i * 3, h)
      g.lineTo(24 - i * 3, h)
      g.fill()
    }
  })
const lampGlow = () => sprite('lamp', 128, 128, (g) => radial(g, 64, 64, 64, 'rgba(255,164,64,0.8)', 'rgba(255,140,40,0)'))
function duck(c, s) {
  c.fillStyle = '#f2c83c'
  c.beginPath()
  c.ellipse(0, -s * 0.34, s * 0.56, s * 0.34, 0, 0, Math.PI * 2)
  c.arc(s * 0.36, -s * 0.78, s * 0.26, 0, Math.PI * 2)
  c.moveTo(-s * 0.4, -s * 0.5)
  c.lineTo(-s * 0.74, -s * 0.74)
  c.lineTo(-s * 0.5, -s * 0.3)
  c.fill()
  c.fillStyle = '#e8792c'
  c.fillRect(s * 0.56, -s * 0.78, s * 0.24, s * 0.12)
  c.fillStyle = '#1c1c1c'
  c.fillRect(s * 0.4, -s * 0.88, s * 0.08, s * 0.08)
}
function roll(c, s, turn) {
  c.translate(0, -s * 0.5)
  // The loose end trailing behind it.
  c.fillStyle = '#e4e0d2'
  c.fillRect(s * 0.2, s * 0.36, s * 1.5, s * 0.14)
  c.rotate(turn)
  c.fillStyle = '#f0ece0'
  c.beginPath()
  c.arc(0, 0, s * 0.5, 0, Math.PI * 2)
  c.fill()
  c.strokeStyle = '#a8a294'
  c.lineWidth = Math.max(1, s * 0.07)
  c.beginPath()
  c.arc(0, 0, s * 0.18, 0, Math.PI * 2)
  c.moveTo(s * 0.18, 0)
  c.lineTo(s * 0.5, 0)
  c.stroke()
}
function dragonfly(c, s, t) {
  c.translate(0, -s * (0.9 + 0.3 * Math.sin(t * 5)))
  c.fillStyle = '#cfe8e0a0'
  for (const k of [-0.5, 0.5]) {
    c.beginPath()
    c.ellipse(k * s * 0.7, -s * 0.25 - Math.abs(Math.sin(t * 34)) * s * 0.18, s * 0.46, s * 0.13, k * 0.9, 0, Math.PI * 2)
    c.fill()
  }
  c.fillStyle = '#3c7c5c'
  c.fillRect(-s * 0.8, -s * 0.06, s * 1.4, s * 0.12)
  c.beginPath()
  c.arc(s * 0.62, 0, s * 0.16, 0, Math.PI * 2)
  c.fill()
}
// An old place's lamp: a clay dish of oil on a wooden bracket, its flame at (x, y).
function oilLamp(c, x, y, v) {
  c.fillStyle = '#ffd070'
  c.beginPath()
  c.moveTo(x, y - v * 0.11)
  c.quadraticCurveTo(x + v * 0.05, y - v * 0.02, x, y + v * 0.02)
  c.quadraticCurveTo(x - v * 0.05, y - v * 0.02, x, y - v * 0.11)
  c.fill()
  c.globalAlpha = 1
  c.fillStyle = '#8a4e30'
  c.beginPath()
  c.ellipse(x, y + v * 0.02, v * 0.09, v * 0.055, 0, 0, Math.PI)
  c.fill()
  c.fillStyle = '#4a2f16'
  c.fillRect(x - v * 0.12, y + v * 0.075, v * 0.18, v * 0.025)
}
function pigeon(c, s, blink) {
  c.fillStyle = '#8c94a4'
  c.beginPath()
  c.ellipse(0, -s * 0.4, s * 0.5, s * 0.36, -0.25, 0, Math.PI * 2)
  c.arc(s * 0.32, -s * 0.86, s * 0.25, 0, Math.PI * 2)
  c.moveTo(-s * 0.36, -s * 0.4)
  c.lineTo(-s * 0.86, -s * 0.12)
  c.lineTo(-s * 0.3, -s * 0.16)
  c.fill()
  c.fillStyle = '#5c8c7c'
  c.fillRect(s * 0.14, -s * 0.7, s * 0.3, s * 0.12)
  c.fillStyle = '#e8b23c'
  c.fillRect(s * 0.54, -s * 0.86, s * 0.18, s * 0.08)
  c.fillStyle = '#ffffff'
  c.beginPath()
  c.ellipse(s * 0.38, -s * 0.9, s * 0.11, blink ? s * 0.02 : s * 0.11, 0, 0, Math.PI * 2)
  c.fill()
  c.fillStyle = '#141414'
  if (!blink) c.fillRect(s * 0.38, -s * 0.93, s * 0.07, s * 0.07)
  // The ledge it stares from.
  c.fillStyle = '#5c5650'
  c.fillRect(-s * 0.8, -s * 0.06, s * 1.6, s * 0.12)
}

// Drawn first on the scene canvas, so everything else in the scene stands in front of it.
export function drawMood(c, m, g, hush = false, density = 1) {
  const mood = g.level.mood
  if (!mood) return
  const { w, ground, u } = m
  const moving = g.motion,
    t = moving ? g.time : 0
  const seam = ground - 0.6 * u,
    v = Math.max(u, 85) // small things stay readable on a phone
  c.save()
  if (mood === 'comic') {
    const drawn = moving && !hush && gagAt(g.index, t)
    // No rubber duck or paper roll in an old place: a bird, or over the swamp a dragonfly.
    const gag = drawn && isOldPlace(g.level.room) ? { ...drawn, kind: g.level.room === 55 ? 'dragonfly' : 'pigeon' } : drawn
    if (gag) {
      // Small and far off, along the foot of the wall or up on a ledge: plainly not in the way.
      const s = v * 0.2
      c.globalAlpha = Math.min(1, gag.k * 8, (1 - gag.k) * 8) * 0.92
      if (gag.kind === 'dragonfly') {
        c.translate(w * (0.04 + 0.25 * gag.k), ground - u * 1.6)
        dragonfly(c, s, t)
      } else if (gag.kind === 'pigeon') {
        c.translate(Math.max(s * 2, w * 0.09), ground - u * 1.9)
        pigeon(c, s, frac(t / 2.3) > 0.93)
      } else {
        c.translate(gag.kind === 'duck' ? gag.k * (w + s * 2) - s : w + s - gag.k * (w + s * 2), seam)
        if (gag.kind === 'duck') duck(c, s)
        else roll(c, s * 0.85, -gag.k * 22)
      }
    }
  } else if (mood === 'calm') {
    c.globalAlpha = 0.9
    c.drawImage(beam(), w * (0.3 + 0.12 * Math.sin(t * 0.09)) - u * 0.4, ground - u * 2.3, u * 0.8, u * 2.3)
    c.fillStyle = '#fff2c850'
    c.beginPath()
    for (let i = 0; i < Math.round(16 * density); i++) {
      const x = w * frac(i * 0.618 + 0.01 * Math.sin(t * 0.2 + i)) + Math.sin(t * 0.3 + i) * 9,
        y = ground - u * 2.3 * frac(i * 0.414 - t * 0.012)
      c.moveTo(x + 1.3, y)
      c.arc(x, y, 1.3, 0, Math.PI * 2)
    }
    c.fill()
  } else if (mood === 'sad') {
    // A wall lamp on its bracket, the only warm thing left.
    const span = arenaWidth(w, m.h)
    const x = (w - span) / 2 + Math.max(v * 0.24, span * 0.07),
      y = ground - v * 1.75
    c.globalAlpha = lampAlpha(t, moving)
    c.drawImage(lampGlow(), x - v * 0.55, y - v * 0.45, v * 1.1, v * 1.1)
    if (isOldPlace(g.level.room)) oilLamp(c, x, y, v)
    else {
    c.fillStyle = '#ffc060'
    c.beginPath()
    c.arc(x, y + v * 0.02, Math.max(4, v * 0.065), 0, Math.PI)
    c.fill()
    c.fillStyle = '#33302c'
    c.beginPath()
    c.moveTo(x - v * 0.09, y + v * 0.02)
    c.lineTo(x - v * 0.04, y - v * 0.07)
    c.lineTo(x + v * 0.04, y - v * 0.07)
    c.lineTo(x + v * 0.09, y + v * 0.02)
    c.fill()
    c.fillRect(x - v * 0.012, y - v * 0.13, v * 0.024, v * 0.07)
    c.fillRect(x - v * 0.055, y - v * 0.17, v * 0.11, v * 0.045)
    }
    c.globalAlpha = 1
    // A room with real rain or snow has enough falling already.
    if (!moving || ['rain', 'storm', 'snow'].includes(g.level.weather)) return c.restore()
    const petals = sadFall(g.level.room) === 'petals' && !g.level.boss
    c.beginPath()
    for (let i = 0; i < Math.round((petals ? 20 : 46) * density); i++) {
      const fall = frac(i * 0.381966 + t * (petals ? 0.05 : 0.17) * (0.8 + 0.4 * noise(i)))
      const px = w * frac(i * 0.618034) + (petals ? Math.sin(t * 0.8 + i) * 16 : -fall * 12),
        py = fall * ground
      if (petals) {
        c.moveTo(px + 4.8, py)
        c.ellipse(px, py, 4.8, 2.6, t * 0.7 + i, 0, Math.PI * 2)
      } else {
        c.moveTo(px, py)
        c.lineTo(px - 1.6, py + 14)
      }
    }
    if (petals) {
      c.fillStyle = '#f4b4ccd9'
      c.fill()
    } else {
      c.strokeStyle = '#d4e6ff80'
      c.lineWidth = 1.4
      c.stroke()
    }
  } else if (mood === 'horror') {
    // Eyes in the far corner.
    // Once they are missed, they stay away.
    const gone = omensAt(g.level, g.time, g.motion, g.cast).some((o) => o.omen === 'gone' && o.t > 0.3)
    const shut = gone || (moving && (frac(t / 4.7) > 0.95 || frac(t / 11) < 0.25))
    if (!shut) {
      const x = w - Math.max(u * 0.22, w * 0.05),
        y = ground - u * 1.55,
        r = Math.max(2.2, u * 0.028)
      c.globalAlpha = 0.85
      c.fillStyle = horrorAccent(g.level.room)
      c.beginPath()
      for (const dx of [-r * 2.4, r * 2.4]) {
        c.moveTo(x + dx + r * 1.3, y)
        c.ellipse(x + dx, y, r * 1.3, r * 0.8, 0, 0, Math.PI * 2)
      }
      c.fill()
    }
  }
  c.restore()
}

// ---- Sound ---------------------------------------------------------------------------------------
// Short synthesised motifs: [frequency, delay, length, volume, wave, end frequency].
export const MOTIFS = {
  comic: { every: 11, first: 2.5, notes: [[392, 0, 0.09, 0.032, 'triangle'], [523, 0.13, 0.09, 0.032, 'triangle'], [440, 0.26, 0.09, 0.03, 'triangle'], [659, 0.39, 0.16, 0.034, 'triangle', 700]] },
  sad: { every: 13, first: 3, notes: [[440, 0, 0.9, 0.03, 'sine'], [349, 0.75, 1, 0.028, 'sine'], [294, 1.6, 1.6, 0.026, 'sine', 291]] },
  // A far creak, over the drone that audio.js holds.
  horror: { every: 15, first: 6, notes: [[190, 0, 0.7, 0.014, 'sawtooth', 232], [236, 0.55, 0.9, 0.01, 'sawtooth', 170]] },
}
