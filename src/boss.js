// Each office gives the player a generous opening and two short glances.
const glances = [
  [[3.4, 4.7], [8.3, 9.6]],
  [[2.9, 4.1], [7.6, 9.0]],
  [[3.8, 5.3], [9.2, 10.8]],
]

export function bossState(boss, time) {
  if (!boss) return null
  const schedule = glances[boss.variant]
  return {
    entrance: Math.min(1, time / 0.85),
    looking: schedule.some(([start, end]) => time >= start && time < end),
    warning: schedule.some(([start]) => time >= start - 0.35 && time < start),
  }
}
