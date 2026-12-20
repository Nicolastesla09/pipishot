import { TANK } from './physics.js'
import { RANK_NAMES, normalizeLang } from './i18n.js'

const tierFloors = [0, 500, 2100, 5000, 10000, 18000, 30000, 50000]

export function rank(points, lang = 'vi') {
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
export function recordWin(data, g, lang = 'vi') {
  if (!g.rating) return
  const before = total(data)
  const time = Math.round((g.time - g.began) * 10) / 10
  const points = Math.round(
    2.5 * g.hits +
      150 * g.rating +
      Math.max(0, 170 - 5 * time) +
      25 * g.bottles +
      140 +
      110 * Math.log2(g.index + 1),
  )
  const old = data.records[g.index]?.points || 0
  const gain = Math.max(0, points - old)
  if (gain > 0) data.records[g.index] = { points, hits: g.hits, time }
  data.best[g.index] = Math.max(data.best[g.index] || 0, g.rating)
  const updated = rank(before + gain, lang)
  return { points, gain, time, updated, up: updated.name !== rank(before, lang).name }
}
