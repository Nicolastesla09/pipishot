// Crossing Streams: two people on either side of one bowl, on one keyboard. Built on the main game's
// physics constants, bladder curve, weather, midpoint integrator, burst lock, anti-probe shifts, rim
// splash-back and self-hits. The bowl stands at x = 0 and both sides mirror each other exactly, so the
// same keys give the same score on either side (tests/duel.test.js swaps them). Nothing here is random,
// and nothing depends on which side is looked at first.
import { G, HALF, LID_Y, MAX_LEAKS, MIN_BURST, ORIGIN, RIM, STEP, WEATHER, bladderPressure, clamp, integrate, weatherOf } from './physics.js'
import { hashUnit } from './hazards.js'

export const DUEL = { version: 2 }
export const KEYS = { up: 1, down: 2, more: 4, less: 8, fire: 16 }
// Where the water leaves him, the bowl, the shut lid and how close two drops come to clash.
export const FIELD = {
  x: 4.1,
  y: ORIGIN.y,
  rim: RIM,
  half: HALF,
  lip: 0.135,
  lidY: LID_Y,
  lidHalf: 0.57,
  body: 3.92,
  tall: 1.75,
  end: 6.2,
}
export const REACH = 0.15
export const ROUND_TIME = 25
export const DROPS = 720 // in a full tank: 12 s of holding (60 parcels/s at 120 Hz)
export const MAX_SHIFTS = 2
export const ROUNDS = [
  { id: 'open', weather: 'calm', g: G, power: 44 },
  { id: 'lid', weather: 'calm', g: G, power: 44, lid: { every: 5, open: 3.3, warn: 0.7 } },
  { id: 'low', weather: 'lowgrav', g: G * WEATHER.lowgrav.gravity, power: 21 },
]
const BOUNCE = 0.35
const AIM_RATE = 42, // degrees and percent a second
  POWER_RATE = 48
export const AIM = { min: -30, max: 145, start: 52 }
export const POWER = { min: 10, max: 100, start: 44 }

// The lid at a time: shut or not, and how close it is to closing (0..1).
export function lidAt(rule, time) {
  if (!rule.lid) return { shut: false, warn: 0 }
  const { every, open, warn } = rule.lid
  const at = time % every
  return { shut: at >= open, warn: at >= open ? 0 : clamp((at - (open - warn)) / warn, 0, 1) }
}
// Human bladder curve matching the main game (physics.js bladderPressure).
export const staminaOf = (left) => bladderPressure(DROPS - left, DROPS)
// Main-game launch speed formula using bladder pressure, weather scale and per-drop spread.
export function speedOf(power, left, weather = 'calm', spread = 0) {
  const stamina = staminaOf(left)
  const pFactor = stamina >= 20 ? 0.61 + 0.0039 * stamina : 0.34 + 0.0174 * stamina
  const w = weatherOf({ weather })
  return (3.34 + power * 0.079) * (pFactor + 0.006 * spread * (w.spread || 1)) * w.speedScale
}
// Main-game weather sway (zero in calm/lowgrav; identical for both players).
export function swayOf(time, weather = 'calm') {
  const w = weatherOf({ weather })
  return w.swayAmp
    ? Math.sin(time * w.swayFreq) * w.swayAmp + Math.cos(time * w.swayFreq * 0.63) * w.swayAmp * 0.35
    : 0
}
// Tapered concave porcelain toilet silhouette matching the sculpted bowl in duelart.js.
const BOWL_PROFILE = [
  [0, 0.36],
  [0.07, 0.36],
  [0.14, 0.255],
  [0.29, 0.265],
  [0.42, 0.335],
  [0.54, 0.465],
  [0.67, 0.545],
  [FIELD.rim, FIELD.half + FIELD.lip],
]
export function bowlHalfAt(y) {
  const cy = clamp(y, 0, FIELD.rim)
  for (let i = 1; i < BOWL_PROFILE.length; i++) {
    const [y0, w0] = BOWL_PROFILE[i - 1],
      [y1, w1] = BOWL_PROFILE[i]
    if (cy <= y1) return w0 + ((w1 - w0) * (cy - y0)) / (y1 - y0)
  }
  return FIELD.half + FIELD.lip
}
const zoneAt = (y) => (y > 1.28 ? 'head' : y > 0.72 ? 'body' : 'leg')
function stain(side, zone) {
  if (side.stains.filter((z) => z === zone).length < 4) side.stains.push(zone)
}

