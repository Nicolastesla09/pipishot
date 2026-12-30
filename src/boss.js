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

// A single person using the next urinal has a short clock. Walk-in visits
// keep the original clock so dialogue and forced stops can run to completion.
export const BOSS_SECONDS = 15
export const BOSS_VOLUME_ML = 170
export function shortBoss(level) {
  if (!level.boss || level.boss.kind === 'visit') return
  // Version 4 ghosts and their challengers must finish on the original clock.
  level.timeLimit = level.trialVersion === 4 ? 10 : BOSS_SECONDS
  level.boss = { ...level.boss, sprint: true }
}
const schedules = new Map()
// Visit stages (level.boss.kind = 'visit'): he walks in, stops behind the stickman and asks one thing.
export const VISIT_BLOCK = 4 // seconds the stickman cannot fire
export const VISIT_WALK = 1.4 // from the door to the stickman, and back
export const VISIT_HELLO = 4.1 // from the door to the question: time for the stickman to greet him
export const VISIT_NOD = 0.8 // the goodbye, before he turns for the door
const FIRST_VISIT = 3 // the door opens
const VISIT_GAP = 7 // at least this long between two visits
// level.boss.who: 0-3 bosses, 4 a colleague, then these (art/scenes/man-<who> draws each).
export const IDEAD = 6 // Mr. Idead, team leader
export const IT_MAN = 7
export const RELATIVES = [4, 1, 3] // Mr. Idead's family
export const CARETAKER = 5
export const CURLY = 2 // the boss with the curly hair and the slogan
// The office cast that order version 4 adds.
export const SLEEPER = 11 // the sleep leader, at the urinal only
export const KIND = 12 // the manager with a heart
export const ELDER = 13 // the older colleague
export const IDEAS = 14 // the ideas man
// These two help instead of getting in the way: no block, no nerves.
export const supportive = (person) => person === KIND || person === ELDER
export const CONFIDENT_SWAY = 0.5 // after the kind manager's words: what is left of the aim's sway
export const CONFIDENT_WIND = 0.6 // and of the wind
const OFFICE_ROLES = { [SLEEPER]: 'Sleeper', [KIND]: 'Kind', [ELDER]: 'Elder', [IDEAS]: 'Ideas', 15: 'Snake' } // 15: office.js SNAKE
// The IT man's four lines: the first after this long, then one by one.
export const IT_SILENCE = 1
export const IT_STEP = 0.9
export const BLOCK_ME = IT_SILENCE + 3 * IT_STEP
export const roleOf = (person) =>
  OFFICE_ROLES[person] ? OFFICE_ROLES[person] : person === IDEAD ? 'Idead' : person === IT_MAN ? 'It' : person === CARETAKER ? 'Caretaker' : person >= 4 ? 'Colleague' : 'Boss'

// Line categories by role: the question at the urinal, the visitor's question and goodbye, and the
// stickman's answer. Whatever is not named takes the plain one.
const TALK = {
  Colleague: { ask: 'visitColleagueAsk' },
  Caretaker: { ask: 'visitColleagueAsk' },
  Idead: { ask: 'ideadAsk', bye: 'ideadBye', reply: 'ideadReply' },
  Sleeper: { glance: 'sleeperAsk' },
  Kind: { ask: 'kindAsk', bye: 'kindBye', reply: 'kindReply' },
  Elder: { ask: 'elderAsk', bye: 'elderBye', reply: 'elderReply' },
  Ideas: { ask: 'ideasAsk', bye: 'ideasBye', reply: 'ideasReply' },
  Curly: { glance: 'curlyAsk', ask: 'curlyAsk', bye: 'curlyBye' },
  Snake: { ask: 'snakeAsk', bye: 'snakeBye', reply: 'snakeReply' },
}
export const talkOf = (person) => ({ glance: 'bossAsk', ask: 'visitBossAsk', bye: 'visitBye', reply: 'visitReply',
  ...TALK[person === CURLY ? 'Curly' : roleOf(person)] })

export const visitOf = (boss) => ({ ...boss, kind: 'visit' })
export const personOf = (boss) => boss.who ?? boss.variant ?? 0

