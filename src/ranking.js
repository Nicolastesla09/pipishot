import { dayKey, isDayKey, REALITY_BONUS } from './reality.js'
import { realityTitle } from './titles.js'
import { settledPuddles } from './liquid.js'
import { ERAS_ORDER, isFullCampaign, openingDeal, TOTAL_LEVELS } from './levels.js'
import { placeKey } from './places.js'
import { TANK } from './physics.js'
import { cleanName, newPid, validPid } from './world.js'
import { EVOLUTION_NAMES, drinkMeta, formatNumber, normalizeLang, t } from './i18n.js'
import { isNewcomer, STARTER_DONE } from './starter.js'


export const MAX_ITEMS = 5
export const START_ITEMS = 3

export const DRINKS = {
  rookie: {
    id: 'rookie',
    waterRefill: 70,
    speedBuff: 1.0,
    swayBuff: 1.0,
    windShield: 1.0,
    scoreBuff: 1.0,
    color: '#29b6f6',
    accent: '#9ee8ff',
    vessel: 'bottle',
  },
  brawler: {
    id: 'brawler',
    waterRefill: 76,
    speedBuff: 1.06,
    swayBuff: 0.92,
    windShield: 1.0,
    scoreBuff: 1.0,
    color: '#22c985',
    accent: '#a3ffe0',
    vessel: 'sports',
  },
  ninja: {
    id: 'ninja',
    waterRefill: 70,
    speedBuff: 1.0,
    swayBuff: 0.25,
    windShield: 0.85,
    scoreBuff: 1.0,
    color: '#6f9e3f',
    accent: '#d6eaa0',
    vessel: 'gourd',
  },
  paladin: {
    id: 'paladin',
    waterRefill: 84,
    speedBuff: 1.04,
    swayBuff: 0.8,
    windShield: 0.45,
    scoreBuff: 1.05,
    color: '#f5b822',
    accent: '#fff5b0',
    vessel: 'chalice',
  },
  warlord: {
    id: 'warlord',
    waterRefill: 80,
    speedBuff: 1.1,
    swayBuff: 0.65,
    windShield: 0.6,
    scoreBuff: 1.15,
    color: '#4e5fff',
    accent: '#ffe875',
    vessel: 'can',
  },
  prehistoric: {
    id: 'prehistoric',
    waterRefill: 100,
    speedBuff: 1.12,
    swayBuff: 0.4,
    windShield: 0.5,
    scoreBuff: 1.25,
    color: '#d99638',
    accent: '#fff2cc',
    vessel: 'horn',
  },
}

export const BOTTLE_TYPES = {
  classic: { color: '#29b6f6', accent: '#9ee8ff', icon: 'bottle', refill: 0 },
  xl: { color: '#ff9d36', accent: '#ffdda6', icon: 'bottleXL', refill: 16 },
  zen: { color: '#ae83ff', accent: '#decaff', icon: 'bottleZen', refill: -12 },
}

export function readBottles(types, count) {
  const size = Math.max(0, Math.min(MAX_ITEMS, Number.isInteger(count)
    ? count : Array.isArray(types) ? types.length : START_ITEMS))
  return Array.from({ length: size }, (_, i) => {
    const id = Array.isArray(types) ? types[i] : null
    return typeof id === 'string' && Object.hasOwn(BOTTLE_TYPES, id) ? id : 'classic'
  })
}

export function setBottles(run, types) {
  run.bottleTypes = [...types]
  run.bottles = types.length
}

export function bottleDrink(points, type, lang = 'en') {
  const base = characterDrink(points, lang)
  const variant = BOTTLE_TYPES[type]
  const waterRefill = Math.min(110, base.waterRefill + variant.refill)
  return {
    ...base, ...variant, waterRefill,
    name: type === 'classic' ? base.name : t(lang, type === 'xl' ? 'bottleXL' : 'bottleZen'),
    effect: type === 'classic' ? base.effect : t(lang, type === 'xl' ? 'bottleXLEffect' : 'bottleZenEffect',
      { n: formatNumber(waterRefill * 100 / TANK, lang) }),
    swayBuff: base.swayBuff * (type === 'zen' ? 0.55 : 1),
  }
}