// A round starts from an aim that is about right, until the pressure drops.
const player = (sign, power = POWER.start) => ({
  sign, keys: 0, angle: AIM.start, power, left: DROPS, fired: 0, scored: 0, clashed: 0, hits: 0,
  firing: false, releasing: false, burstLock: 0, burst: 0, bursts: 0, cooldown: 0,
  shifts: 0, probed: false, windShift: 0, leaks: 0, selfHits: 0,
  wetUntil: -1, reaction: 0, zone: '', stains: [],
})

export class Duel {
  constructor(round = 0) {
    this.rule = ROUNDS[round]
    this.steps = 0
    this.sides = [player(-1, this.rule.power), player(1, this.rule.power)]
    this.drops = [[], []]
    this.events = [] // what the picture and the sound make of the last step
    this.pairs = 0 // pairs looked at in the last step
    this.over = false
  }
  get time() {
    return this.steps * STEP
  }
  // Keys held by a side, as a sum of KEYS.
  press(side, keys) {
    this.sides[side].keys = keys
  }
  // Cancel any active burst lock (pause, window blur, round end), matching Game.halt().
  halt() {
    for (const s of this.sides) {
      s.firing = false
      s.releasing = false
      s.burstLock = 0
    }
  }
  step() {
    if (this.over) return
    this.events.length = 0
    this.steps++
    for (const s of this.sides) s.reaction = Math.max(0, s.reaction - STEP)
    for (const [i, s] of this.sides.entries()) this.drive(s, this.drops[i])
    for (let i = 0; i < 2; i++) for (const d of this.drops[i]) this.move(d, this.sides[i])
    this.collide()
    const { shut } = lidAt(this.rule, this.time)
    for (let i = 0; i < 2; i++) this.drops[i] = this.drops[i].filter((d) => !this.land(d, this.sides[i], this.sides[1 - i], shut))
    const air = this.drops[0].length + this.drops[1].length
    if (this.time >= ROUND_TIME || (!air && !this.sides[0].left && !this.sides[1].left)) this.over = true
  }
  drive(s, drops) {
    const on = (key) => (s.keys & key ? 1 : 0)
    s.angle = clamp(s.angle + (on(KEYS.up) - on(KEYS.down)) * AIM_RATE * STEP, AIM.min, AIM.max)
    s.power = clamp(s.power + (on(KEYS.more) - on(KEYS.less)) * POWER_RATE * STEP, POWER.min, POWER.max)
    const want = !!on(KEYS.fire) && s.left > 0
    const was = s.firing
    if (want) {
      if (!was) {
        s.bursts++
        s.burstLock = MIN_BURST
        // Symmetric anti-probe shifts on bursts 3 and 6 (main-game MAX_SHIFTS = 2).
        if (s.shifts < MAX_SHIFTS && (s.bursts === 3 || s.bursts === 6)) {
          s.shifts++
          s.probed = true
          s.windShift = s.shifts === 1 ? -1.4 : 1.4
        }
      }
      s.firing = true
      s.releasing = false
    } else if (was && s.burstLock > 0) {
      s.releasing = true
    } else {
      s.firing = false
      s.releasing = false
    }
    if (s.cooldown > 0) s.cooldown--
    if (!s.firing || s.left <= 0 || s.cooldown > 0) return
    const spent = DROPS - s.left
    const spread = Math.sin(spent * 0.246) * 0.65 + Math.cos(spent * 0.48) * 0.35
    const w = weatherOf({ weather: this.rule.weather })
    const pressure = staminaOf(s.left)
    const angle = ((s.angle + swayOf(this.time, this.rule.weather) + spread * (w.spread || 1) * 0.53) * Math.PI) / 180
    const v = speedOf(s.power, s.left, this.rule.weather, spread)
    s.left--
    if (s.burstLock > 0) s.burstLock--
    const fill = s.left / DROPS
    s.cooldown = fill >= 0.22 ? 2 : fill >= 0.09 ? 3 : 4 + (spent % 3 === 0 ? 3 : 0)
    if (s.left <= 0 || (s.releasing && s.burstLock <= 0)) {
      s.firing = false
      s.releasing = false
      s.burstLock = 0
    }
    drops.push({
      n: s.fired++, burst: s.bursts,
      x: s.sign * FIELD.x, y: FIELD.y, ox: s.sign * FIELD.x, oy: FIELD.y,
      vx: -s.sign * Math.cos(angle) * v, vy: Math.sin(angle) * v,
      ax: 0, ay: -this.rule.g, age: 0, pressure,
      from: FIELD.y, was: s.sign * FIELD.x, clashed: false,
    })
  }
  move(d, side) {
    d.was = d.x
    d.from = d.y
    integrate(d, { weather: this.rule.weather, wind: -side.sign * (side.windShift || 0) }, STEP)
  }
  // Each drop hits at most one of the other side's, the nearest pairs first. A grid keeps this from
  // comparing every drop with every other.
  collide() {
    this.pairs = 0
    const [a, b] = this.drops
    if (!a.length || !b.length) return
    const cell = (v) => Math.floor(v / REACH)
    const grid = new Map()
    for (const d of b) {
      if (d.clashed) continue
      const key = cell(d.x) * 4096 + cell(d.y)
      const list = grid.get(key)
      if (list) list.push(d)
      else grid.set(key, [d])
    }
    const near = []
    for (const d of a) {
      if (d.clashed) continue
      const x = cell(d.x),
        y = cell(d.y)
      for (let i = x - 1; i <= x + 1; i++)
        for (let j = y - 1; j <= y + 1; j++)
          for (const e of grid.get(i * 4096 + j) || []) {
            this.pairs++
            const dx = e.x - d.x,
              dy = e.y - d.y,
              far = dx * dx + dy * dy
            if (far < REACH * REACH) near.push([far, d, e])
          }
    }
    // The order must not tell the sides apart: distance, then age.
    near.sort((p, q) => p[0] - q[0] || p[1].n + p[2].n - q[1].n - q[2].n || Math.abs(p[1].n - p[2].n) - Math.abs(q[1].n - q[2].n))
    for (const [far, d, e] of near) {
      if (d.clashed || e.clashed) continue
      const dist = Math.sqrt(far) || 1e-9,
        nx = (e.x - d.x) / dist,
        ny = (e.y - d.y) / dist
      const closing = (d.vx - e.vx) * nx + (d.vy - e.vy) * ny
      if (closing <= 0) continue
      const push = ((1 + BOUNCE) * closing) / 2
      // Water scatters: a little up or down, by the age of the two drops.
      const spread = (((d.n + e.n) % 5) - 2) * 0.22
      d.vx -= push * nx
      d.vy += spread - push * ny
      e.vx += push * nx
      e.vy += spread + push * ny
      d.clashed = e.clashed = true
      this.sides[0].clashed++
      this.sides[1].clashed++
      this.events.push({ type: 'clash', x: (d.x + e.x) / 2, y: (d.y + e.y) / 2 })
    }
  }
  // Symmetric rim splash-back matching game.js rimLeak(), deterministic per drop.
  rimLeak(d, own, x) {
    if (own.leaks >= MAX_LEAKS || d.vy >= 0) return false
    const rel = -own.sign * x
    const onFront = rel >= -0.55 && rel <= -FIELD.half
    const onBack = rel >= FIELD.half && rel <= 0.55
    if (!onFront && !onBack) return false
    const inner = onFront
      ? clamp((rel + 0.565) / 0.2, 0, 1)
      : clamp((0.55 - rel) / 0.17, 0, 1)
    const steep = clamp(-d.vy / Math.max(1, Math.hypot(d.vx, d.vy)), 0, 1)
    const chance = 0.03 + 0.08 * inner + 0.04 * steep
    return hashUnit(d.n, (d.burst || 0) * 17 + 77) < chance
  }
  // True once the drop is spent.
  land(d, own, other, shut) {
    const { rim, half, lip, lidY, lidHalf, body, tall, end } = FIELD
    if (shut && d.from > lidY && d.y <= lidY) {
      const x = d.was + ((d.x - d.was) * (d.from - lidY)) / (d.from - d.y)
      if (Math.abs(x) < lidHalf) return this.miss('lid', { ...d, x, y: lidY }, own)
    }
    if (d.from > rim && d.y <= rim) {
      const x = d.was + ((d.x - d.was) * (d.from - rim)) / (d.from - d.y)
      if (Math.abs(x) < half + lip) {
        if (!shut && Math.abs(x) < half) {
          own.scored++
          this.events.push({ type: 'in', x, y: rim, side: own.sign })
          return true
        }
        if (!shut && this.rimLeak(d, own, x)) {
          own.scored++
          own.leaks++
          this.events.push({ type: 'in', leaked: true, x, y: rim, side: own.sign })
          return true
        }
        this.events.push({ type: shut ? 'lid' : 'rim', x, y: rim, side: own.sign })
        return true
      }
    }
    if (d.y < rim && d.y >= 0 && Math.abs(d.x) < bowlHalfAt(d.y)) return this.miss('rim', d, own)
    // Straight into the other one's shirt.
    if (d.x * own.sign < -body && d.y < tall) {
      const zone = zoneAt(d.y)
      own.hits++
      other.wetUntil = this.time + 0.6
      other.reaction = Math.max(other.reaction, 1.45)
      other.zone = zone
      stain(other, zone)
      this.events.push({ type: 'wet', zone, x: d.x, y: Math.max(0, d.y), side: own.sign })
      return true
    }
    // Straight back onto himself (aimed high or backward).
    if (d.age > 0.14 && d.x * own.sign > body && d.y < tall) {
      const zone = zoneAt(d.y)
      own.selfHits++
      own.reaction = Math.max(own.reaction, 1.45)
      own.zone = zone
      stain(own, zone)
      this.events.push({ type: 'self', zone, x: d.x, y: Math.max(0, d.y), side: own.sign })
      return true
    }
    if (d.y <= 0) return this.miss('floor', d, own)
    return (Math.abs(d.x) > end || d.age > 4.5) && this.miss('out', d, own)
  }
  miss(type, d, own) {
    this.events.push({ type, x: d.x, y: Math.max(0, d.y), side: own.sign })
    return true
  }
}
export const share = (side) => Math.round((100 * side.scored) / DROPS)