// Two scenes have company (level.boss.group). The first of each cast stands nearest the stickman.
export const CASTS = {
  devs: [8, 9, 10], // the dev team, straight from a long sprint
  flatter: [4, 2], // a colleague and the leader, chirping
}
export const castOf = (boss) => CASTS[boss.group] || [personOf(boss)]
export const groupVisit = (boss, group, plot = 0) =>
  ({ ...boss, kind: 'visit', group, who: CASTS[group].at(group === 'devs' ? 0 : 1), ...(group === 'flatter' && { plot }) })
export const SPEAK = 3.9 // seconds from one line of a group to the next: the longest takes 3.86 to read

// A group drops in once. `script`: what is said when, and by which of the cast. The block is the meeting
// that opens with "This task is hard" for the dev team, and the secret plot for the flatterers.
function groupSchedule(boss) {
  const devs = boss.group === 'devs'
  const door = devs ? FIRST_VISIT : FIRST_VISIT - 1
  const arrive = door + VISIT_HELLO
  const stop = devs ? arrive : arrive + 2 * SPEAK,
    free = stop + VISIT_BLOCK
  const line = (at, key, by) => ({ at, key, by })
  const script = devs
    ? [line(stop, 'devsAsk', 0), line(free, 'devsMeet', 1), line(free + SPEAK, 'devsMeet', 2)]
    : [
        line(arrive, 'flatLeader', 1),
        line(arrive + SPEAK, 'flatColleague', 0),
        line(stop, 'plotAsk', 1),
        line(stop + SPEAK, boss.plot ? 'plotYes' : 'plotNo', 0),
        line(stop + 2 * SPEAK, boss.plot ? 'plotCalm' : 'plotOT', 1),
      ]
  const turn = script.at(-1).at + SPEAK
  return [{ index: 0, door, arrive, stop, free, turn, gone: turn + VISIT_WALK, script }]
}

export function visitSchedule(boss) {
  if (boss.group) return groupSchedule(boss)
  return Array.from({ length: (boss.level || 1) >= 3 ? 2 : 1 }, (_, i) => {
    const door = FIRST_VISIT + i * (VISIT_HELLO + VISIT_BLOCK + VISIT_GAP)
    const stop = door + VISIT_HELLO,
      free = stop + VISIT_BLOCK,
      // The IT man leaves as soon as he has blocked himself, without a goodbye.
      turn = free + (personOf(boss) === IT_MAN ? 0.2 : VISIT_NOD)
    return { index: i, door, stop, free, turn, gone: turn + VISIT_WALK }
  })
}

// A visit stage's clock leaves as much firing time as the same boss's glances would.
export function visitClock(boss, glanceClock) {
  const watched = bossSchedule({ ...boss, variant: boss.variant % glances.length })
    .reduce((sum, [start, end]) => sum + end - start, 0)
  const visits = visitSchedule(boss)
  // And never so short that the last visit is cut off.
  // A group's scene runs out in full, with room for the last word after it.
  const friendly = supportive(personOf(boss))
  const end = boss.group ? visits.at(-1).gone + 5 : friendly ? visits.at(-1).gone + 1 : visits.at(-1).free + 2
  // A supportive visitor takes no firing time, so none is added for him.
  return Math.ceil(Math.max(glanceClock - watched + (friendly ? 0 : visits.length * VISIT_BLOCK), end) * 10) / 10
}

const clamp01 = (k) => Math.min(1, Math.max(0, k))
function visitState(boss, time) {
  const v = visitSchedule(boss).find((v) => time >= v.door && time < v.gone + 0.3)
  const state = { entrance: 1, visit: v || null, phase: 'away', looking: false, until: 0, warning: false, door: 0 }
  if (!v) return state
  state.phase = time < (v.arrive ?? v.stop) ? 'in' : time < v.turn ? 'stay' : time < v.gone ? 'out' : 'away'
  state.looking = time >= v.stop && time < v.free && !supportive(personOf(boss))
  state.until = state.looking ? v.free : 0
  state.warning = state.phase === 'in'
  const k = (time - v.door) / VISIT_WALK
  state.door = time < v.stop ? clamp01(Math.min(k / 0.15, 1 - (k - 0.6) / 0.3))
    : time < v.turn ? 0 : clamp01(Math.min((time - v.turn - 0.6) / 0.4, 1 - (time - v.gone) / 0.3))
  return state
}

