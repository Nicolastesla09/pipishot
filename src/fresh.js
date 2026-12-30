// A new run should not look like the last ones. The memory is a flat list: '#seed' opens a run, and the
// keys of the stages really played follow it: place ('r12', or 'w5' for a men's room), layout ('l:12'),
// toilet or fixture ('t:squat', 'f:ice') and the three together ('c:r12|squat|12').
import { openingDeal, STAFF_ORDER, staffOpeningKeys } from './levels.js'
import { placeKey } from './places.js'

export const RUNS_KEPT = 8
export const SEEN_KEPT = 80 // keys of each kind
const SEEN_KEY = /^(#\d{1,10}|r\d{1,2}|w\d{1,2}|l:[a-z0-9-]{1,20}|[tf]:[a-z]{1,12}|c:[rw]\d{1,2}\|[a-z]{1,12}\|[a-z0-9-]{1,20})$/
const kindOf = (key) => (/^[rw]/.test(key) ? 'place' : key[0])

export function sight(level, toilet = level.toiletId) {
  const place = placeKey(level)
  const keys = [place]
  if (level.layout) keys.push('l:' + level.layout)
  if (!level.boss) keys.push(level.fixture ? 'f:' + level.fixture : 't:' + toilet)
  if (level.layout) keys.push(`c:${place}|${level.urinal || level.fixture || toilet}|${level.layout}`)
  return keys
}

// The runs of a memory, oldest first. A list saved without marks counts as one run.
function runsOf(seen) {
  const runs = []
  for (const key of seen) {
    if (key[0] === '#') runs.push([key])
    else if (runs.length) runs.at(-1).push(key)
    else runs.push([key])
  }
  return runs
}

// A saved memory made safe and small.
export function readSeen(raw) {
  if (!Array.isArray(raw)) return []
  const count = {}
  const runs = runsOf(raw.filter((key) => typeof key === 'string' && SEEN_KEY.test(key))).slice(-RUNS_KEPT - 1)
  return runs.flat().reduceRight((kept, key) => {
    const kind = kindOf(key)
    if (kind === '#' || (count[kind] = (count[kind] || 0) + 1) <= SEEN_KEPT) kept.unshift(key)
    return kept
  }, [])
}

export const openRun = (seen, seed) => readSeen([...(seen || []), '#' + seed])

// A retry of a stage adds nothing.
export function remember(seen = [], keys) {
  const now = new Set(runsOf(seen).at(-1))
  return readSeen([...seen, ...keys.filter((key) => !now.has(key))])
}

// Of `tries` seeds, the one whose first stages repeat least of the last runs: places weigh most, then
// what is aimed at, then layouts; the same three together is the worst. After `limit` ms, the best so far.
export function freshSeed(history, random, { tries = 40, stages = 12, limit = 60, orderVersion } = {}) {
  const runs = runsOf(readSeen(history))
  const recent = new Set(runs.flat().filter((key) => key[0] === '#').map((key) => +key.slice(1)))
  const weight = new Map()
  runs.filter((run) => run.some((key) => key[0] !== '#')).slice(-RUNS_KEPT).forEach((run, i, all) => {
    for (const key of run) weight.set(key, 1 / (all.length - i))
  })
  const of = (key) => weight.get(key) || 0
  const cost = (seed) => openingDeal(seed, stages, orderVersion).stages.reduce((sum, stage, i) => {
    const [place, target, layout] = stage.slice(2).split('|')
    const aimed = place[0] === 'r' ? of('t:' + target) + of('f:' + target) : 0
    const room = place[0] === 'r'
    // The men's rooms are few and come back whatever is dealt: they count for less, and the same three
    // together there only within the last four runs.
    const same = room ? 1000 * of(stage) : i < 8 && of(stage) >= 0.25 ? 100 : 0
    return sum + (i < 8 ? 1 : 0.5) * (same + (room ? 10 : 2) * of(place) + aimed + 0.2 * of('l:' + layout))
  }, 0)
  const from = performance.now()
  let best, fallback, least = Infinity
  for (let n = 0; n < tries; n++) {
    const seed = Math.floor(random() * 0x7fffffff) || 1
    if (recent.has(seed)) continue
    if (!weight.size) return seed
    if (orderVersion === STAFF_ORDER && stages >= 6 && staffOpeningKeys(seed).some(key => of(key) >= 0.25)) {
      fallback ??= seed
      continue
    }
    const c = cost(seed)
    if (c < least) [best, least] = [seed, c]
    if (performance.now() - from >= limit) break
  }
  if (best || fallback) return best || fallback
  let seed = 1
  while (recent.has(seed)) seed++
  return seed
}
