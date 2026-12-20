import { TANK } from './physics.js'
import { RANK_NAMES, EVOLUTION_NAMES, normalizeLang } from './i18n.js'

const tierFloors = [0, 500, 2100, 5000, 10000, 18000, 30000, 50000]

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

export function allEvolutions(lang = 'en') {
  const names = EVOLUTION_NAMES[normalizeLang(lang)]
  return EVOLUTIONS.map((e) => ({ ...e, name: names[e.id] }))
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

// Original saves include zeroes for locked stages. Retain earned stars,
// credit prior wins, and never use the old array length as the new unlock.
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
      records.push({ points: run.points, hits: run.hits, time: run.time })
    } else records.push({ points: 450 + value * 100, hits: null, time: null })
  }
  const seed =
    Number.isSafeInteger(stored?.seed) && stored.seed > 0
      ? stored.seed
      : Math.floor(Math.random() * 0x7fffffff) || 1
  return { best, records, seed }
}
export const total = (data) => data.records.reduce((n, r) => n + r.points, 0)
export function recordWin(data, g, lang = 'en') {
  if (!g.rating) return
  const before = total(data)
  const time = Math.round((g.time - g.began) * 10) / 10
  const beforeEvo = characterLevel(before, lang)
  const rawPoints =
    2.5 * g.hits +
    150 * g.rating +
    Math.max(0, 170 - 5 * time) +
    25 * g.bottles +
    1.5 * Math.max(0, TANK - g.spent) +
    140 +
    110 * Math.log2(g.index + 1)
  const points = Math.round(rawPoints * beforeEvo.scoreBonus)
  const old = data.records[g.index]?.points || 0
  const gain = Math.max(0, points - old)
  if (gain > 0) data.records[g.index] = { points, hits: Math.min(TANK, g.hits), time }
  data.best[g.index] = Math.max(data.best[g.index] || 0, g.rating)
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
  }
}
