// Stage hazards. Everything here is a pure function of (level, time), so predict() and the live
// simulation agree exactly and a retry meets the same schedule.
//   level.quake = { period, duration, amp, phase }  bursts of shaking: `duration` s of every `period` s,
//                 announced by a short rumble; drops get a lateral acceleration of up to `amp` m/s^2.
//   level.lid   = { seed }  the toilet lid slams shut and reopens by itself.
//   level.ghost = { seed }  haunted restroom: an eye peers out of the bowl now and then, and he
//                 looks frightened and trembles.
//   level.haunted  the same room life size, without the eye.
//   level.fright   there, in runs of the current order: the trembling also makes the stream's angle and
//                 speed flutter, far more while the eye shows. Archived runs keep their steady stream.

import { flapState } from './specials.js'

const clamp01 = (x) => Math.max(0, Math.min(1, x))

function makeRng(seed) {
  let s = seed | 0
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) | 0
    return (s >>> 0) / 4294967296
  }
}
export function hashUnit(a, b = 0) {
  let s = (Math.imul((a | 0) + 0x3f1, 2246822519) ^ Math.imul((b | 0) + 0x71, 3266489917)) | 0
  s = Math.imul(s ^ (s >>> 15), 2246822519)
  s = Math.imul(s ^ (s >>> 13), 3266489917)
  return ((s ^ (s >>> 16)) >>> 0) / 4294967296
}

// ---- Earthquake ----------------------------------------------------------------------------------
export const QUAKE_WARN = 0.7 // seconds of build-up before a burst
export const QUAKE_HZ = 1.7 // sway frequency felt by the stream
const IDLE = { phase: 'calm', env: 0, burst: 0 }
// phase 'calm' | 'warn' | 'burst'; env 0..1 drives the visuals, burst 0..1 the force on the stream.
export function quakeState(level, time = 0) {
  const q = level?.quake
  if (!q) return IDLE
  const k = (((time + (q.phase || 0)) % q.period) + q.period) % q.period
  const start = q.period - q.duration
  if (k >= start) {
    const into = k - start,
      left = q.period - k
    const env = Math.max(0, Math.min(1, 0.15 + (into / 0.2) * 0.85, left / 0.25))
    // The force ramps from exactly zero: a step in it would let rounding differ between
    // predict() and the live clock at the boundary.
    return { phase: 'burst', env, burst: Math.max(0, Math.min(1, into / 0.2, left / 0.25)) }
  }
  if (k >= start - QUAKE_WARN) return { phase: 'warn', env: 0.15 * ((k - start + QUAKE_WARN) / QUAKE_WARN), burst: 0 }
  return IDLE
}
export function quakeAccel(level, time = 0) {
  if (!level?.quake) return 0
  const { burst } = quakeState(level, time)
  return burst ? (level.quake.amp || 0) * burst * Math.sin(time * 2 * Math.PI * QUAKE_HZ) : 0
}
// The bowl itself rattles by a centimetre or two (part of targetX, so collisions follow the picture).
export function quakeJiggle(level, time = 0) {
  if (!level?.quake) return 0
  const { env } = quakeState(level, time)
  return env ? 0.018 * env * Math.sin(time * 2 * Math.PI * 7.5) : 0
}

// ---- Self-closing lid ----------------------------------------------------------------------------
export const LID_WARN = 0.4 // the lid wobbles this long before it drops
export const LID_MAX_SHARE = 0.35
const LID_DROP = 0.14 // closing swing, finished when the lid starts blocking
const LID_RISE = 0.3 // opening swing, after it stops blocking