export const EVOLUTIONS = [
  { level: 1, min: 0, id: 'rookie', bulk: 0.86, swayScale: 1.0, staminaRegen: 1.0, scoreBonus: 1.0 },
  { level: 2, min: 8000, id: 'brawler', bulk: 1.0, swayScale: 0.9, staminaRegen: 1.06, scoreBonus: 1.05 },
  { level: 3, min: 20000, id: 'ninja', bulk: 1.08, swayScale: 0.8, staminaRegen: 1.12, scoreBonus: 1.1 },
  { level: 4, min: 40000, id: 'paladin', bulk: 1.18, swayScale: 0.72, staminaRegen: 1.18, scoreBonus: 1.15 },
  { level: 5, min: 70000, id: 'warlord', bulk: 1.28, swayScale: 0.64, staminaRegen: 1.24, scoreBonus: 1.2 },
  { level: 6, min: 120000, id: 'prehistoric', bulk: 1.42, swayScale: 0.55, staminaRegen: 1.32, scoreBonus: 1.25 },
]

export function characterLevel(points, lang = 'en') {
  const names = EVOLUTION_NAMES[normalizeLang(lang)]
  const idx = EVOLUTIONS.filter((e) => points >= e.min).length - 1
  const evo = EVOLUTIONS[Math.max(0, idx)]
  const nextEvo = EVOLUTIONS[idx + 1]
  return {
    ...evo,
    name: names[evo.id],
    next: nextEvo ? { ...nextEvo, name: names[nextEvo.id] } : null,
  }
}

export function characterDrink(points, lang = 'en') {
  const evo = characterLevel(points, lang)
  const spec = DRINKS[evo.id] || DRINKS.rookie
  return { ...spec, ...drinkMeta(evo.id, lang) }
}

export function allEvolutions(lang = 'en') {
  const names = EVOLUTION_NAMES[normalizeLang(lang)]
  return EVOLUTIONS.map((e) => ({
    ...e,
    name: names[e.id],
    drink: { ...(DRINKS[e.id] || DRINKS.rookie), ...drinkMeta(e.id, lang) },
  }))
}

function defaultRun() {
  return {
    round: 0,
    orderVersion: ERAS_ORDER,
    score: 0,
    streak: 0,
    bottles: START_ITEMS,
    bottleTypes: readBottles(),
    supports: START_ITEMS,
    retried: false,
    active: false,
    revived: false,
    cleaning: null,
    // The UTC date whose Reality Check stages this run plays, fixed when the run starts.
    day: dayKey(),
  }
}

// A lost stage can be revived once per run for REVIVE_COST drinks (the run keeps its streak and score).
export const REVIVE_COST = 3
export function canRevive(data, game) {
  const run = data?.run
  return !!run && !!game && game.ended && !game.rating && !run.revived && (run.bottles || 0) >= REVIVE_COST
}
// Pays for the revive immediately and flags it in the save, so a reload cannot refund the drinks or
// the single revive. The replayed stage counts as a retried attempt for skill rating.
export function reviveRun(data, game) {
  if (!canRevive(data, game)) return { ok: false }
  setBottles(data.run, readBottles(data.run.bottleTypes, data.run.bottles).slice(REVIVE_COST))
  data.run.revived = true
  // The mop phase runs in a fresh Game, so the real landings travel with the save.
  data.run.cleaning = { round: game.index, done: 0, toilet: game.toilet,
    puddles: settledPuddles(game), scale: game.level.scale || 1 }
  data.run.retried = true
  data.run.active = false
  data.run.supports = Math.max(0, Math.min(MAX_ITEMS, game.supports))
  return { ok: true, index: game.index }
}

// What the career has shown lately, kept across runs: places ('r12', 'w5'), layouts ('l:12') and what
// was aimed at ('t:squat', 'f:ice') and the three together ('c:r12|t|12'), the newest last, 40 of each
// kind at most.
export const SEEN_KEPT = 40
const SEEN_KEY = /^(r\d{1,2}|w\d{1,2}|l:[a-z0-9-]{1,20}|[tf]:[a-z]{1,12}|c:[rw]\d{1,2}\|[a-z]{1,12}\|[a-z0-9-]{1,20})$/
const kindOf = (key) => (/^[rw]/.test(key) ? 'place' : key[0] === 'l' ? 'layout' : key[0] === 'c' ? 'stage' : 'target')
function trimSeen(keys) {
  const count = {}
  return keys.reduceRight((kept, key) => {
    const kind = kindOf(key)
    if ((count[kind] = (count[kind] || 0) + 1) <= SEEN_KEPT) kept.unshift(key)
    return kept
  }, [])
}
// Call when a stage starts. A retry of the stage just shown adds nothing.
export function rememberStage(data, level, toilet) {
  const keys = [placeKey(level)]
  if (level.layout) keys.push('l:' + level.layout)
  if (!level.boss) keys.push(level.fixture ? 'f:' + level.fixture : 't:' + toilet)
  if (level.layout) keys.push(`c:${placeKey(level)}|${level.urinal || level.fixture || toilet}|${level.layout}`)
  const seen = data.seen || []
  const last = (kind) => [...seen].reverse().find((key) => kindOf(key) === kind)
  data.seen = trimSeen([...seen, ...keys.filter((key) => key !== last(kindOf(key)))])
}

