// Trials: single turns outside the campaign. A short code names one, and the code alone gives its room,
// obstacles, goal, pockets and luck, the same for everybody on every screen. Pure, so a link needs only
// the code and the inputs. Bump `version` whenever anything here changes what an input script does.
import { hashUnit } from './hazards.js'
import { isOldPlace, placesFor } from './places.js'
import { CLUB_ORDER, levelAt } from './levels.js'
import { defaultToilet, toiletPool } from './toilets.js'
import { isDayKey } from './reality.js'
import { bowlScale, bumperTop, MIN_BURST, ORIGIN, originOf, REAL_M, standY, WIDTH } from './physics.js'
import { levelFixture } from './fixtures.js'
import { CLIMATES, recipe } from './custom.js'
import { BOSS_LAYOUTS, URINALS, urinalLevel } from './urinal.js'
import { clubOf, isClubPlace } from './club.js'
import { gossipOf, isOfficePlace } from './office.js'

export const TRIAL = { version: 3 }
const DAY = 86400_000

// A short room seen whole on any screen, at one scale both ways. The bowl keeps its true width; version 1
// drew and collided it 1.3 times wider, and versions 1–2 used minBurst 4 with no anti-probe shifts.
export const ROOM = { widen: 1, timeLimit: 30, guide: 1.7, minBurst: MIN_BURST }
export const widenOf = (version = TRIAL.version) => (version === 1 ? 1.3 : ROOM.widen)
export const minBurstOf = (version = TRIAL.version) => (version < 3 ? 4 : ROOM.minBurst)
export const roomOf = (x, more, version = TRIAL.version) => ({
  fixed: true, weather: 'calm', x, widen: widenOf(version), scale: widenOf(version), goals: [55], guide: ROOM.guide,
  minBurst: minBurstOf(version), timeLimit: ROOM.timeLimit, aim: [50, 30], view: [1.1, x + 1.5, 3.3], ...more, trialVersion: version,
})

// ---- The daily puzzle ------------------------------------------------------------------------------
export const dayCode = (day) => 'day-' + day
export const dayOf = (code) => (/^day-/.test(code || '') && isRealDay(code.slice(4)) ? code.slice(4) : null)
const isRealDay = (s) => isDayKey(s) && Number.isFinite(Date.parse(s)) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s
export const dayNumber = (day) => Math.round(Date.parse(day + 'T00:00:00Z') / DAY)
export const dayAfter = (day, n = 1) => new Date((dayNumber(day) + n) * DAY).toISOString().slice(0, 10)

const round = (n, k = 100) => Math.round(n * k) / k
// Every idea comes up once in each round of them, so no two days running share one.
const IDEAS = [
  (r) => ({ wall: [round(4.2 + 0.4 * r()), round(1.5 + 0.5 * r())] }),
  (r) => ({ bumpers: [{ kind: 'slider', x1: 4.6, y1: 0.14, x2: 4.6, y2: round(1.5 + 0.4 * r()), dx: 0.6, dy: 0, rate: round(1.3 + 0.5 * r()), phase: round(6 * r()) }] }),
  (r) => ({ bumpers: [{ kind: 'pendulum', px: 4.7, py: 3.7, length: round(1.5 + 0.3 * r()), amp: 0.5, rate: round(1.5 + 0.5 * r()), phase: round(6 * r()), bob: 0.6 }], view: 4 }),
  (r) => ({ bumpers: [{ kind: 'fan', cx: round(4.5 + 0.3 * r()), cy: 2.5, r: 0.62, blades: 2 + Math.round(r()), rate: round((r() < 0.5 ? -1 : 1) * (2 + 0.8 * r())) }], view: 3.5 }),
  (r) => ({ move: round(0.35 + 0.2 * r()), rate: round(1 + 0.4 * r()), phase: round(6 * r()) }),
  (r) => ({ lift: round(0.4 + 0.4 * r()), view: 3.8 }),
  (r) => ({ wall: [4.3, round(1.4 + 0.3 * r())], bumpers: [{ kind: 'ceiling', x1: 3.4, y1: 2.9, x2: 7.6, y2: 2.9, bounce: 0.85 }] }),
  (r) => ({ lid: { seed: 1 + Math.floor(r() * 1e6) } }),
  (r) => ({ quake: { period: round(4.4 + r()), duration: 1, amp: 3, phase: round(2 * r()) } }),
  (r) => ({ drunk: round(0.4 + 0.3 * r()), wall: [4.3, 1.3] }),
  // A bounce is worth having here: only water that has touched the trampoline or the ceiling counts.
  () => ({ bank: 1, guide: 3.2, bumpers: [{ kind: 'ceiling', x1: 3.4, y1: 2.8, x2: 7.6, y2: 2.8, bounce: 0.85 }] }),
]
export const IDEA_COUNT = IDEAS.length
const POCKETS = ['classic', 'xl', 'zen']
const TOILETS = ['classic', 'gold', 'smart', 'squat', 'outhouse', 'stone', 'roman']

