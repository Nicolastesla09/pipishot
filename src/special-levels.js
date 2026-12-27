import { hashUnit } from './hazards.js'
import { MIN_BURST } from './physics.js'

const round = (n) => Math.round(n * 100) / 100
export const ROOM = { widen: 1, timeLimit: 30, guide: 1.7, minBurst: MIN_BURST }

export function compactRoom(x, parts, widen = ROOM.widen, minBurst = ROOM.minBurst) {
  return {
    fixed: true, weather: 'calm', x, widen, scale: widen, goals: [55], guide: ROOM.guide,
    minBurst, timeLimit: ROOM.timeLimit, aim: [50, 30], view: [1.1, x + 1.5, 3.3], ...parts,
  }
}

// One stage for each rule (see specials.js), built from a source of numbers: always the same ones for the
// stage in the menu, others for each stage of the gauntlet.
const flat = (y = 2.9, x2 = 7.7) => ({ kind: 'ceiling', x1: 3.4, y1: y, x2, y2: y, bounce: 0.85 })
const BUILD = {
  drunk: (r) => ({ drunk: round(0.45 + 0.25 * r()), stagger: { period: round(2.5 + 0.4 * r()), duration: 0.8, amp: 24, seed: 1 + Math.floor(r() * 9999) },
    room: 17, wall: [4.3, 1.2] }),
  // Twice off something before it counts: up to the ceiling, down on the trampoline, and in.
  trick: (r) => ({ room: 10, bank: 2, guide: 4, goals: [30], timeLimit: 40, view: 3.4,
    bumpers: [flat(round(2.75 + 0.1 * r())), { kind: 'pad', x1: 4.1, x2: 5.35, y: 0.42, bounce: 1.05 }, { kind: 'backwall', x1: 7.7, y1: 0.6, x2: 7.7, y2: 2.8, bounce: 0.86 }] }),
  // Something to wait for: a panel that keeps closing the way.
  shake: (r) => ({ room: 12, shake: true, timeLimit: 40,
    bumpers: [{ kind: 'slider', x1: 4.7, y1: 0.14, x2: 4.7, y2: 2.6, dx: 0, dy: round(1.5 + 0.2 * r()), rate: round(0.62 + 0.1 * r()), phase: round(-1.2 + 0.4 * r()) }], view: 4 }),
  fan: (r) => ({ room: 18, goals: [50], devices: [{ kind: 'switch', x: 4.6, y: round(1.52 + 0.1 * r()), r: 0.2, act: 'blow', delay: 0.7, lasts: 2, cap: 3 }] }),
  slip: (r) => ({ room: 9, wall: [round(4.1 + 0.2 * r()), 1.35], slick: { need: 14, from: 5.2, cap: 3 } }),
  flush: () => ({ room: 20, goals: [45], timeLimit: 40, lid: { flap: true }, view: 3.6,
    devices: [{ kind: 'button', x: 7.05, y: 2.3, r: 0.2, act: 'lid', delay: 0.5, lasts: 4.5, cap: 6 }] }),
  bell: (r) => ({ room: 0, devices: [{ kind: 'bell', x: 4.7, y: round(1.5 + 0.12 * r()), r: 0.2, act: 'dog', delay: 1, lasts: 2.4, cap: 3 }] }),
  sensor: (r) => ({ room: 26, goals: [50], devices: [{ kind: 'sensor', x: 4.5, y: 2.9, beam: [round(1.44 + 0.08 * r()), 2.9], act: 'spray', delay: 0.6, lasts: 2, cap: 3, tap: 5.2 }] }),
  bidet: (r) => ({ room: 41, toilet: 'smart', bidet: { first: round(1.1 + 0.3 * r()), period: round(4 + 0.5 * r()), warn: 1.1, lasts: 1.2, need: 5 } }),
  plane: (r) => ({ room: 13, cabin: true, view: 3.6, quake: { period: round(5 + r()), duration: 1, amp: 3, phase: round(2 * r()) },
    bumpers: [4.05, 5.05].map((x, i) => ({ kind: 'bag', x, y: 2.75, w: 0.5, h: 0.34, period: round(3.9 + i * 0.7 + 0.5 * r()), phase: round(0.4 + i * 1.2 + 0.6 * r()), bounce: 0.35 })) }),
  zero: (r) => ({ room: 13, goals: [40], timeLimit: 45, guide: 2.4,
    float: { drag: 1.05, drift: round(-0.75 - 0.15 * r()), fall: 0.5, pull: 15, reach: 1.5, life: 9, merge: 0.13, cap: 12 } }),
}
export const SPECIAL_RULES = Object.keys(BUILD)

export function specialLayout(rule, layoutSeed) {
  let k = 0
  const random = () => hashUnit(layoutSeed, 400 + k++)
  const { toilet = 'classic', view = 3.3, ...parts } = BUILD[rule](random)
  const x = round(6.2 + 0.2 * random())
  return {
    x, toilet, parts: { ...parts, view: [1.1, x + 1.5, view] },
    luck: 1 + Math.floor(random() * 0x7ffffffe),
  }
}