// Of a few seeds, the one whose opening stages the career has met least: first no stage it has played
// (same place, target and layout), then places, layouts, and toilets and fixtures, the latest seen
// weighing most.
function freshSeed(seen = []) {
  const weight = (keys) => keys.reduce((sum, key) => sum + seen.lastIndexOf(key) + 1, 0)
  let best, least
  for (let n = 0; n < 24; n++) {
    const seed = Math.floor(Math.random() * 0x7fffffff) || 1
    const opening = openingDeal(seed)
    const score = [weight(opening.stages), weight(opening.places), weight(opening.layouts), weight(opening.targets)]
    const at = least ? score.findIndex((v, i) => v !== least[i]) : 0
    if (!least || (at !== -1 && score[at] < least[at])) [best, least] = [seed, score]
  }
  return best
}

export function resetRun(data) {
  data.run = defaultRun()
  data.seed = freshSeed(data.seen)
  return data.run
}

// Retry the current stage once per stage. Cost: the streak resets. No refunds: the retried stage
// starts with the inventory held right now, so retrying never restores spent drinks/supports.
// Refused once used, or after the stage has ended (the result is already settled).
export function retryRun(data, game) {
  if (!data.run) data.run = defaultRun()
  if (game.ended || game.mop || game.timeUp) return { ok: false, reason: 'ended' }
  if (data.run.retried) return { ok: false, reason: 'used' }
  data.run.streak = 0
  data.run.retried = true
  data.run.active = false
  setBottles(data.run, readBottles(game.bottleTypes, game.bottles))
  data.run.supports = Math.max(0, Math.min(MAX_ITEMS, game.supports))
  return { ok: true, index: game.index }
}

// A stage that was started (water fired or an aim support used) is flagged active in the save, so
// closing or reloading the page mid-stage cannot be used as a free retry that keeps the streak.
// The active attempt is settled separately in skill rating. A shuffled campaign keeps its
// current room on every reload, including after the regular retry has been spent.
export function reloadPenalty(data) {
  const run = data.run
  if (!run?.active) return null
  run.active = false
  const keepCampaign = isFullCampaign(run.orderVersion) && run.round < TOTAL_LEVELS
  if (!run.retried || keepCampaign) {
    run.streak = 0
    run.retried = true
    return 'retry'
  }
  resetRun(data)
  return 'lost'
}