function dailySpec(day, version) {
  const n = dayNumber(day)
  let k = 0
  const r = () => hashUnit(n, 1000 + k++)
  const cycle = Math.floor(n / IDEAS.length)
  const order = IDEAS.map((_, i) => [hashUnit(cycle, i), i]).sort((a, b) => a[0] - b[0]).map(([, i]) => i)
  const idea = IDEAS[order[((n % IDEAS.length) + IDEAS.length) % IDEAS.length]](r)
  const [weather, wind] = CLIMATES[Math.floor(r() * CLIMATES.length)]
  // Rooms the page carries with it, so the puzzle looks the same offline.
  const rooms = placesFor(weather).filter((room) => room < 43 && room !== 42)
  const x = round(6 + 0.6 * r())
  const { view = 3.3, ...parts } = idea
  return {
    seed: 1 + Math.floor(r() * 0x7ffffffe),
    toilet: TOILETS[Math.floor(r() * TOILETS.length)],
    bottles: [POCKETS[Math.floor(r() * POCKETS.length)]],
    supports: 1,
    level: roomOf(x, {
      room: rooms[Math.floor(r() * rooms.length)], weather, goals: [52 + Math.floor(r() * 9)],
      ...(wind && { wind, gust: 0.5, gustRate: 1.4 }), ...parts, view: [1.1, x + 1.5, view],
    }, version),
  }
}

// ---- The specials ----------------------------------------------------------------------------------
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
const BOTTLE = { shake: ['xl'], trick: ['xl', 'classic'], zero: ['xl'] }
function special(rule, n, version) {
  let k = 0
  const r = () => hashUnit(n * 131 + 7, 400 + k++)
  const { toilet = 'classic', view = 3.3, ...parts } = BUILD[rule](r)
  const x = round(6.2 + 0.2 * r())
  return {
    rule, toilet, bottles: BOTTLE[rule] || ['classic'], supports: 1, seed: 1 + Math.floor(r() * 0x7ffffffe),
    level: roomOf(x, { ...parts, view: [1.1, x + 1.5, view] }, version),
  }
}
// The boss, in his men's room and life size: he opens with the question about the file.
function bossSpec(k, version) {
  const urinal = URINALS[k % URINALS.length].id,
    layout = BOSS_LAYOUTS[k % BOSS_LAYOUTS.length]
  const planned = { room: [20, 25, 26][k % 3], goals: [50], timeLimit: 25, guide: 1.7,
    boss: { variant: k % 3, level: Math.min(5, k + 1), look: (k * 5) % 14, who: k % 4, ask: 'bossFinal' } }
  return { rule: 'boss', toilet: 'classic', bottles: ['classic'], supports: 1, seed: 4001 + k,
    level: { ...urinalLevel(planned, k, urinal, layout, 77, REAL_M, ORIGIN.x), fixed: true, minBurst: minBurstOf(version), aim: [40, 45], trialVersion: version } }
}
export const SPECIALS = ['boss', ...Object.keys(BUILD)]

// ---- The open bar ----------------------------------------------------------------------------------
// Free mode: no clock, no score kept, no dares. Fill the bowl whatever it takes (see bar.js), in a calm
// room, a windy one or a hot one.
const FREE = [
  { room: 9 },
  { room: 8, weather: 'wind', wind: 2.4, gust: 0.6, gustRate: 1.4 },
  { room: 7, weather: 'heat', wind: 0.5 },
]
const freeSpec = (n, version) => ({ rule: 'free', toilet: 'classic', bottles: [], supports: 0, seed: 1,
  level: roomOf(6.4, { ...FREE[n - 1], goals: [100], timeLimit: undefined, guide: 2.2, view: [1.1, 7.9, 3.6] }, version) })
