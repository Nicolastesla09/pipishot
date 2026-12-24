// 1 when `a` is the better turn, -1 when `b` is, 0 when nothing separates them. Trials carry one score
// that says it all; a night in 3 AM is judged by its noise first.
export function compareNights(a, b) {
  if (a.score !== undefined) return Math.sign(a.score - b.score)
  if (a.won !== b.won) return a.won ? 1 : -1
  if (!a.won) return Math.sign(a.hits - b.hits)
  return Math.sign(b.peak - a.peak) || Math.sign(a.points - b.points) || Math.sign(b.time - a.time)
}