// Original saves include zeroes for locked stages. Retain earned stars,
// credit prior wins, and keep endless run inventory persistent.
export function career(stored) {
  const best = [],
    records = []
  for (const value of Array.isArray(stored?.best) ? stored.best : []) {
    if (![1, 2, 3].includes(value)) break
    const i = best.length,
      run = stored.records?.[i]
    best.push(value)
    if (
      run &&
      Number.isSafeInteger(run.points) &&
      run.points > 0 &&
      Number.isInteger(run.hits) &&
      run.hits > 0 &&
      run.hits <= TANK &&
      Number.isFinite(run.time) &&
      run.time > 0
    ) {
      records.push({ points: run.points, hits: run.hits, time: run.time, room: run.room ?? null })
    } else records.push({ points: 450 + value * 100, hits: null, time: null, room: null })
  }
  const seed =
    Number.isSafeInteger(stored?.seed) && stored.seed > 0
      ? stored.seed
      : Math.floor(Math.random() * 0x7fffffff) || 1
  const rawRun = stored?.run
  const run =
    rawRun && typeof rawRun === 'object'
      ? {
          orderVersion: isFullCampaign(rawRun.orderVersion) ? rawRun.orderVersion : 1,
          round: Math.max(0, Number.isInteger(rawRun.round) ? rawRun.round : 0),
          score: Math.max(0, Number.isSafeInteger(rawRun.score) ? rawRun.score : 0),
          streak: Math.max(0, Number.isInteger(rawRun.streak) ? rawRun.streak : 0),
          bottles: readBottles(rawRun.bottleTypes, rawRun.bottles).length,
          bottleTypes: readBottles(rawRun.bottleTypes, rawRun.bottles),
          supports: Math.min(
            MAX_ITEMS,
            Math.max(0, Number.isInteger(rawRun.supports) ? rawRun.supports : START_ITEMS),
          ),
          retried: rawRun.retried === true,
          active: rawRun.active === true,
          revived: rawRun.revived === true,
          ...(rawRun.worldOffered === true ? { worldOffered: true } : {}),
          day: isDayKey(rawRun.day) ? rawRun.day : dayKey(),
          cleaning: rawRun.revived === true && rawRun.cleaning?.round === rawRun.round &&
            Number.isInteger(rawRun.cleaning?.done) && rawRun.cleaning.done >= 0 && rawRun.cleaning.done <= 3 &&
            typeof rawRun.cleaning.toilet === 'string' ? { ...rawRun.cleaning } : null,
        }
      : defaultRun()
  const bestScore = Math.max(
    Number.isSafeInteger(stored?.bestScore) ? stored.bestScore : 0,
    run.score,
    records.reduce((m, r) => Math.max(m, r.points), 0),
  )
  const bestStreak = Math.max(
    Number.isInteger(stored?.bestStreak) ? stored.bestStreak : 0,
    run.streak,
  )
  const sr = srFields(stored)
  // The in-flight attempt snapshot only makes sense while the stage is flagged active.
  const attempt = run.active ? validAttempt(stored?.attempt) : null
  const name = cleanName(stored?.name)
  const pid = validPid(stored?.pid) ? stored.pid : newPid()
  const realityClears = Number.isSafeInteger(stored?.realityClears) && stored.realityClears > 0 ? stored.realityClears : 0
  const seen = trimSeen(Array.isArray(stored?.seen) ? stored.seen.filter((key) => typeof key === 'string' && SEEN_KEY.test(key)) : [])
  // The next Starter stage to play (STARTER_DONE: none left).
  const starter = Number.isInteger(stored?.starter) && stored.starter >= 0 && stored.starter <= STARTER_DONE
    ? stored.starter
    : isNewcomer(stored) ? 0 : STARTER_DONE
  // The horror acts met (haunt.js).
  const scares = typeof stored?.scares === 'string' ? stored.scares.slice(0, 48) : ''
  return { best, records, seed, run, bestScore, bestStreak, name, pid, ...sr, attempt, realityClears, seen, starter, ...(scares && { scares }) }
}

export const total = (data) => data.records.reduce((n, r) => n + r.points, 0)

