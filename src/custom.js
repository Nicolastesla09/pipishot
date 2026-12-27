// A challenge somebody built. Its whole recipe is in its code, one digit for each choice, so there is
// nothing to store and nothing outside these lists can be asked for:
//   c-1 <room, 2 digits> <weather> <obstacle> <size> <twist> <distance> <goal> <time>
// Pure. If a list or a number here changes, raise TRIAL.version (trial.js).
import { ERA_PLACES, isOldPlace, placesFor, OFFICE_AIRS } from './places.js'
import { OFFICE_PLACES, isOfficePlace } from './office.js'
import { CLUB_PLACES, isClubPlace, CLUB_AIRS } from './club.js'

// Weather and the wind that comes with it.
export const CLIMATES = [['calm', 0], ['wind', 2.2], ['wind', -2.2], ['rain', -1.2], ['fog', 1.5], ['heat', 1], ['humid', 0], ['snow', 0.8], ['cold', 0]]
// Rooms the page carries with it, so that a stage looks the same offline; and the old places, whose
// pictures are fetched like a career's.
const offered = (room) => (room < 43 && room !== 42) || isOldPlace(room)
export const roomsFor = (weather) => [...placesFor(CLIMATES[weather][0], false, true).filter(offered),
  ...(OFFICE_AIRS.includes(CLIMATES[weather][0]) ? OFFICE_PLACES : []),
  ...(CLUB_AIRS.includes(CLIMATES[weather][0]) ? CLUB_PLACES : [])]
export const OBSTACLES = ['none', 'wall', 'slider', 'pendulum', 'fan', 'bank', 'move', 'lift']
export const SIZES = ['easy', 'mid', 'hard']
export const TWISTS = ['none', 'lid', 'quake', 'drunk']
export const DISTANCES = [['near', 5.6], ['mid', 6.2], ['far', 6.8]]
export const GOALS = [30, 40, 50, 60, 70, 80]
export const TIMES = [15, 20, 30, 45]
const LISTS = { weather: CLIMATES, obstacle: OBSTACLES, size: SIZES, twist: TWISTS, distance: DISTANCES, goal: GOALS, time: TIMES }
export const FIELDS = ['room', ...Object.keys(LISTS)]
export const DEFAULT = { room: 9, weather: 0, obstacle: 1, size: 0, twist: 0, distance: 1, goal: 2, time: 2 }

// Any set of choices made into one that can be played: a room its weather suits, and no size for nothing.
export function tidy(choice) {
  const c = {}
  for (const [key, list] of Object.entries(LISTS)) c[key] = Number.isInteger(choice?.[key]) && list[choice[key]] ? choice[key] : DEFAULT[key]
  if (!c.obstacle) c.size = 0
  const rooms = roomsFor(c.weather)
  c.room = rooms.includes(choice?.room) ? choice.room : rooms[0]
  return c
}
export function encode(choice) {
  const c = tidy(choice)
  return 'c-1' + String(c.room).padStart(2, '0') + Object.keys(LISTS).map((key) => c[key]).join('')
}
export const isCustom = (code) => /^c-/.test(code || '')
// The choices behind a code, or null for one that this game would never have made.
export function decode(code) {
  const [, room, rest] = /^c-1(\d\d)(\d{7})$/.exec(code || '') || []
  if (!rest || !(ERA_PLACES.includes(Number(room)) || isOfficePlace(Number(room)) || isClubPlace(Number(room)))) return null
  const c = { room: Number(room) }
  Object.keys(LISTS).forEach((key, i) => (c[key] = Number(rest[i])))
  return encode(c) === code ? c : null
}
export const shuffle = (rand = Math.random) => {
  const c = {}
  for (const [key, list] of Object.entries(LISTS)) c[key] = Math.floor(rand() * list.length)
  const rooms = roomsFor(c.weather)
  return tidy({ ...c, room: rooms[Math.floor(rand() * rooms.length)] })
}

const PARTS = {
  none: () => ({}),
  wall: (n) => ({ wall: [4.3, [1.3, 1.6, 1.9][n]] }),
  slider: (n) => ({ bumpers: [{ kind: 'slider', x1: 4.6, y1: 0.14, x2: 4.6, y2: [1.5, 1.7, 1.9][n], dx: 0.6, dy: 0, rate: [1.3, 1.5, 1.8][n], phase: 1 }] }),
  pendulum: (n) => ({ bumpers: [{ kind: 'pendulum', px: 4.7, py: 3.7, length: [1.5, 1.65, 1.8][n], amp: 0.5, rate: [1.5, 1.75, 2][n], phase: 1, bob: 0.6 }], view: 4 }),
  fan: (n) => ({ bumpers: [{ kind: 'fan', cx: 4.6, cy: 2.5, r: 0.62, blades: [2, 2, 3][n], rate: [2, 2.6, 2.6][n] }], view: 3.5 }),
  bank: (n) => ({ bank: 1, guide: 3.2, bumpers: [{ kind: 'ceiling', x1: 3.4, y1: [2.8, 2.65, 2.5][n], x2: 7.8, y2: [2.8, 2.65, 2.5][n], bounce: 0.85 }] }),
  move: (n) => ({ move: [0.35, 0.5, 0.65][n], rate: [1, 1.2, 1.4][n], phase: 1 }),
  lift: (n) => ({ lift: [0.35, 0.6, 0.85][n], view: 3.8 }),
}
const TURNS = {
  none: () => ({}),
  lid: (seed) => ({ lid: { seed } }),
  quake: () => ({ quake: { period: 4.8, duration: 1, amp: 3, phase: 1 } }),
  drunk: () => ({ drunk: 0.55 }),
}
// { x, parts, seed }: what the stage is made of. trial.js puts the room around it.
export function recipe(code) {
  const c = decode(code)
  if (!c) return null
  const [weather, wind] = CLIMATES[c.weather]
  const seed = 1 + [...code].reduce((n, ch) => (Math.imul(n, 31) + ch.charCodeAt(0)) >>> 0, 7) % 1e6
  return { seed, x: DISTANCES[c.distance][1], parts: {
    room: c.room, weather, goals: [GOALS[c.goal]], timeLimit: TIMES[c.time], ...(wind && { wind, gust: 0.5, gustRate: 1.4 }),
    ...PARTS[OBSTACLES[c.obstacle]](c.size), ...TURNS[TWISTS[c.twist]](seed),
  } }
}
