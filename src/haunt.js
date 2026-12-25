// When she shows herself in a horror stage: a pure function of (level, time), looks and sound only.
// She stands far off, then nearer, then comes at the screen once, and the round starts over.
import { isHaunted } from './hazards.js'

export const HAUNT_ROUND = 30 // s from one lunge to about the next
const PHASES = [['far', 3.5, 3], ['near', 9, 2.6], ['lunge', 13.6, 0.95]] // name, start, length
export const LUNGES = 2 // per stage at most: after that she only stands there

const unit = (n) => {
  const v = Math.sin(n * 78.233 + 1.7) * 43758.5453
  return v - Math.floor(v)
}
// Not in the men's room, whose picture has people of its own, nor in trials.
export const haunts = (level) => !!level && !level.urinal && !level.fixed && !level.silent && (level.mood === 'horror' || isHaunted(level))

// { phase, k (0..1 through it), round, start, side (-1 left, 1 right) } or null.
export function hauntAt(level, time, motion = true) {
  if (!haunts(level) || !(time >= 0)) return null
  const round = Math.floor(time / HAUNT_ROUND),
    seed = Math.floor((level.x || 0) * 1000) + (level.room || 0) * 17 + round * 5
  let shift = 0
  for (const [i, [phase, from, length]] of PHASES.entries()) {
    shift += 1.1 * unit(seed + i)
    const start = round * HAUNT_ROUND + from + shift
    if (time < start || time >= start + length) continue
    if (phase === 'lunge' && (!motion || round >= LUNGES)) return null
    return { phase, k: (time - start) / length, round, start, side: unit(seed + 9) < 0.5 ? -1 : 1 }
  }
  return null
}
