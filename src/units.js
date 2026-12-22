// The one unit system behind every number on screen.
//
// Length. The stickman is drawn 2.0 world units tall (soles on the floor, top of the head 201
// hundredths of a unit above it, see rig.js). Calling that a 1.75 m adult gives
//     M_PER_UNIT = 1.75 / 2.0 = 0.875 m
// (The toilet is cartoon-sized: its rim, RIM = 0.81 units, comes out at 0.71 m against about
// 0.40 m for a real one.)
//
// Time. The simulation pulls calm-weather drops down at G = 9.81 units per game second squared.
// For that to be 9.81 m/s^2 with the length above, one game second has to last tau seconds:
//     9.81 * M_PER_UNIT / tau^2 = 9.81   =>   tau = sqrt(M_PER_UNIT) = 0.935 s
// (so the game plays about 7% faster than life).
//
// Speed. 1 unit per game second = M_PER_UNIT / tau = sqrt(M_PER_UNIT) = 0.935 m/s.
import { G, weatherOf, windAt, effectiveShot, telemetry } from './physics.js'

export const STICKMAN_HEIGHT_M = 1.75
export const STICKMAN_HEIGHT_UNITS = 2
export const M_PER_UNIT = STICKMAN_HEIGHT_M / STICKMAN_HEIGHT_UNITS
export const SECONDS_PER_GAME_SECOND = Math.sqrt(M_PER_UNIT)
export const MPS_PER_UNIT = M_PER_UNIT / SECONDS_PER_GAME_SECOND

export const toMps = (unitsPerGameSecond) => unitsPerGameSecond * MPS_PER_UNIT
export const fromMps = (mps) => mps / MPS_PER_UNIT
export const toMps2 = (unitsPerGameSecond2) =>
  (unitsPerGameSecond2 * M_PER_UNIT) / SECONDS_PER_GAME_SECOND ** 2

export const gravityMps2 = (level) => toMps2(G * (weatherOf(level).gravity || 1))
export const windMps = (level, time, shield) => toMps(windAt(level, time, shield))

// Speed of the stream as it leaves, for the current aim, power, bladder pressure, weather and
// drink: the same effectiveShot() that launches the drops (without their per-drop scatter).
export function exitSpeedMps(g) {
  return toMps(effectiveShot(g.angle, g.power, g.stamina, g.level, g.time, 0,
    g.activeSwayScale, g.activeSpeedBuff).speed)
}

// The live read-out, straight from the simulation (no smoothing). `live`: one drop followed
// from launch until it lands (see followedDrop), then the newest one. Otherwise the drop the current aim
// would launch. +x is right, +y is up, as in the simulation. `a` includes gravity, drag, wind,
// thermals and quake shaking. `v0` is the current exit speed, which fades with bladder pressure.
export function physicsReadout(g) {
  const t = telemetry(g)
  return {
    live: t.live,
    v0: exitSpeedMps(g),
    v: toMps(t.v),
    vx: toMps(t.vx),
    vy: toMps(t.vy),
    a: toMps2(t.a),
    ax: toMps2(t.ax),
    ay: toMps2(t.ay),
  }
}