// The next moment small talk must be over by: he turns round, or a visitor comes through the door.
export function nextAsk(boss, time) {
  const starts = boss.kind === 'visit' ? visitSchedule(boss).map((v) => v.door) : bossSchedule(boss).map(([s]) => s)
  return starts.find((s) => s > time) ?? Infinity
}

export function bossSchedule({ variant, level = 1, sprint, practice }) {
  // In the lesson, turn just after entering, before a single burst can clear it.
  if (practice) return [[1.9, 3.2], [7.08, 7.8]]
  const key = (sprint ? 'short:' : '') + variant + ':' + level
  if (schedules.has(key)) return schedules.get(key).map(g => [...g])
  if (sprint) {
    const offset = [0, -0.22, 0.24][variant]
    const duration = 0.72 + 0.07 * (level - 1)
    const first = glances[variant][0][0]
    const starts = level >= 3 ? [first, 5.55 + offset, 7.78 + offset] : [first, 7.08 + offset]
    const list = starts.map(s => [s, s + duration])
    schedules.set(key, list)
    return list.map(g => [...g])
  }
  const longer = (level - 1) * LONGER
  const list = glances[variant].map(([start, end]) => [start, end + longer])
  if (level >= 3) list.push(extraGlance[variant])
  const length = 1 + 0.08 * (level - 1),
    pause = PAUSE - SHORTER_PAUSE * (level - 1)
  let start = Math.max(...list.map(([, end]) => end)) + pause
  for (; start + length <= LAST_TURN; start += length + pause) list.push([start, start + length])
  schedules.set(key, list)
  return list.map((g) => [...g])
}

const ease = (k) => k * k * (3 - 2 * k)
// How far round he is: 0 facing his urinal, 1 facing the player.
export function bossTurn(boss, time) {
  let turn = 0
  const turns = boss.kind !== 'visit' ? bossSchedule(boss)
    : supportive(personOf(boss)) ? [] : visitSchedule(boss).map((v) => [v.stop, v.free])
  for (const [start, end] of turns) {
    if (time >= start - WARNING_TIME && time < start) turn = Math.max(turn, 1 - (start - time) / WARNING_TIME)
    else if (time >= start && time < end) turn = 1
    else if (time >= end && time < end + CALM_TIME) turn = Math.max(turn, 1 - (time - end) / CALM_TIME)
  }
  return ease(turn)
}

// Gossip is hard not to overhear: how far the stickman's ear is out (0..1), and whether it is the big one.
export function eavesdrop(boss, time) {
  if (boss?.kind !== 'visit' || boss.group === 'devs') return null
  const person = personOf(boss)
  const big = person === IT_MAN || boss.group === 'flatter'
  if (!big && !['Colleague', 'Caretaker'].includes(roleOf(person))) return null
  const k = Math.max(0, ...visitSchedule(boss).map((v) => clamp01(Math.min(time - v.stop, v.free - time) / 0.3 + 0.01)
    * (time >= v.stop && time < v.free ? 1 : 0)))
  return k ? { k, big } : null
}