// Who took a round: 0 or 1, or -1 for nobody. Drops are whole, so a tie is a tie.
export const winnerOf = (duel) => {
  const [a, b] = duel.sides
  return a.scored === b.scored ? -1 : a.scored > b.scored ? 0 : 1
}
// The match: three rounds, or two won by the same one. `rounds` holds the winners so far.
export function matchOf(rounds) {
  const wins = [0, 1].map((i) => rounds.filter((w) => w === i).length)
  const done = rounds.length === ROUNDS.length || Math.max(...wins) === 2
  return { wins, done, winner: !done || wins[0] === wins[1] ? -1 : wins[0] > wins[1] ? 0 : 1 }
}

// Two five-bit key masks and one pause bit per physics step, under 6 KiB per round.
// Re-simulate on demand so a highlight cannot spend water or award another win.
export class DuelTape {
  inputs = new Uint16Array(Math.ceil(ROUND_TIME / STEP))
  end = 0
  clash = -Infinity
  interrupted = false

  cut() {
    this.interrupted = true
  }
  record(game, left, right) {
    this.inputs[game.steps] = left | (right << 5) | (this.interrupted ? 1024 : 0)
    this.interrupted = false
    game.press(0, left)
    game.press(1, right)
    game.step()
    if (game.events.some(event => event.type === 'clash')) this.clash = game.time
    // Trim a quiet countdown after the last shot.
    if (game.events.length || game.drops[0].length || game.drops[1].length) this.end = game.steps
  }
  advance(game) {
    const input = this.inputs[game.steps]
    if (input & 1024) game.halt()
    game.press(0, input & 31)
    game.press(1, (input >> 5) & 31)
    game.step()
  }
  replay(round) {
    const copy = new Duel(round)
    const start = this.end - Math.round(3 / STEP)
    while (!copy.over && copy.steps < start) this.advance(copy)
    return copy
  }
}
