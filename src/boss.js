// Each boss gives the player a generous opening and two short glances. From boss level 2 the glances
// last longer, and from level 3 he also looks a third time (see level.boss in levels.js).
const glances = [
  [[3.4, 4.7], [8.3, 9.6]],
  [[2.9, 4.1], [7.6, 9.0]],
  [[3.8, 5.3], [9.2, 10.8]],
]
const extraGlance = [
  [6.3, 7.2],
  [5.7, 6.6],
  [7.0, 7.9],
]
const LONGER = 0.15 // extra seconds per glance for each boss level above 1

export function bossSchedule({ variant, level = 1 }) {
  const longer = (level - 1) * LONGER
  const list = glances[variant].map(([start, end]) => [start, end + longer])
  if (level >= 3) list.push(extraGlance[variant])
  return list
}

export function bossState(boss, time) {
  if (!boss) return null
  const schedule = bossSchedule(boss)
  return {
    entrance: Math.min(1, time / 0.85),
    looking: schedule.some(([start, end]) => time >= start && time < end),
    warning: schedule.some(([start]) => time >= start - 0.35 && time < start),
  }
}