export function recordWin(data, g, lang = 'en', rand = Math.random) {
  if (!g.rating) return
  if (!data.run) data.run = defaultRun()
  if (data.run.round > g.index) return
  const before = total(data)
  const time = Math.round((g.time - g.began) * 10) / 10
  const beforeEvo = characterLevel(before, lang)
  const streakBonus = Math.min(300, (data.run.streak || 0) * 35)
  const trickHits = g.scoredBankHits || 0
  const maxBounces = g.maxBouncesScored || 0
  const bounceBonus = maxBounces >= 2 ? (maxBounces - 1) * 180 : 0
  const rimBonus = Math.min(180, (g.scoredLeaks || 0) * 25)
  const angleBonus = Math.min(200, (g.scoredTricks || 0) * 6)
  const bankBonus =
    trickHits > 0 || angleBonus > 0
      ? Math.min(950, trickHits * 15 + bounceBonus + rimBonus + angleBonus)
      : Math.min(250, (g.bankHits || 0) * 45) + rimBonus
  const rawPoints =
    2.5 * g.hits +
    150 * g.rating +
    Math.max(0, 170 - 5 * time) +
    25 * g.bottles +
    1.5 * Math.max(0, TANK - g.spent) +
    140 +
    streakBonus +
    bankBonus +
    110 * Math.log2(g.index + 1)
  const onReality = !!g.level?.reality
  const mult = beforeEvo.scoreBonus * (g.scoreBuff || 1) * (onReality ? REALITY_BONUS : 1)
  // Life-size stages count water by volume; a record keeps whole drops.
  const hits = Math.min(TANK, Math.round(g.hits))
  const points = Math.round(rawPoints * mult)
  const old = data.records[g.index]?.points || 0
  const gain = Math.max(0, points - old)
  if (gain > 0) {
    data.records[g.index] = {
      points,
      hits,
      time,
      room: g.level?.room ?? null,
    }
  }
  data.best[g.index] = Math.max(data.best[g.index] || 0, g.rating)

  // Persistent endless run inventory — NO automatic refill between challenges!
  const bottles = readBottles(g.bottleTypes, g.bottles)
  let supports = Math.max(0, Math.min(MAX_ITEMS, g.supports))
  let gift = null
  const canDrink = bottles.length < MAX_ITEMS
  const canSupport = supports < MAX_ITEMS
  if (g.excellent && (canDrink || canSupport)) {
    const giveDrink = canDrink && (!canSupport || rand() < 0.5)
    if (giveDrink) {
      const roll = rand()
      const bottle = roll < 0.4 ? 'classic' : roll < 0.7 ? 'xl' : 'zen'
      bottles.unshift(bottle)
      gift = { type: 'drink', bottle }
    } else {
      supports++
      gift = { type: 'support', name: 'Aim Support', color: '#28e6b8' }
    }
  }

  data.run.round = g.index + 1
  data.run.retried = false
  data.run.active = false
  data.run.score = (data.run.score || 0) + points
  data.run.streak = (data.run.streak || 0) + 1
  setBottles(data.run, bottles)
  data.run.supports = supports
  data.bestScore = Math.max(data.bestScore || 0, data.run.score)
  data.bestStreak = Math.max(data.bestStreak || 0, data.run.streak)

  let reality = null
  if (onReality) {
    const had = data.realityClears || 0
    data.realityClears = had + 1
    const title = realityTitle(data.realityClears)
    reality = { bonus: REALITY_BONUS, clears: data.realityClears, title, newTitle: title > realityTitle(had) }
  }

  const evolution = characterLevel(before + gain, lang)
  return {
    reality,
    points,
    gain,
    time,
    evolution,
    evolved: evolution.level > beforeEvo.level,
    runScore: data.run.score,
    streak: data.run.streak,
    bestScore: data.bestScore,
    bestStreak: data.bestStreak,
    bottles: bottles.length,
    supports,
    gift,
    bankBonus,
    trickHits,
    maxBounces,
  }
}


// ---------------------------------------------------------------------------------------------
// Skill rating (SR). Cumulative points measure how much someone played; SR measures how well.
//
//   p  performance of one stage attempt, 0..1          (stagePerformance)
//   D  stage difficulty on the rating scale, 900..2400 (stageDifficulty)
//   E  expected result  = 1 / (1 + 10^((D - SR) / 400))
//   delta = round(K * (p - E)),  K = 40 for the first 20 rated attempts, then 24
//   SR' = clamp(SR + delta, 0, 4000)
// ---------------------------------------------------------------------------------------------
export const SR_START = 1000
export const SR_MIN = 0
export const SR_MAX = 4000
export const SR_HISTORY = 10
export const SR_PLACEMENT_GAMES = 20
export const SR_K_PLACEMENT = 40
export const SR_K = 24
export const SR_D_MIN = 900
export const SR_D_MAX = 2400
// An abandoned attempt (retry, reload, new run mid-stage) always costs at least this much below
// the expected result, so quitting a bad attempt is never cheaper than finishing it.
export const SR_ABANDON_MARGIN = 0.15

const SR_TIER_DEFS = [
  { id: 'bronze', divs: [0, 1000, 1050], next: 1100, color: '#d9884a' },
  { id: 'silver', divs: [1100, 1150, 1200], next: 1250, color: '#cdd8e2' },
  { id: 'gold', divs: [1250, 1300, 1350], next: 1400, color: '#ffcb3d' },
  { id: 'platinum', divs: [1400, 1450, 1500], next: 1550, color: '#52e6d3' },
  { id: 'diamond', divs: [1550, 1600, 1650], next: 1700, color: '#62c8ff' },
  { id: 'master', divs: [1700, 1750, 1800], next: 1850, color: '#c08bff' },
  { id: 'grandmaster', divs: [1850, 1900, 1950], next: 2000, color: '#ff6670' },
  { id: 'legend', divs: null, next: null, color: '#ffa94d' },
]
export const SR_TIER_IDS = SR_TIER_DEFS.map((d) => d.id)
const ROMAN = ['III', 'II', 'I']

