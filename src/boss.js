// Each boss gives the player a generous opening and two short glances. From boss level 2 the glances
// last longer, and from level 3 he also looks a third time (see level.boss in levels.js). After those
// he keeps turning round until the clock runs out, more often the higher his level.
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
export const LAST_TURN = 24 // no new turn ends later than this (the stage clock is 25 s)
const PAUSE = 3.6 // seconds between two of the later turns at boss level 1
const SHORTER_PAUSE = 0.35 // and this much less for each level above
export const WARNING_TIME = 0.35 // he starts to turn this long before he can see
export const CALM_TIME = 0.5 // and takes this long to turn back
export const ENTRANCE_TIME = 1.7 // seconds to walk from the door to his urinal

const schedules = new Map()
export function bossSchedule({ variant, level = 1 }) {
  const key = variant + ':' + level
  let list = schedules.get(key)
  if (!list) {
    const longer = (level - 1) * LONGER
    list = glances[variant].map(([start, end]) => [start, end + longer])
    if (level >= 3) list.push(extraGlance[variant])
    const length = 1 + 0.08 * (level - 1),
      pause = PAUSE - SHORTER_PAUSE * (level - 1)
    let start = Math.max(...list.map(([, end]) => end)) + pause
    for (; start + length <= LAST_TURN; start += length + pause) list.push([start, start + length])
    schedules.set(key, list)
  }
  return list.map((g) => [...g])
}

const ease = (k) => k * k * (3 - 2 * k)
// How far round he is: 0 facing his urinal, 1 facing the player.
export function bossTurn(boss, time) {
  let turn = 0
  for (const [start, end] of bossSchedule(boss)) {
    if (time >= start - WARNING_TIME && time < start) turn = Math.max(turn, 1 - (start - time) / WARNING_TIME)
    else if (time >= start && time < end) turn = 1
    else if (time >= end && time < end + CALM_TIME) turn = Math.max(turn, 1 - (time - end) / CALM_TIME)
  }
  return ease(turn)
}

export function bossState(boss, time) {
  if (!boss) return null
  const schedule = bossSchedule(boss)
  const watching = schedule.find(([start, end]) => time >= start && time < end)
  return {
    entrance: Math.min(1, time / ENTRANCE_TIME),
    looking: !!watching,
    until: watching ? watching[1] : 0,
    warning: schedule.some(([start]) => time >= start - WARNING_TIME && time < start),
  }
}

// The stickman's nerves: a wobble of the aim in degrees, the same for the aim guide and the stream
// because it depends only on the stage seed and the clock. It grows as the boss turns round.
export const TREMBLE_CALM = 0.5
export const TREMBLE_WATCHED = 1.8
export function bossTremble(level, time) {
  if (level?.tremble == null || !level.boss) return 0
  const seed = Math.imul((level.tremble | 0) ^ 0x2545f491, 2654435761) >>> 0
  const p = ((seed & 0xffff) / 0x10000) * 2 * Math.PI,
    q = ((seed >>> 16) / 0x10000) * 2 * Math.PI
  const amplitude = TREMBLE_CALM + (TREMBLE_WATCHED - TREMBLE_CALM) * bossTurn(level.boss, time)
  return amplitude * (0.62 * Math.sin(33 * time + p) + 0.38 * Math.sin(53 * time + q))
}
