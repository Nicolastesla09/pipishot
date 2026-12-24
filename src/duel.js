// Crossing Streams: two people on either side of one bowl, on one keyboard. A small engine of its own:
// the campaign's knows one stream only. The bowl stands at x = 0 and the two sides mirror each other
// exactly, so the same keys give the same score on either side (tests/duel.test.js swaps them).
// Nothing here is random, and nothing depends on which side is looked at first.
import { clamp, STEP } from './physics.js'

export const DUEL = { version: 1 }
export const KEYS = { up: 1, down: 2, more: 4, less: 8, fire: 16 }
// Where the water leaves him, the bowl, and how close two drops have to come to hit each other.
export const FIELD = { x: 4.1, y: 0.86, rim: 0.8, half: 0.5, lip: 0.12, body: 3.92, tall: 1.75, end: 6.2 }
export const REACH = 0.15
export const ROUND_TIME = 25
export const DROPS = 720 // in a full tank: 12 s of holding
export const ROUNDS = [
  { id: 'open', g: 9.81 },
  { id: 'lid', g: 9.81, lid: { every: 5, open: 3.3, warn: 0.7 } },
  { id: 'low', g: 4.9, power: 28 },
]
const BOUNCE = 0.35
const AIM_RATE = 42, // degrees and percent a second
  POWER_RATE = 48
export const AIM = { min: 15, max: 85, start: 55 }
export const POWER = { min: 0, max: 100, start: 68 }

// The lid at a time: shut or not, and how close it is to closing (0..1).
export function lidAt(rule, time) {
  if (!rule.lid) return { shut: false, warn: 0 }
  const { every, open, warn } = rule.lid
  const at = time % every
  return { shut: at >= open, warn: at >= open ? 0 : clamp((at - (open - warn)) / warn, 0, 1) }
}
export const speedOf = (power, left) => (3.4 + 0.048 * power) * (0.86 + (0.14 * left) / DROPS)
// He is never quite steady, and both sway alike.
export const swayOf = (time) => 1.7 * Math.sin(time * 2.3) + 0.8 * Math.sin(time * 3.7)

// A round starts from an aim that is about right, until the pressure drops.
const player = (sign, power = POWER.start) => ({
  sign, keys: 0, angle: AIM.start, power, left: DROPS, fired: 0, scored: 0, clashed: 0, hits: 0, firing: false, wetUntil: -1,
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
  step() {
    if (this.over) return
    this.events.length = 0
    this.steps++
    for (const [i, s] of this.sides.entries()) this.drive(s, this.drops[i])
    for (const list of this.drops) for (const d of list) this.move(d)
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
    s.firing = !!on(KEYS.fire) && s.left > 0
    // One drop every second step.
    if (!s.firing || this.steps % 2) return
    const angle = ((s.angle + swayOf(this.time)) * Math.PI) / 180
    const v = speedOf(s.power, s.left)
    s.left--
    drops.push({ n: s.fired++, x: s.sign * FIELD.x, y: FIELD.y, vx: -s.sign * Math.cos(angle) * v, vy: Math.sin(angle) * v, from: FIELD.y, was: s.sign * FIELD.x, clashed: false })
  }
  move(d) {
    d.was = d.x
    d.from = d.y
    d.vy -= this.rule.g * STEP
    d.x += d.vx * STEP
    d.y += d.vy * STEP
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
  // True once the drop is spent.
  land(d, own, other, shut) {
    const { rim, half, lip, body, tall, end } = FIELD
    if (d.from > rim && d.y <= rim) {
      const x = d.was + ((d.x - d.was) * (d.from - rim)) / (d.from - d.y)
      if (Math.abs(x) < half + lip) {
        const good = !shut && Math.abs(x) < half
        if (good) own.scored++
        this.events.push({ type: good ? 'in' : shut ? 'lid' : 'rim', x, y: rim, side: own.sign })
        return true
      }
    }
    if (d.y < rim && Math.abs(d.x) < half + lip * 0.5) return this.miss('rim', d, own)
    // Straight into the other one's shirt. It counts for nothing but the picture.
    if (d.x * own.sign < -body && d.y < tall) {
      own.hits++
      other.wetUntil = this.time + 0.6
      return this.miss('wet', d, own)
    }
    if (d.y <= 0) return this.miss('floor', d, own)
    return Math.abs(d.x) > end && this.miss('out', d, own)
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
