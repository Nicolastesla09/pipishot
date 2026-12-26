// The office places of order version 6 (rooms 69-78): who whispers there, when the stickman overhears and
// when the snake boss looks in. Everything here is a pure function of (level, time), so predict(), the live
// game and a replay agree.
//   level.gossip = { seed, who: [a, b(, c)] }  colleagues behind his back
//   level.snake  = { seed }                    once: a hiss, then the neck comes in from the side
import { hashUnit } from './hazards.js'

export const OFFICE_PLACES = [69, 70, 71, 72, 73, 74, 75, 76, 77, 78]
export const isOfficePlace = (room) => OFFICE_PLACES.includes(room)
export const SNAKE = 15
// Who stands there. In a horror stage everybody has gone home; he still flinches (the sway is the level's).
export const company = (level) => (level?.mood === 'horror' ? undefined : level?.gossip)
export const GOSSIPS = [4, 8, 9, 10, 2, 13] // sheets of the cast who talk

export function gossipOf(seed) {
  const order = GOSSIPS.map((who, i) => [hashUnit(seed, i), who]).sort((a, b) => a[0] - b[0]).map(([, who]) => who)
  return { seed, who: order.slice(0, hashUnit(seed, 40) < 0.5 ? 2 : 3) }
}

// The snake: how long each of his moments lasts, in order.
export const SNAKE_PHASES = [['tongue', 1.5], ['slide', 0.8], ['look', 1.2], ['hood', 2], ['back', 0.8]]
export const SNAKE_STAY = SNAKE_PHASES.reduce((sum, [, length]) => sum + length, 0)
export const snakeAt = (snake) => 3.5 + 2 * hashUnit(snake.seed, 7)
// { phase, k (0..1 through it), into (s), left (s) } while he is there, else null.
export function snakeState(level, time = 0) {
  if (!level?.snake) return null
  let into = time - snakeAt(level.snake)
  if (into < 0 || into >= SNAKE_STAY) return null
  for (const [phase, length] of SNAKE_PHASES) {
    if (into < length) return { phase, k: into / length, into, left: length - into }
    into -= length
  }
  return null
}
// How far he has come in (0..1): the stickman leans away with it.
export function snakeNear(level, time = 0) {
  const state = snakeState(level, time)
  if (!state || state.phase === 'tongue') return 0
  const k = state.k * state.k * (3 - 2 * state.k)
  return state.phase === 'slide' ? k : state.phase === 'back' ? 1 - k : 1
}
export const snakeGone = (level, time) => !!level?.snake && time >= snakeAt(level.snake) + SNAKE_STAY

// Two or three times a stage he overhears: a moment's warning, then his aim suffers.
export const HEAR_WARN = 0.5
export const HEAR_TIME = 1.2
const HEAR_GAP = 7.5
export function hearMoments(level) {
  const { seed } = level.gossip
  const count = hashUnit(seed, 11) < 0.5 ? 2 : 3
  return Array.from({ length: count }, (_, i) => {
    const at = 3 + i * HEAR_GAP + 2 * hashUnit(seed, 12 + i)
    if (!level.snake) return at
    // Nobody whispers while the snake is in; what would have run into him comes after.
    const from = snakeAt(level.snake)
    return at + HEAR_WARN + HEAR_TIME < from ? at : from + SNAKE_STAY + 0.6 + i * HEAR_GAP
  })
}
// { index, phase: 'warn' | 'hear', into } or null.
export function overhear(level, time = 0) {
  if (!level?.gossip) return null
  const moments = hearMoments(level)
  for (let index = 0; index < moments.length; index++) {
    const into = time - moments[index]
    if (into >= 0 && into < HEAR_WARN) return { index, phase: 'warn', into }
    if (into >= HEAR_WARN && into < HEAR_WARN + HEAR_TIME) return { index, phase: 'hear', into: into - HEAR_WARN }
  }
  return null
}

// What it does to his aim, in degrees: from and back to exactly zero. Never more than a visitor's nerves.
export const GOSSIP_SWAY = 1.5
export const SNAKE_SWAY = 2.3
const ramp = (into, left) => Math.max(0, Math.min(1, into / 0.25, left / 0.3))
const wave = (time, seed) => 0.65 * Math.sin(8 * time + 6.28 * hashUnit(seed, 21)) + 0.35 * Math.sin(15 * time + 6.28 * hashUnit(seed, 22))
export function officeSway(level, time = 0) {
  let sway = 0
  const heard = overhear(level, time)
  if (heard?.phase === 'hear') sway = GOSSIP_SWAY * ramp(heard.into, HEAR_TIME - heard.into) * wave(time, level.gossip.seed)
  const snake = snakeState(level, time)
  if (snake?.phase === 'hood') sway = SNAKE_SWAY * ramp(snake.into, snake.left) * wave(time, level.snake.seed)
  return sway
}
