// Starter: three practice stages a newcomer plays once, before stage 1 of the real game. They are
// not part of the campaign: nothing done in them counts for the run, the records or the rating.
import { roomName } from './i18n.js'
import { urinalLevel } from './urinal.js'
import { ORIGIN, REAL_M } from './physics.js'
import { MAX_ITEMS, readBottles, setBottles } from './ranking.js'

export const STARTER_STAGES = 3
export const STARTER_DONE = STARTER_STAGES
// How long the coach line of a step stays up, in seconds of the stage.
export const COACH_SECONDS = 6

// The lower goals and longer guides make these practice stages easier.
const PRACTICE = [
  { room: 0, weather: 'calm', x: 9.3, goals: [30, 50, 70], guide: 2.8 },
  { room: 1, weather: 'calm', wind: -1.2, aim: [48, 60], x: 9.3, goals: [40, 58, 75], guide: 2.4 },
]
// The men's room: the egg urinal with a larger drain hole, as [distance, hole] in metres.
// It opens on an aim that splashes off the urinal: a few degrees higher finds the drain hole.
const RESTROOM = { room: 20, guide: 2.4, goals: [40, 58, 75], urinal: 'egg', layout: [1.2, 0.15], aim: [54, 68] }

export function starterLevel(step, lang = 'en') {
  if (step < 2) {
    const def = PRACTICE[step]
    return { ...def, ...(def.aim && { aim: [...def.aim] }), name: roomName(def.room, lang), goals: [...def.goals], scale: 1 }
  }
  const { room, guide, goals, urinal, layout, aim } = RESTROOM
  const base = { room, name: roomName(room, lang), guide, goals: [...goals], boss: { variant: 0, level: 1, practice: true }, timeLimit: 40 }
  return { ...urinalLevel(base, step, urinal, layout, 1, REAL_M, ORIGIN.x), aim: [...aim] }
}

// No sign of having played on this device before.
export function isNewcomer(stored) {
  const run = stored?.run
  return !(
    stored?.best?.length || stored?.records?.length || stored?.seen?.length ||
    stored?.srGames > 0 || stored?.bestScore > 0 || stored?.completed ||
    run?.round > 0 || run?.score > 0 || run?.active
  )
}

// Leave Starter for good. Clearing it (not skipping it) gives the first run one more drink and support.
export function finishStarter(data, { skipped = false } = {}) {
  if (data.starter === STARTER_DONE) return
  data.starter = STARTER_DONE
  if (skipped) return
  const bottles = readBottles(data.run.bottleTypes, data.run.bottles)
  if (bottles.length < MAX_ITEMS) bottles.push('classic')
  setBottles(data.run, bottles)
  data.run.supports = Math.min(MAX_ITEMS, data.run.supports + 1)
}