export const FREE_COUNT = FREE.length
export const freeCode = (n) => 't-free-' + n
export const freeRoom = (code) => Number(/^t-free-([1-3])$/.exec(code || '')?.[1] || 0)
// Whether two people playing this code have the same conditions, so that one can dare the other.
export const isDareable = (code) => !freeRoom(code)

// ---- The gauntlet ----------------------------------------------------------------------------------
// Twenty stages in a row on three hearts, every fifth one a boss. It leaves the campaign alone.
export const RUN_LENGTH = 20
export const RUN_BOSS = 5
const RUN_RULES = ['drunk', 'flush', 'trick', 'shake', 'bell', 'zero', 'slip', 'sensor', 'fan', 'bidet', 'plane', 'drunk', 'trick', 'shake', 'zero', 'plane']
export const runCode = (n) => 't-run-' + n
export const runStage = (code) => {
  const n = Number(/^t-run-(\d{1,2})$/.exec(code || '')?.[1])
  return n >= 1 && n <= RUN_LENGTH ? n : 0
}
const runSpec = (n, version) => (n % RUN_BOSS ? special(RUN_RULES[n - 1 - Math.floor(n / RUN_BOSS)], n, version) : bossSpec(n / RUN_BOSS, version))

// ---- Built by a player ------------------------------------------------------------------------------
function customSpec(code, version) {
  const made = recipe(code)
  if (!made) return null
  const { view = 3.3, ...parts } = made.parts
  // An old place brings its own seat.
  const toilet = isOldPlace(parts.room) ? toiletPool(parts.room)[0] : 'classic'
  const more = {}
  if (version >= 3) {
    if (isClubPlace(parts.room)) {
      more.club = clubOf(made.seed, parts.room)
      more.drunk = parts.drunk || 0.85
      if (!parts.lid && !parts.move && !parts.bank)
        more.fixture = ['hoodurinal', 'eggurinal', 'tallurinal'][parts.room - 79]
    } else if (isOfficePlace(parts.room)) {
      more.gossip = gossipOf(made.seed)
    }
  }
  return { seed: made.seed, toilet, bottles: ['classic'], supports: 1, level: roomOf(made.x, { ...parts, ...more, view: [1.1, made.x + 1.5, view] }, version) }
}