const lidCache = new WeakMap()
// Closed intervals [{ start, end }], extended on demand up to past `until`.
export function lidSchedule(lid, until = 0) {
  let s = lidCache.get(lid)
  if (!s) lidCache.set(lid, (s = { list: [], rand: makeRng((lid.seed | 0) ^ 0x1d872b41), end: 0, closed: 0 }))
  while (!s.list.length || s.list[s.list.length - 1].start <= until + 1) {
    const len = 1 + s.rand() * 1.5
    let gap = 2 + s.rand() * 2.8
    // Never let the lid be shut for more than LID_MAX_SHARE of the time so far.
    gap = Math.max(gap, (s.closed + len) / LID_MAX_SHARE - s.end - len)
    let start = s.end + gap
    // In the haunted restroom the lid never hides her: it waits until the bowl is empty again.
    if (lid.ghost !== undefined) {
      for (let n = Math.floor((start - LID_WARN) / GHOST_PERIOD); n * GHOST_PERIOD < start + len; n++) {
        const from = ghostStart(lid.ghost, n)
        if (from < start + len && from + GHOST_SHOW > start - LID_WARN) start = from + GHOST_SHOW + LID_WARN
      }
    }
    s.list.push({ start, end: start + len })
    s.end = start + len
    s.closed += len
  }
  return s.list
}
const OPEN = { closed: false, warn: false, shut: 0 }
// closed: the lid blocks the bowl; warn: it is about to; shut: 0 (up) .. 1 (down), for drawing.
export function lidState(level, time = 0) {
  if (!level?.lid) return OPEN
  if (level.lid.flap) return flapState(level, time)
  for (const { start, end } of lidSchedule(level.lid, time)) {
    if (time >= end + LID_RISE) continue
    if (time < start - LID_WARN) break
    const closed = time >= start && time < end
    const shut = closed ? 1 : time < start ? clamp01((time - start + LID_DROP) / LID_DROP) : 1 - clamp01((time - end) / LID_RISE)
    return { closed, warn: time < start, shut }
  }
  return OPEN
}
export const lidClosed = (level, time) => !!level?.lid && lidState(level, time).closed

// ---- Haunted restroom ----------------------------------------------------------------------------
export const GHOST_PERIOD = 7.2
export const GHOST_SHOW = 2.3 // seconds on screen per period (32%), fades included
export const GHOST_FADE = 0.4
// When her appearance in period n begins.
function ghostStart(seed, n) {
  const lead = 1.2
  return n * GHOST_PERIOD + lead + hashUnit(seed, n) * (GHOST_PERIOD - GHOST_SHOW - lead)
}
export function ghostAlpha(ghost, time = 0) {
  if (!ghost) return 0
  const a = time - ghostStart(ghost.seed, Math.floor(time / GHOST_PERIOD))
  if (a <= 0 || a >= GHOST_SHOW) return 0
  return Math.min(1, a / GHOST_FADE, (GHOST_SHOW - a) / GHOST_FADE)
}
// How badly he shakes, [always, while she shows]: degrees, and share of launch speed. Angle alone does
// nothing near 45 degrees, where range stands still, so the speed flutters too.
export const FRIGHT = { angle: [2, 5], speed: [0.035, 0.09] }
// A life-size stage in that room (level.haunted) has no eye: he is only uneasy, and
// shakes half as much, because even a steady aim barely clears the goal there.
export const isHaunted = (level) => !!(level?.ghost || level?.haunted)
export function frightOf(level, time = 0) {
  if (!level?.fright) return { angle: 0, speed: 0 }
  if (level.fright === 'horror') {
    const scale = level.reality ? 0.55 : 1
    const ph = (level.room || 0) * 1.3 + (level.phase || 0)
    const surge = 0.5 + 0.5 * Math.sin(0.95 * time + ph)
    const angAmp = scale * (3.4 + 3.8 * surge)
    const spdAmp = scale * (0.055 + 0.055 * surge)
    return {
      angle: angAmp * (0.52 * Math.sin(3.6 * time + ph) + 0.3 * Math.sin(7.9 * time + 1.1) + 0.18 * Math.sin(17.5 * time + 2.4)),
      speed: spdAmp * (0.55 * Math.sin(3.1 * time + 0.4 + ph) + 0.3 * Math.sin(8.4 * time + 1.9) + 0.15 * Math.sin(19.2 * time + 0.7)),
    }
  }
  const k = ghostAlpha(level.ghost, time)
  const amp = ([calm, shows]) => (level.ghost ? calm + (shows - calm) * k : calm / 2)
  return {
    angle: amp(FRIGHT.angle) * (0.7 * Math.sin(11 * time + 1) + 0.3 * Math.sin(37 * time + 2)),
    speed: amp(FRIGHT.speed) * (0.7 * Math.sin(8.3 * time + 0.4) + 0.3 * Math.sin(29 * time + 2.2)),
  }
}
// Opacity of the darkness around the dying bulb. Mostly steady, with short deterministic stutters;
// `steady` (reduced motion) holds it at the dim level.
export const GLOOM = 0.5
export function gloomAlpha(time = 0, steady = false) {
  if (steady) return GLOOM
  const beat = Math.floor(time * 14)
  if (hashUnit(Math.floor(time / 1.6), 5) < 0.45 && hashUnit(beat, 9) < 0.35) return 0.62 + 0.3 * hashUnit(beat, 11)
  return GLOOM + 0.03 * Math.sin(time * 9.1) * Math.sin(time * 2.3)
}
