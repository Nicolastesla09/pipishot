// Positions in metres in the cabin frame, y up. The train moves to the right.
// Every cue uses the simulation clock, including in previews, prediction and replays.
export const RING_RATE = 0.4 // rad/s counterclockwise, radius 50 m
export const RING_RADIUS = 50
const PERIOD = 7
const START = 2.5
const FALL = 0.8
const BRAKE_END = 2.4
const BRAKE = BRAKE_END - FALL
const WARN = 1
const phase = time => Math.round((time % PERIOD - START) * 1e9) / 1e9

// Signed acceleration of the cabin in g. After release the safety brake cancels
// exactly the velocity gained in free fall. The lift coasts at rest between drops.
export function cabinG(kind, time) {
  const t = phase(time)
  if (t < 0) return 0
  if (kind === 'lift') return t < FALL ? -1 : t < BRAKE_END ? 0.5 : 0
  // Emergency braking with a smooth onset, then a gentler return to cruise speed.
  if (kind === 'train') {
    if (t < 1.6) return -0.22 * Math.sin(Math.PI * t / 1.6)
    if (t < 4.0) return 0.22 * (1.6 / 2.4) * Math.sin(Math.PI * (t - 1.6) / 2.4)
  }
  return 0
}

export function cabinSign(kind, time) {
  if (kind === 'ring') return { key: 'rotor', icon: 'again', state: 'calm', fill: 0 }
  const t = phase(time)
  if (t < -WARN) return null
  const train = kind === 'train'
  const icon = train ? 'wind' : 'lowgrav'
  if (t < 0) return { key: kind, icon, state: 'warn', fill: 1 + t / WARN }
  const end = train ? 1.6 : FALL
  if (t < end) return { key: train ? 'braking' : 'freefall', icon, state: 'on', fill: 1 - t / end }
  if (!train && t < BRAKE_END) return { key: 'catchLift', icon, state: 'on', fill: 1 - (t - FALL) / BRAKE }
  if (train && t < 4.0) return { key: 'speedUp', icon, state: 'calm', fill: 1 - (t - end) / 2.4 }
  return null
}

// Fraction of one floor travelled, from integrating the two acceleration phases.
export function liftTravel(time) {
  const t = phase(time)
  if (t <= 0) return 0
  if (t >= BRAKE_END) return 1
  if (t < FALL) return t * t / (FALL * BRAKE_END)
  return 1 - (BRAKE_END - t) ** 2 / (BRAKE * BRAKE_END)
}