export const clampSr = (n) => Math.max(SR_MIN, Math.min(SR_MAX, Math.round(Number(n) || 0)))

// Tier, division and progress for an SR value. Divisions run III (lowest) -> II -> I; Legend has none.
export function srTier(sr, lang = 'en') {
  const value = clampSr(sr)
  let index = 0
  for (let i = 0; i < SR_TIER_DEFS.length; i++) {
    const floor = SR_TIER_DEFS[i].divs ? SR_TIER_DEFS[i].divs[0] : 2000
    if (value >= floor) index = i
  }
  const def = SR_TIER_DEFS[index]
  const name = t(lang, 'srTier_' + def.id)
  if (!def.divs) {
    return {
      id: def.id,
      index,
      name,
      division: 0,
      divisionLabel: '',
      label: name,
      sr: value,
      floor: 2000,
      next: null,
      progress: 1,
      key: index * 3,
      color: def.color,
    }
  }
  const division = def.divs.filter((f) => value >= f).length - 1
  const floor = def.divs[division]
  const next = division < 2 ? def.divs[division + 1] : def.next
  const divisionLabel = ROMAN[division]
  return {
    id: def.id,
    index,
    name,
    division: 3 - division,
    divisionLabel,
    label: name + ' ' + divisionLabel,
    sr: value,
    floor,
    next,
    progress: Math.max(0, Math.min(1, (value - floor) / (next - floor))),
    key: index * 3 + division,
    color: def.color,
  }
}

// The 8 tiers with their SR thresholds, for the ladder list.
export function srLadder(sr, lang = 'en') {
  const current = srTier(sr, lang).index
  return SR_TIER_DEFS.map((def, index) => ({
    id: def.id,
    index,
    name: t(lang, 'srTier_' + def.id),
    min: def.divs ? def.divs[0] : 2000,
    max: def.next,
    color: def.color,
    state: index === current ? 'current' : index < current ? 'passed' : 'locked',
  }))
}

const WEATHER_SEVERITY = { calm: 0, wind: 30, fog: 45, cold: 50, heat: 55, sandstorm: 65 }

// Stage difficulty on the rating scale. Reads only what a level offers and ignores anything
// unknown, so new level features (obstacle lists, tightropes) simply add to it when present.
export function stageDifficulty(level = {}, index = 0) {
  const i = Math.max(0, Math.floor(Number(index)) || 0)
  let d = 900 + 70 * Math.min(i, 14) + 12 * Math.max(0, i - 14)
  const bumpers = Array.isArray(level?.bumpers) ? level.bumpers.length : 0
  const listed = Array.isArray(level?.obstacles) ? level.obstacles : []
  const movers = listed.filter((o) => o && (o.move || o.moving || o.rate)).length
  const obstacles = Math.min(3, bumpers) + (level?.wall ? 1 : 0) + Math.min(4, listed.length)
  d += 35 * Math.min(5, obstacles)
  d += 45 * Math.min(2, (level?.move ? 1 : 0) + movers)
  d += WEATHER_SEVERITY[level?.weather] || 0
  if (level?.rope) d += 110
  const goal = Number(level?.goals?.[0])
  if (Number.isFinite(goal)) d += Math.max(-20, Math.min(60, 2 * (goal - 50)))
  return Math.max(SR_D_MIN, Math.min(SR_D_MAX, Math.round(d)))
}

export const expectedResult = (sr, difficulty) => 1 / (1 + Math.pow(10, (difficulty - sr) / 400))
export const srK = (games) => (games < SR_PLACEMENT_GAMES ? SR_K_PLACEMENT : SR_K)

const unit = (n) => Math.max(0, Math.min(1, n))
const penaltyOf = (supportsUsed, retried) =>
  Math.min(0.15, 0.05 * Math.max(0, supportsUsed || 0)) + (retried ? 0.08 : 0)
const lossPerformance = (acc, first, supportsUsed, retried) =>
  Math.max(0, 0.45 * Math.pow(unit(acc / (first || 50)), 2) - penaltyOf(supportsUsed, retried) / 2)

