import { TANK } from './physics.js'
import { RANK_NAMES, EVOLUTION_NAMES, drinkMeta, normalizeLang } from './i18n.js'

const tierFloors = [0, 500, 2100, 5000, 10000, 18000, 30000, 50000]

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
    color: '#7c4dff',
    accent: '#78f6ff',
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

export const EVOLUTIONS = [
  { level: 1, min: 0, id: 'rookie', bulk: 0.86, swayScale: 1.0, staminaRegen: 1.0, scoreBonus: 1.0 },
  { level: 2, min: 500, id: 'brawler', bulk: 1.0, swayScale: 0.9, staminaRegen: 1.06, scoreBonus: 1.05 },
  { level: 3, min: 2100, id: 'ninja', bulk: 1.08, swayScale: 0.8, staminaRegen: 1.12, scoreBonus: 1.1 },
  { level: 4, min: 5000, id: 'paladin', bulk: 1.18, swayScale: 0.72, staminaRegen: 1.18, scoreBonus: 1.15 },
  { level: 5, min: 18000, id: 'warlord', bulk: 1.28, swayScale: 0.64, staminaRegen: 1.24, scoreBonus: 1.2 },
  { level: 6, min: 50000, id: 'prehistoric', bulk: 1.42, swayScale: 0.55, staminaRegen: 1.32, scoreBonus: 1.25 },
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

export function rank(points, lang = 'en') {
  const names = RANK_NAMES[normalizeLang(lang)]
  const index = tierFloors.filter((min) => points >= min).length - 1
  const floor = tierFloors[index]
  const name = names[index]
  const next = tierFloors[index + 1] !== undefined ? [tierFloors[index + 1], names[index + 1]] : undefined
  const progress = next ? (points - floor) / (next[0] - floor) : 1
  return { points, name, progress, next }
}

function defaultRun() {
  return {
    round: 0,
    score: 0,
    streak: 0,
    bottles: START_ITEMS,
    supports: START_ITEMS,
    retried: false,
    active: false,
  }
}

export function resetRun(data) {
  data.run = defaultRun()
  data.seed = Math.floor(Math.random() * 0x7fffffff) || 1
  return data.run
}

// Retry the current stage once per stage. Cost: the streak resets. No refunds: the retried stage
// starts with the inventory held right now, so retrying never restores spent drinks/supports.
// Refused once used, or after the stage has ended (the result is already settled).
export function retryRun(data, game) {
  if (!data.run) data.run = defaultRun()
  if (game.ended) return { ok: false, reason: 'ended' }
  if (data.run.retried) return { ok: false, reason: 'used' }
  data.run.streak = 0
  data.run.retried = true
  data.run.active = false
  data.run.bottles = Math.max(0, Math.min(MAX_ITEMS, game.bottles))
  data.run.supports = Math.max(0, Math.min(MAX_ITEMS, game.supports))
  return { ok: true, index: game.index }
}

// A stage that was started (water fired or an aim support used) is flagged active in the save, so
// closing or reloading the page mid-stage cannot be used as a free retry that keeps the streak.
// Called once on load: the first reload counts as the stage's retry, a reload after a retry forfeits the run.
export function reloadPenalty(data) {
  const run = data.run
  if (!run?.active) return null
  run.active = false
  if (!run.retried) {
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
          round: Math.max(0, Number.isInteger(rawRun.round) ? rawRun.round : 0),
          score: Math.max(0, Number.isSafeInteger(rawRun.score) ? rawRun.score : 0),
          streak: Math.max(0, Number.isInteger(rawRun.streak) ? rawRun.streak : 0),
          bottles: Math.min(
            MAX_ITEMS,
            Math.max(0, Number.isInteger(rawRun.bottles) ? rawRun.bottles : START_ITEMS),
          ),
          supports: Math.min(
            MAX_ITEMS,
            Math.max(0, Number.isInteger(rawRun.supports) ? rawRun.supports : START_ITEMS),
          ),
          retried: rawRun.retried === true,
          active: rawRun.active === true,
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
  return { best, records, seed, run, bestScore, bestStreak }
}

export const total = (data) => data.records.reduce((n, r) => n + r.points, 0)

export function recordWin(data, g, lang = 'en', rand = Math.random) {
  if (!g.rating) return
  if (!data.run) data.run = defaultRun()
  const before = total(data)
  const time = Math.round((g.time - g.began) * 10) / 10
  const beforeEvo = characterLevel(before, lang)
  const streakBonus = Math.min(300, (data.run.streak || 0) * 35)
  const bankBonus = Math.min(250, (g.bankHits || 0) * 45)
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
  const mult = beforeEvo.scoreBonus * (g.scoreBuff || 1)
  const points = Math.round(rawPoints * mult)
  const old = data.records[g.index]?.points || 0
  const gain = Math.max(0, points - old)
  if (gain > 0) {
    data.records[g.index] = {
      points,
      hits: Math.min(TANK, g.hits),
      time,
      room: g.level?.room ?? null,
    }
  }
  data.best[g.index] = Math.max(data.best[g.index] || 0, g.rating)

  // Persistent endless run inventory — NO automatic refill between challenges!
  let bottles = Math.max(0, Math.min(MAX_ITEMS, g.bottles))
  let supports = Math.max(0, Math.min(MAX_ITEMS, g.supports))
  let gift = null
  const canDrink = bottles < MAX_ITEMS
  const canSupport = supports < MAX_ITEMS
  if (g.excellent && (canDrink || canSupport)) {
    const giveDrink = canDrink && (!canSupport || rand() < 0.5)
    if (giveDrink) {
      bottles++
      const nextDrink = characterDrink(before + gain, lang)
      gift = { type: 'drink', name: nextDrink.name, color: nextDrink.color }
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
  data.run.bottles = bottles
  data.run.supports = supports
  data.bestScore = Math.max(data.bestScore || 0, data.run.score)
  data.bestStreak = Math.max(data.bestStreak || 0, data.run.streak)

  const updated = rank(before + gain, lang)
  const evolution = characterLevel(before + gain, lang)
  return {
    points,
    gain,
    time,
    updated,
    up: updated.name !== rank(before, lang).name,
    evolution,
    evolved: evolution.level > beforeEvo.level,
    runScore: data.run.score,
    streak: data.run.streak,
    bestScore: data.bestScore,
    bestStreak: data.bestStreak,
    bottles,
    supports,
    gift,
  }
}
