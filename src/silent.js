import { MIN_BURST } from './physics.js'

// 3 AM Silent Mode: the room, the bowl zones, the noise model and the outcome rules. Everything here
// is pure and works in simulation ticks, so a replay of the same inputs gives the same night.
// Bump `version` whenever a number here changes what an input script does.
export const SILENT = {
  version: 3,
  seed: 317,
  room: 41, // Japanese House: painted by the game itself, so it works offline
  goal: 58, // percent of the tank in the bowl
  timeLimit: 30, // seconds of simulation: standing still cannot go on for ever
  light: 80, // the hallway light comes on
  alarm: 100, // the door opens
  decay: 12, // noise lost per second of quiet
  x: 5.4, // bowl centre, m: a short room
  aim: [45, 23], // held as it is, this goes straight into the water
  get minBurst() { return MIN_BURST }, // parcels a tap commits (matches main game)
}
// Noise per tank unit by where it lands, and Ninja points per unit that stays in the bowl.
export const NOISE = { porcelain: 0.35, water: 1.15, lip: 1.5, outside: 1.5, floor: 1.7, self: 1.3 }
export const NINJA = { porcelain: 2, water: 1 }

// The inside of the bowl, x from the bowl centre in unscaled metres, y above the floor. The stage
// draws exactly these lines and fly() collides with them.
export const BOWL = {
  porcelain: [
    [[-0.43, 0.81], [-0.2, 0.56]],
    [[0.04, 0.56], [0.43, 0.81]],
  ],
  water: { y: 0.56, from: -0.2, to: 0.04 },
}

export function silentLevel(name, version = SILENT.version) {
  // Old challenges must keep their original collision surface and burst lock for both players.
  const widen = version === 1 ? 1.3 : 1
  return {
    silent: true,
    silentVersion: version,
    room: SILENT.room,
    name,
    weather: 'calm',
    x: SILENT.x,
    widen,
    scale: widen,
    goals: [SILENT.goal],
    minBurst: version < 3 ? 4 : SILENT.minBurst,
    timeLimit: SILENT.timeLimit,
    aim: [...SILENT.aim],
  }
}

// What a landing counts as.
export function zoneOf(hit, y) {
  if (hit.bowl) return hit.bowl
  if (hit.type === 'self') return 'self'
  if (hit.type === 'floor' || hit.type === 'out') return 'floor'
  return hit.type === 'rim' && y > 0.78 ? 'lip' : 'outside'
}
export const addNoise = (noise, zone, volume = 1) => Math.min(SILENT.alarm, noise + NOISE[zone] * volume)
export const calmDown = (noise, step) => Math.max(0, noise - SILENT.decay * step)

// The night's verdict, '' while it is still open. The alarm beats everything, the goal included;
// otherwise nothing is decided while water is still in the air.
export function outcomeOf({ noise, met, airborne, empty, timeUp }) {
  if (noise >= SILENT.alarm) return 'alarm'
  if (airborne) return ''
  if (met) return 'win'
  return empty ? 'empty' : timeUp ? 'time' : ''
}

// mulberry32: the only randomness that may touch an outcome.
export function seeded(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