// Performance of one attempt, 0..1.
//  loss: 0.45 * (accuracy / first goal)^2   -> a near miss keeps ~0.4, a flop ~0
//  win:  0.55 + 0.15 per extra star + up to 0.10 for accuracy above the first goal + up to 0.05 for speed
//  penalties: 0.05 per aim support used (max 0.15) and 0.08 for a retried stage (halved on a loss);
//  a win never rates below 0.30.
export function stagePerformance({ accuracy = 0, goals = [50, 68, 85], time = NaN, supportsUsed = 0, retried = false }) {
  const acc = Math.max(0, Math.min(100, Number(accuracy) || 0))
  const list = (Array.isArray(goals) && goals.length ? goals : [50]).map(Number).filter(Number.isFinite)
  const first = list[0] || 50
  const stars = list.filter((g) => acc >= g).length
  const won = stars > 0
  const penalty = penaltyOf(supportsUsed, retried)
  let p
  if (won) {
    const speed = Number.isFinite(time) ? unit(1 - (time - 10) / 30) : 0
    p = 0.55 + 0.15 * (stars - 1) + 0.1 * unit((acc - first) / Math.max(1, 100 - first)) + 0.05 * speed
    p = Math.max(0.3, p - penalty)
  } else p = lossPerformance(acc, first, supportsUsed, retried)
  return { p: Math.min(1, p), won, stars }
}

function srFields(stored) {
  const sr = Number.isFinite(stored?.sr) ? clampSr(stored.sr) : SR_START
  const peakRaw = Number.isFinite(stored?.srPeak) ? clampSr(stored.srPeak) : sr
  const games = Number.isSafeInteger(stored?.srGames) && stored.srGames > 0 ? stored.srGames : 0
  const hist = (Array.isArray(stored?.srHist) ? stored.srHist : [])
    .filter((n) => Number.isFinite(n))
    .map((n) => Math.max(-200, Math.min(200, Math.round(n))))
    .slice(-SR_HISTORY)
  return { sr, srPeak: Math.max(sr, peakRaw), srGames: games, srHist: hist }
}

function validAttempt(a) {
  if (!a || typeof a !== 'object') return null
  const goals = Array.isArray(a.goals) ? a.goals.filter((g) => Number.isFinite(g) && g > 0 && g <= 100) : []
  if (!goals.length || !Number.isFinite(a.acc) || !Number.isFinite(a.d)) return null
  return {
    acc: Math.max(0, Math.min(100, a.acc)),
    goals: goals.slice(0, 3),
    d: Math.max(SR_D_MIN, Math.min(SR_D_MAX, Math.round(a.d))),
    used: Math.max(0, Math.min(10, Number.isInteger(a.used) ? a.used : 0)),
    retried: a.retried === true,
  }
}

// Snapshot of the stage in progress, saved while it is active so a reload can be settled later.
export function attemptSnapshot(game, supportsUsed = 0, retried = false) {
  return validAttempt({
    acc: game.accuracy,
    goals: game.level?.goals,
    d: stageDifficulty(game.level, game.index),
    used: supportsUsed,
    retried,
  })
}

function applySr(data, p, e, d) {
  const before = clampSr(data.sr ?? SR_START)
  const k = srK(data.srGames || 0)
  const after = clampSr(before + Math.round(k * (p - e)))
  const delta = after - before
  data.sr = after
  data.srPeak = Math.max(data.srPeak || 0, after)
  data.srGames = (data.srGames || 0) + 1
  data.srHist = [...(data.srHist || []), delta].slice(-SR_HISTORY)
  return { before, after, delta, p, e, d, k }
}

// Called once when a stage really ends (win or loss). `input` is stagePerformance's input plus
// `level` and `index`. Returns raw numbers; use srTier() to label them in a language.
export function recordSr(data, input) {
  const d = stageDifficulty(input.level, input.index)
  const { p, won } = stagePerformance(input)
  const e = expectedResult(data.sr ?? SR_START, d)
  data.attempt = null
  return { ...applySr(data, p, e, d), won }
}

// An attempt that was thrown away (retry button, reload, new run mid-stage) is settled as a loss:
// p comes from the accuracy it had reached, but is capped at E - 0.15 so it can never gain SR and
// never costs less than 0.15 * K. Flops pay the normal loss; near misses pay the minimum.
export function settleAbandoned(data) {
  const a = validAttempt(data.attempt)
  data.attempt = null
  if (!a) return null
  const e = expectedResult(data.sr ?? SR_START, a.d)
  const lost = lossPerformance(a.acc, a.goals[0], a.used, a.retried)
  const p = Math.max(0, Math.min(lost, e - SR_ABANDON_MARGIN))
  return { ...applySr(data, p, e, a.d), won: false, abandoned: true }
}
