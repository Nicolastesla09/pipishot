// Trials: single turns outside the campaign. A short code names one, and the code alone gives its room,
// obstacles, goal, pockets and luck, the same for everybody on every screen. Pure, so a link needs only
// the code and the inputs. Bump `version` whenever anything here changes what an input script does.
import { shortBoss } from './boss.js'
import { hashUnit } from './hazards.js'
import { isOldPlace, placesFor } from './places.js'
import { baseStage, campaignLength, levelAt } from './levels.js'
import { ROOM, SPECIAL_RULES, compactRoom, specialLayout } from './special-levels.js'
import { defaultToilet, toiletPool } from './toilets.js'
import { stageLuck, isRealDay, isStageCode, parseStageCode, stageCode, STAFF_ORDER } from './stage-codes.js'
import { bowlScale, bumperTop, ORIGIN, originOf, REAL_M, standY, WIDTH } from './physics.js'
import { levelFixture } from './fixtures.js'
import { CLIMATES, recipe } from './custom.js'
import { BOSS_LAYOUTS, URINALS, urinalLevel } from './urinal.js'
import { clubOf, isClubPlace } from './club.js'
import { gossipOf, isOfficePlace } from './office.js'

export const TRIAL = { version: 5 }
const DAY = 86400_000

// A short room seen whole on any screen, at one scale both ways. The bowl keeps its true width; version 1
// drew and collided it 1.3 times wider, and versions 1–2 used minBurst 4 with no anti-probe shifts.
export { ROOM }
export const widenOf = (version = TRIAL.version) => (version === 1 ? 1.3 : ROOM.widen)
export const minBurstOf = (version = TRIAL.version) => (version < 3 ? 4 : ROOM.minBurst)
export const roomOf = (x, more, version = TRIAL.version) => ({
  ...compactRoom(x, more, widenOf(version), minBurstOf(version)), trialVersion: version,
})

// ---- The daily puzzle ------------------------------------------------------------------------------
export const dayCode = (day) => 'day-' + day
export const dayOf = (code) => (/^day-/.test(code || '') && isRealDay(code.slice(4)) ? code.slice(4) : null)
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
const BOTTLE = { shake: ['xl'], trick: ['xl', 'classic'], zero: ['xl'] }
function special(rule, n, version) {
  const { x, toilet, parts, luck } = specialLayout(rule, n * 131 + 7)
  return {
    rule, toilet, bottles: BOTTLE[rule] || ['classic'], supports: 1, seed: luck,
    level: roomOf(x, parts, version),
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
export const SPECIALS = ['boss', ...SPECIAL_RULES]

// Pick a random playable trial (special or campaign stage) not in `exclude`.
export function randomStage(exclude = [], rand = Math.random) {
  const skip = new Set(exclude.filter(Boolean))
  const specials = SPECIALS.map((name) => 't-' + name).filter((code) => !skip.has(code))
  const total = campaignLength(STAFF_ORDER)
  for (let i = 0; i < 8; i++) {
    const pickSpecial = specials.length > 0 && rand() < 0.35
    const code = pickSpecial
      ? specials[Math.floor(rand() * specials.length)]
      : stageCode({ seed: 1 + Math.floor(rand() * 0x7ffffffe), index: Math.floor(rand() * total), orderVersion: STAFF_ORDER })
    if (code && !skip.has(code)) return code
  }
  return specials[0] || stageCode({ seed: 1, index: 0, orderVersion: STAFF_ORDER })
}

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
export { isStageCode, parseStageCode, stageCode } from './stage-codes.js'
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
  const { orderVersion, index, seed, day, card } = parsed
  const planned = levelAt(index, seed, 'en', orderVersion, day, card)
  if (parsed.kit) {
    // Campaign replies inherit the authored shot and camera. Only the old,
    // standardized trial links below get a fixed frame and default timer.
    const { tier, bottles, supports, seat, luck } = parsed.kit
    const toilet = seat < 0 ? defaultToilet(baseStage(index, orderVersion) ?? index) : toiletPool(planned.room)[seat]
    if (!toilet) return null
    return {
      rule: planned.specialRule || (planned.boss && planned.urinal ? 'boss' : ''),
      toilet: planned.toiletId || toilet, tier, bottles, supports, seed: planned.specialLuck ?? luck,
      level: { ...planned, trialVersion: version },
    }
  }
  const luck = stageLuck(seed, index, orderVersion)
  const toilet = planned.toiletId || (isOldPlace(planned.room) ? toiletPool(planned.room)[0] : defaultToilet(baseStage(index, orderVersion) ?? index))
  if (planned.specialRule || planned.wild) {
    return {
      rule: planned.specialRule || '', toilet, bottles: ['classic'], supports: 1, seed: planned.specialLuck ?? luck,
      level: { ...planned, trialVersion: version },
    }
  }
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
// played by (1: the wide bowl; 2: minBurst 4, no anti-probe, 3: original footing and no evaporation,
// 4: ten-second boss clock). A new turn always takes the current rules.
export const isTrialVersion = (v) => Number.isInteger(v) && v >= 1 && v <= TRIAL.version
export function trialOf(code, version = TRIAL.version) {
  if (!isTrialVersion(version)) version = TRIAL.version
  const day = dayOf(code),
    stage = runStage(code),
    name = /^t-([a-z]+)$/.exec(code || '')?.[1]
  const spec = day ? dailySpec(day, version) : stage ? runSpec(stage, version) : freeRoom(code) ? freeSpec(freeRoom(code), version) : /^c-/.test(code || '') ? customSpec(code, version) : isStageCode(code) ? stageSpec(code, version) : name === 'boss' ? bossSpec(0, version) : SPECIAL_RULES.includes(name) ? special(name, 0, version) : null
  if (spec && version >= 4) shortBoss(spec.level)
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
