// Title ladder. A title comes from where the player stands among everyone on the world board
// (rank / total players); without a rank it falls back to score bands. Dependency-free on purpose:
// the leaderboard Worker imports it too. Names live in share-i18n.js, in this same order.
// top: the worst "rank / total" percentage that still earns the title. score: offline band floor.
export const TITLES = [
  { top: 100, score: 0 }, // Rookie Sprinkler
  { top: 95, score: 100 },
  { top: 90, score: 250 },
  { top: 85, score: 400 },
  { top: 80, score: 600 },
  { top: 75, score: 850 },
  { top: 70, score: 1100 },
  { top: 65, score: 1400 },
  { top: 60, score: 1700 },
  { top: 55, score: 2000 },
  { top: 50, score: 2400 },
  { top: 45, score: 2800 },
  { top: 40, score: 3300 },
  { top: 35, score: 3800 }, // Porcelain Knight
  { top: 30, score: 4500 },
  { top: 25, score: 5200 },
  { top: 20, score: 6000 }, // Splash Baron
  { top: 15, score: 7000 },
  { top: 12, score: 8000 },
  { top: 10, score: 9000 },
  { top: 7, score: 10500 },
  { top: 5, score: 12500 }, // Golden Stream
  { top: 3, score: 15000 },
  { top: 2, score: 18000 },
  { top: 1, score: 22000 }, // Throne Lord
  { top: 0.5, score: 30000 },
  { top: 0.1, score: 45000 },
  // Podium: earned by rank alone, never by score.
  { rank: 3 },
  { rank: 2 },
  { rank: 1 }, // The One Who Never Misses
]

// A second, separate title for Reality Check stages cleared over a whole career (names in i18n.js).
export const REALITY_TITLES = [5, 15, 30]
// 0 = none yet, then 1..3.
export const realityTitle = (clears) => REALITY_TITLES.filter((at) => clears >= at).length

const valid = (n) => Number.isSafeInteger(n) && n > 0

// Worst rank that still holds tier i on a board of `total` players (0 = nobody can).
const worstRank = (tier, total) => tier.rank ?? Math.floor((tier.top * total) / 100 + 1e-9)

// Index into TITLES. rank/total win; otherwise the score band.
export function titleIndex({ rank, total, score = 0 } = {}) {
  let best = 0
  if (valid(rank) && valid(total)) {
    const players = Math.max(rank, total)
    TITLES.forEach((tier, i) => {
      // Podium tiers are exact places; percentile tiers are "this rank or better".
      if (tier.rank ? rank === tier.rank : rank <= worstRank(tier, players)) best = i
    })
    return best
  }
  TITLES.forEach((tier, i) => {
    if (tier.score !== undefined && score >= tier.score) best = i
  })
  return best
}

// "Top x%": rounded up so it never flatters, one decimal below 10%.
export function topPercent(rank, total) {
  if (!valid(rank) || !valid(total)) return null
  const p = (100 * rank) / Math.max(rank, total)
  const step = p < 10 ? 10 : 1
  return Math.max(0.1, Math.ceil(p * step - 1e-9) / step)
}

// The next title above (rank, total) that a better rank can actually reach: { rank, index }.
export function nextTitle(rank, total) {
  if (!valid(rank) || !valid(total)) return null
  const players = Math.max(rank, total)
  const current = titleIndex({ rank, total: players })
  for (let i = current + 1; i < TITLES.length; i++) {
    const target = worstRank(TITLES[i], players)
    if (target < 1 || target >= rank) continue
    const index = titleIndex({ rank: target, total: players })
    if (index > current) return { rank: target, index }
  }
  return null
}

// Everything the UI needs for one score: place, title and the distance to the next title.
// `board` is a leaderboard API response (or cached copy); null/failed means offline.
export function standing(board, score = 0) {
  let rank = 0
  let total = 0
  let points = score
  if (board && !board.error) {
    const posted = board.myScore || 0
    if (score > posted && valid(board.projectedRank)) {
      rank = board.projectedRank
      total = board.total + (posted > 0 ? 0 : 1)
    } else if (valid(board.rank)) {
      rank = board.rank
      total = board.total
      points = posted || score
    }
  }
  const index = titleIndex({ rank, total, score: points })
  let next = null
  if (rank) {
    const step = nextTitle(rank, total)
    if (step) {
      // Points needed: from the server, or from the visible top list.
      const holder = board.top?.[step.rank - 1]
      if (board.next?.score === points) next = { index: board.next.index, points: board.next.points }
      else if (holder && holder.score > points) next = { index: step.index, points: holder.score - points }
    }
  } else {
    const above = TITLES.findIndex((tier, i) => i > index && tier.score > points)
    if (above > 0) next = { index: above, points: TITLES[above].score - points }
  }
  return { rank, total, score: points, index, percent: topPercent(rank, total), next }
}
