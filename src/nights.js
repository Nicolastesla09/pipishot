// 1 when `a` is the better night, -1 when `b` is, 0 when nothing separates them.
export function compareNights(a, b) {
  if (a.won !== b.won) return a.won ? 1 : -1
  if (!a.won) return Math.sign(a.hits - b.hits)
  return Math.sign(b.peak - a.peak) || Math.sign(a.points - b.points) || Math.sign(b.time - a.time)
}
