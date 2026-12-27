// Bar/Club stages (rooms 79-81): Neon Nightclub, VIP Cocktail Lounge, Rooftop Dance Club.
// Pure data and deterministic functions of (level, time) so predict(), live simulation, and replay match.
import { hashUnit } from './hazards.js'

export const CLUB_PLACES = [79, 80, 81]
export const isClubPlace = (room) => CLUB_PLACES.includes(room)
export const CLUB_AIRS = ['calm', 'heat', 'humid']
export const DANCERS = [0, 1, 2]
export const DANCER_FRAMES = 6

const ROOM_BPM = { 79: 124, 80: 118, 81: 128 }

export function clubOf(seed, room = 79) {
  const s = (seed | 0) || 1
  const count = hashUnit(s, 31) < 0.5 ? 3 : 4
  const start = Math.floor(hashUnit(s, 37) * DANCERS.length)
  const dancers = Array.from({ length: count }, (_, i) => (start + i) % DANCERS.length)
  return { seed: s, bpm: ROOM_BPM[room] || 124, dancers }
}

// Dizzy/drunk club perturbation: spinning dual-frequency aim sway + gentle room tilt/drift.
// Always zero outside club stages, and pure function of (level, time).
export function clubDizzy(level, time = 0) {
  const club = level?.club
  if (!club) return { angle: 0, speed: 0, roll: 0, dx: 0, dy: 0 }
  const bpm = club.bpm || 124
  const ph = (club.seed % 97) * 0.13 + (level.phase || 0)
  const beat = (bpm / 60) * Math.PI * 0.5
  const angle = 1.4 * Math.sin(1.25 * time + ph) + 0.7 * Math.sin(2.9 * time + ph * 1.7)
  const speed = 0.022 * Math.sin(1.1 * time + ph * 0.8) + 0.013 * Math.sin(beat * time + ph)
  const roll = 1.1 * Math.sin(0.85 * time + ph) + 0.6 * Math.cos(1.45 * time + ph * 0.6)
  const dx = 3.2 * Math.sin(0.9 * time + ph) + 1.8 * Math.cos(1.65 * time + ph * 1.3)
  const dy = 2.8 * Math.cos(0.75 * time + ph * 1.1) + 1.6 * Math.sin(1.55 * time + ph)
  return { angle, speed, roll, dx, dy }
}
