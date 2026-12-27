// Guard-dog stages (level.dog = { seed }, level.timeLimit seconds). The dog runs out of the
// bathroom door and back in on a schedule that is a pure function of (dog, time): while it is out
// the stickman cannot pee. Out-time is capped so a stage stays winnable inside the time limit.
export const DOG_TIME_LIMIT = 25
// A dog only turns up where one plausibly would: at home (0 Tropical Garden bathroom, 1 Rainy Tokyo
// apartment, 2 Japanese home, 40 Bamboo House, 41 Japanese House) or in a public restroom setting (9 Underground Pool Hall, 12 Subway
// Station, 17 Neon Arcade, 23 Steam Bath). Never in space or anywhere else.
export const DOG_ROOMS = new Set([0, 1, 2, 9, 12, 17, 23, 40, 41])
// Order version 3 also has the Barn, the Night Laundromat and the Barber Shop.
// Version 5 adds the old places where one kept a dog: the river house, the village, the castle, the old houses.
export const PLACE_DOG_ROOMS = new Set([...DOG_ROOMS, 49, 52, 53, 58, 61, 62, 63, 64, 65])
export const DOG_FROM_INDEX = 14 // stage 15 (0-based 14) onwards
export const DOG_SHARE = 0.18
const RUN = 0.35 // seconds the dog takes to run between the door and the bowl
const MAX_OUT_SHARE = 0.4
const MAX_BLOCKED = DOG_TIME_LIMIT * MAX_OUT_SHARE

function rng(seed) {
  let s = seed | 0
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) | 0
    return (s >>> 0) / 4294967296
  }
}

const cache = new WeakMap()
// Segments [{ start, end, out }] covering 0..90 s, starting with the dog indoors.
function schedule(dog) {
  let list = cache.get(dog)
  if (list) return list
  const rand = rng((dog.seed | 0) ^ 0x5bd1e995)
  list = []
  let t = 0,
    out = false,
    outTotal = 0
  const first = 1.2 + rand() * 1.4 // calm opening so the player can start
  list.push({ start: 0, end: first, out: false })
  t = first
  while (t < 90) {
    out = !out
    let len = out ? 1.1 + rand() * 1.3 : 1.5 + rand() * 1.9
    if (out && ((outTotal + len + RUN) / (t + len) > MAX_OUT_SHARE ||
      (t < DOG_TIME_LIMIT && outTotal + len + RUN > MAX_BLOCKED))) {
      out = false
      len = 1.5 + rand() * 1.5
    }
    if (out) outTotal += len + RUN
    list.push({ start: t, end: t + len, out })
    t += len
  }
  cache.set(dog, list)
  return list
}

// 0 = indoors, 1 = fully out in front of the stickman's stream.
export function dogPosition(dog, time) {
  if (!dog) return 0
  // Called by a bell: he comes when it has rung, and not otherwise.
  if (dog.calls) {
    let out = 0
    for (const e of dog.calls) if (e.act === 'dog') out = Math.max(out, Math.min(1, (time - e.from) / RUN, (e.to - time) / RUN))
    return out * out * (3 - 2 * out)
  }
  const list = schedule(dog)
  const t = Math.max(0, time)
  let i = list.findIndex((s) => t < s.end)
  if (i < 0) i = list.length - 1
  const s = list[i]
  const eased = (x) => x * x * (3 - 2 * x)
  const intoOut = s.out ? Math.min(1, (t - s.start) / RUN) : 0
  const outOfOut = !s.out && i > 0 && list[i - 1].out ? Math.max(0, 1 - (t - s.start) / RUN) : 0
  return eased(Math.max(intoOut, outOfOut))
}

// The dog blocks the stream as soon as it is on its way out and until it is back indoors.
export const dogBlocks = (dog, time) => dogPosition(dog, time) > 0
// Barks while it is outside.
export const dogBarking = (dog, time) => dogPosition(dog, time) > 0.9

// Whether stage `index` of a career gets a dog: never before stage 15, never two in a row.
function roll(index, seed) {
  let s = (Math.imul(index + 101, 2246822519) ^ Math.imul(seed | 0, 3266489917) ^ 0x2545f491) | 0
  s = Math.imul(s ^ (s >>> 15), 2246822519)
  s = Math.imul(s ^ (s >>> 13), 3266489917)
  return ((s ^ (s >>> 16)) >>> 0) / 4294967296
}
export function hasDog(index, seed = 0, from = DOG_FROM_INDEX) {
  if (index < from) return false
  if (roll(index, seed) >= DOG_SHARE) return false
  return !(index > from && roll(index - 1, seed) < DOG_SHARE)
}
export const dogOf = (index, seed = 0) => ({ seed: Math.floor(roll(index, seed + 7) * 0x7fffffff) + 1 })

// Drunk stickman: from stage 7 (0-based 6), about a third of stages. 0.3 (tipsy) .. 1 (hammered).
export const DRUNK_FROM_INDEX = 6
export const DRUNK_SHARE = 0.35
export function drunkOf(index, seed = 0, from = DRUNK_FROM_INDEX) {
  if (index < from) return 0
  if (roll(index, seed + 31) >= DRUNK_SHARE) return 0
  return Math.round((0.3 + 0.7 * roll(index, seed + 63)) * 100) / 100
}
export const drunkLabel = (d) => (d >= 0.67 ? 'heavy' : d >= 0.45 ? 'medium' : 'light')

// Order version 7: more guard dogs across plausible home/street/public/old rooms (never space, ice, haunted 42, or clubs 79-81).
export const CLUB_DOG_ROOMS = new Set([...PLACE_DOG_ROOMS, 4, 8, 10, 11, 15, 22, 27, 29, 32, 37, 43, 44, 48, 51, 59, 66, 68])
export const CLUB_DOG_SHARE = 0.34
export function hasClubDog(index, seed = 0, from = 3) {
  if (index < from) return false
  if (roll(index + 41, seed + 17) >= CLUB_DOG_SHARE) return false
  return !(index > from && roll(index + 40, seed + 17) < CLUB_DOG_SHARE)
}