// ---- A campaign or endless stage shared as a dare --------------------------------------------------
// s-<orderVersion>-<index36>-<seed36>[-YYYYMMDD] (date included only for Reality Check stages).
export const isStageCode = (code) => /^s-/.test(code || '')
export function stageCode(src) {
  if (!src || typeof src !== 'object') return ''
  const orderVersion = src.orderVersion ?? src.tape?.setup?.orderVersion ?? 1
  const index = src.index
  const seed = src.seed
  const day = src.day ?? src.tape?.setup?.day
  const reality = src.level?.reality ?? src.reality
  if (!Number.isInteger(orderVersion) || orderVersion < 1 || orderVersion > CLUB_ORDER) return ''
  if (!Number.isInteger(index) || index < 0 || index > 9999) return ''
  if (!Number.isInteger(seed) || seed < 0 || seed > 0x7fffffff) return ''
  const base = 's-' + orderVersion + '-' + index.toString(36) + '-' + seed.toString(36)
  return reality && day && isRealDay(day) ? base + '-' + day.replace(/-/g, '') : base
}
export function parseStageCode(code) {
  const m = /^s-([1-9]\d?)-([a-z0-9]{1,4})-([a-z0-9]{1,7})(?:-(\d{8}))?$/.exec(code || '')
  if (!m) return null
  const orderVersion = Number(m[1])
  const index = parseInt(m[2], 36)
  const seed = parseInt(m[3], 36)
  const day = m[4] ? m[4].slice(0, 4) + '-' + m[4].slice(4, 6) + '-' + m[4].slice(6, 8) : undefined
  if (day && !isRealDay(day)) return null
  if (stageCode({ orderVersion, index, seed, day, reality: !!day }) !== code) return null
  return { orderVersion, index, seed, day }
}
function bumperRight(bm) {
  if (bm.x2 !== undefined) return Math.max(bm.x1 ?? 0, bm.x2) + (bm.dx || 0)
  if (bm.cx !== undefined) return bm.cx + (bm.r || 0)
  if (bm.px !== undefined) return bm.px + (bm.length || 0)
  if (bm.x !== undefined) return bm.x + (bm.w || 0) * 0.5
  return 0
}
function stageSpec(code, version) {
  const parsed = parseStageCode(code)
  if (!parsed) return null
  const { orderVersion, index, seed, day } = parsed
  const planned = levelAt(index, seed, 'en', orderVersion, day)
  const luck = 1 + ((Math.imul(seed ^ Math.imul(index + 1, 2654435761), 2246822519) ^ Math.imul(orderVersion, 374761393)) >>> 0) % 0x7ffffffe
  const toilet = planned.toiletId || (isOldPlace(planned.room) ? toiletPool(planned.room)[0] : defaultToilet(index))
  if (planned.boss && planned.urinal) {
    return {
      rule: 'boss', toilet, bottles: ['classic'], supports: 1, seed: luck,
      level: {
        ...planned, fixed: true, scale: 1,
        goals: version < 3 ? [planned.goals[0]] : [...planned.goals],
        minBurst: minBurstOf(version),
        aim: version < 3 ? [40, 45] : (planned.aim || [40, 45]),
        trialVersion: version,
      },
    }
  }
  const fixture = planned.reality ? null : levelFixture(planned)
  const left = originOf(planned, 0).x - 1.25
  let right = Math.max(planned.x + (planned.move || 0) + 1.5, planned.reality ? planned.x + 1.1 : WIDTH - 0.5)
  let peak = planned.reality ? 2.45 : 3.2
  if (planned.lift) peak = Math.max(peak, planned.lift + 2.15)
  if (fixture) peak = Math.max(peak, (planned.lift || 0) + fixture.top + 0.75)
  if (planned.wall) peak = Math.max(peak, planned.wall[1] + 0.65)
  if (planned.bumpers) {
    for (const bm of planned.bumpers) {
      right = Math.max(right, bumperRight(bm) + 0.3)
      peak = Math.max(peak, bumperTop(bm) + 0.35)
    }
  }
  if (planned.rope) peak = Math.max(peak, standY(planned) + 2.15)
  const level = {
    ...planned, fixed: true, widen: planned.reality ? 1 : widenOf(version),
    goals: version < 3 ? [planned.goals[0]] : [...planned.goals],
    guide: version < 3 ? planned.guide : (planned.guide ?? ROOM.guide),
    timeLimit: planned.timeLimit || ROOM.timeLimit,
    minBurst: minBurstOf(version),
    aim: version < 3 ? [48, 68] : (planned.aim || [48, 68]),
    view: [left, right, peak], trialVersion: version,
  }
  level.scale = bowlScale(1, level)
  return { rule: '', toilet, bottles: ['classic'], supports: 1, seed: luck, level }
}

// ---- Codes -----------------------------------------------------------------------------------------
// Everything a turn needs, or null for a code that names nothing. `version` is the rules an old dare was
// played by (1: the wide bowl; 2: minBurst 4, no anti-probe); a new turn always takes the current ones.
export const isTrialVersion = (v) => v === 1 || v === 2 || v === TRIAL.version
export function trialOf(code, version = TRIAL.version) {
  if (!isTrialVersion(version)) version = TRIAL.version
  const day = dayOf(code),
    stage = runStage(code),
    name = /^t-([a-z]+)$/.exec(code || '')?.[1]
  const spec = day ? dailySpec(day, version) : stage ? runSpec(stage, version) : freeRoom(code) ? freeSpec(freeRoom(code), version) : /^c-/.test(code || '') ? customSpec(code, version) : isStageCode(code) ? stageSpec(code, version) : name === 'boss' ? bossSpec(0, version) : Object.hasOwn(BUILD, name) ? special(name, 0, version) : null
  return spec && { code, rule: '', ...spec }
}

// How a turn went, in the numbers the card shows. One number decides: clearing it is worth 1000, then
// 5 for each percent of the tank left and 10 for each second. A turn that failed scores its percentage.
export function trialResult(game) {
  const won = !!game.rating
  const time = Math.round((won ? game.clearedAt : game.time) * 10) / 10
  const left = Math.round((100 * (200 - (won ? game.clearedSpent : game.spent))) / 200)
  const clock = Math.max(0, (game.level.timeLimit || 0) - time)
  return { won, acc: game.accuracy, time, left, score: won ? 1000 + 5 * left + Math.round(10 * clock) : game.accuracy }
}