export function bossState(boss, time) {
  if (!boss) return null
  if (boss.kind === 'visit') return visitState(boss, time)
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
const SLEEPER_CALM = 0.2 // the calm wobble beside the sleep leader
const STARED = 0.8 // on top of the calm wobble
export function bossTremble(level, time) {
  if (level?.tremble == null || !level.boss) return 0
  if (level.boss.kind === 'visit' && supportive(personOf(level.boss))) return 0
  const seed = Math.imul((level.tremble | 0) ^ 0x2545f491, 2654435761) >>> 0
  const p = ((seed & 0xffff) / 0x10000) * 2 * Math.PI,
    q = ((seed >>> 16) / 0x10000) * 2 * Math.PI
  // A visitor only unnerves him while he is in the room.
  const present = level.boss.kind !== 'visit' ? 1
    : Math.max(0, ...visitSchedule(level.boss).map((v) => clamp01(Math.min(time - v.door, v.gone - time) / 0.3)))
  if (!present) return 0
  // A whole dev team staring at him, after their four seconds, is worse than one man.
  const stared = level.boss.group === 'devs' && visitSchedule(level.boss).some((v) => time >= v.free && time < v.turn)
  // A sleeping man unnerves nobody.
  const calm = personOf(level.boss) === SLEEPER ? SLEEPER_CALM : TREMBLE_CALM
  const amplitude = present * (stared ? STARED : 0) + present * (calm + (TREMBLE_WATCHED - calm) * bossTurn(level.boss, time))
  return amplitude * (0.62 * Math.sin(33 * time + p) + 0.38 * Math.sin(53 * time + q))
}

// Nerves that matter (level.nerves, 0..1 by how far in the stage is; men's rooms of the current order):
// the stream's angle and speed flutter, so that the drain hole is hard to hit while somebody who
// frightens him is about. They come in waves, and die away after he has gone.
export const NERVES = { angle: 2.7, speed: 0.235 } // degrees, and share of launch speed, at the worst
const BITE = 1.5 // half nerves shake the stream far less than half as much
const VISITING = 1.25 // somebody right behind him
const BESIDE = 0.6 // a boss at the next urinal
export const NERVE_BASE = 0.15 // of his, before he has turned round
const RISE = 1 // seconds before a turn in which it climbs to the full
const SETTLE = 2 // and after it, back to the base
export const HEART = 6 // a visitor has gone: seconds until the heart stops racing
const MILD = 0.3
const WEIGHTS = { [IDEAD]: 1, [IT_MAN]: 1, [CARETAKER]: MILD, [IDEAS]: MILD, [SLEEPER]: 0.25, [KIND]: 0, [ELDER]: 0, 4: MILD }
export const nerveWeight = (boss) => (boss.group ? 1 : WEIGHTS[personOf(boss)] ?? 1)
function nerveShape(boss, time) {
  if (boss.kind === 'visit')
    return Math.max(0, ...visitSchedule(boss).map((v) => time < v.door ? 0
      : ease(clamp01((time - v.door) / ((v.arrive ?? v.stop) - v.door)) ** 0.6) * ease(clamp01(1 - (time - v.gone) / HEART))))
  const near = Math.max(0, ...bossSchedule(boss).map(([start, end]) =>
    ease(clamp01(Math.min((time - start) / RISE + 1, 1 - (time - end) / SETTLE)))))
  return NERVE_BASE + (1 - NERVE_BASE) * near
}
const nerveSeed = (level) => Math.imul((level.tremble | 0) ^ 0x6a09e667, 2654435761) >>> 0
// 0..1 at `time`, without a step anywhere: rounding must not part predict() from the live clock.
export function nerveLevel(level, time = 0) {
  if (!level?.nerves || !level.boss) return 0
  const boss = level.boss,
    weight = nerveWeight(boss)
  if (!weight) return 0
  const seed = nerveSeed(level)
  const period = 2.4 + 0.6 * ((seed >>> 16) / 0x10000)
  const swell = 0.5 + 0.5 * Math.cos((2 * Math.PI * time) / period + ((seed & 0xffff) / 0x10000) * 2 * Math.PI)
  // A short surge and a long lull.
  const wave = 0.25 + 0.75 * swell ** 3
  const grade = level.nerves * Math.min(1, weight * (0.92 + 0.02 * (boss.level || 1))) * (boss.kind === 'visit' ? VISITING : BESIDE)
  return Math.min(1, grade * nerveShape(boss, time) * wave)
}
// What that does to the shot.
export function nerveShot(level, time = 0) {
  const k = nerveLevel(level, time) ** BITE
  if (!k) return { angle: 0, speed: 0 }
  const p = ((nerveSeed(level) >>> 8) & 0xffff) / 10000
  return {
    angle: NERVES.angle * k * (0.65 * Math.sin(12 * time + p) + 0.35 * Math.sin(31 * time + 2 * p)),
    speed: NERVES.speed * k * (0.65 * Math.sin(10 * time + 3 * p) + 0.35 * Math.sin(27 * time + 5 * p)),
  }
}
