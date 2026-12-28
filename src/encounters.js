// Rendering, the guide and the simulation share a game-time clock. No random forces.
import { SPACE_ROOMS } from './places.js'

const snowfields = new Set([6, 14, 24, 39, 56, 84])
export function encounterOf(level) {
  if (level.boss || level.cabin || level.silent) return
  if (level.space || SPACE_ROOMS.has(level.room)) return 'alien'
  if (level.weather === 'snow' || snowfields.has(level.room)) return 'snowman'
}

export const BEAM_X = 5.35
export const BEAM_WIDTH = 1.15
const START = 2.8
const WARN = 0.9
const LENGTH = 1.15
const PERIOD = 6.5
export function pulseAt(time) {
  const t = time % PERIOD - START
  return Math.max(0, Math.min(1, t / 0.22, (LENGTH - t) / 0.3))
}
// The alien watches only in Reality Check and weightless free flight.
export const hasBeam = level => level?.encounter === 'alien' && !level.float && !level.reality
export function encounterSign(level, time) {
  if (!hasBeam(level) && level.encounter !== 'snowman') return null
  const t = time % PERIOD - START
  if (t < -WARN || t >= LENGTH) return null
  const alien = level.encounter === 'alien'
  return { key: alien ? 'beam' : 'flurry', icon: alien ? 'lowgrav' : 'snow',
    state: t < 0 ? 'warn' : 'on', fill: t < 0 ? 1 + t / WARN : 1 - t / LENGTH }
}

// A localized fictional tractor beam, tapered at its edges. Gravity still acts.
export function liftAt(x, time) {
  const distance = Math.abs(x - BEAM_X) / BEAM_WIDTH
  return distance < 1 ? 7.5 * (1 - distance * distance) * pulseAt(time) : 0
}
