// What happens in a horror stage and when: pure functions of (level, time, cast), looks and sound only.
// `cast` is what this stage was dealt, a list of acts; 'id!' ends in a jump, 'hands+' is the long arm,
// and a leading '@' (localhost, #scare=) brings the first at 3 s. Without a cast, as on old tapes, she
// stands far off, then nearer, then comes at the screen, round after round.
import { isHaunted } from './hazards.js'

export const HAUNT_ROUND = 30 // s from one lunge to about the next
const PHASES = [['far', 3.5, 3], ['near', 9, 2.6], ['lunge', 13.6, 0.95]] // name, start, length
export const LUNGES = 2 // per stage at most without a cast: after that she only stands there

const unit = (n) => {
  const v = Math.sin(n * 78.233 + 1.7) * 43758.5453
  return v - Math.floor(v)
}
const seedOf = (level) => Math.floor((level.x || 0) * 1000) + (level.room || 0) * 17
// Not in the men's room, whose picture has people of its own, nor in trials.
export const haunts = (level) => !!level && !level.urinal && !level.fixed && !level.silent && !level.snake && (level.mood === 'horror' || isHaunted(level))

// ---- The stock -----------------------------------------------------------------------------------
const LUNGE = ['lunge', 0.95]
// Each act's parts, [name, seconds]; 'rest' is a part of it in which nothing is shown.
const SCRIPTS = {
  woman: (jump) => [['far', 3], ['rest', 2.5], ['near', 2.6], ...(jump ? [['rest', 2.2], LUNGE] : [])],
  crawler: (jump, r) => [['swing', 2.2], ['ceil', 4.6], ['hush', 3 + 2 * r], ...(jump ? [['face', 2.6], LUNGE] : [['face', 4.2]])],
  doll: (jump) => [['sit', 2.2], ['sit2', 2.2], ['sit3', 2.2], ['face', 2.4], jump ? LUNGE : ['gone', 2.5]],
  tall: () => [['far', 3], ['nearer', 3], ['near', 3], ['over', 3.6]],
  hands: (jump, r, arm) => (arm ? [['arm', 6]] : [['hands', 13]]),
  rocker: () => [['rock', 14]],
  dummies: (jump) => [['one', 1.8], ['two', 1.8], ['three', 1.8], ['four', 1.8], ['five', 3.2], ...(jump ? [LUNGE] : [])],
  door: () => [['knock', 2.8], ['door', 2.4], ['open', 3], ['shut', 1.6]],
  shadow: () => [['mimic', 4], ['lag', 3], ['stop', 1.8], ['turn', 2.4], ['walk', 2.6]],
  eyes: () => [['fail', 1.2], ['one', 2], ['two', 2], ['many', 3.8], ['lit', 0.8]],
  other: () => [['turn', 4], ['left', 1]],
  words: () => [['say', 5.5]],
  smile: () => [['smile', 3.4]],
}
// One letter each, for the saved list. The smile is not of the stock.
const LETTERS = { woman: 'w', crawler: 'c', doll: 'd', tall: 't', hands: 'h', rocker: 'r', dummies: 'm', door: 'o', shadow: 's', eyes: 'e', other: 'x', words: 'q' }
export const ACTS = Object.keys(LETTERS)
export const JUMPERS = ['woman', 'crawler', 'doll', 'dummies']
// Those drawn from nothing but code, and so never short of a picture.
export const PLAIN = ['shadow', 'eyes', 'other', 'words']
export const PICTURES = {
  woman: ['ghost-far', 'ghost-near', 'ghost-lunge'],
  crawler: ['scare-crawl', 'scare-crawl2'], doll: ['scare-doll', 'scare-doll2'], tall: ['scare-tall', 'scare-tall2'],
  hands: ['scare-hand'], 'hands+': ['scare-arm'], rocker: ['scare-rocker', 'scare-rocker2'],
  dummies: ['scare-dummy', 'scare-dummy2'], door: ['scare-door', 'scare-door2'],
}
export const actOf = (entry) => entry.replace(/[!+]+$/, '')
export const picturesOf = (entry) => PICTURES[entry.replace('!', '')] || []

// The acts of a cast with their times. The times before an act do not depend on it or on what follows.
const made = new WeakMap()
export function schedule(level, cast, motion = true) {
  const key = cast.join() + motion + seedOf(level)
  let s = made.get(cast)
  if (s?.key === key) return s
  const forced = cast[0] === '@',
    seed = seedOf(level)
  const acts = []
  let end = 0
  for (const [slot, entry] of cast.slice(forced ? 1 : 0).entries()) {
    const r = unit(seed + slot * 7 + 2)
    const jump = motion && entry.endsWith('!')
    // The quiet before a jump is the longest.
    const gap = !slot ? (forced ? 3 : 5 + 6 * r) : entry.endsWith('!') ? 13 + 3 * r : 7 + 7 * r
    const act = actOf(entry)
    const parts = SCRIPTS[act]?.(jump, unit(seed + slot * 13 + 5), entry.endsWith('+'))
    if (!parts) continue
    const from = end + gap
    let at = from
    const timed = parts.map(([phase, length]) => ({ phase, start: at, length: ((at += length), length) }))
    acts.push({ act, slot, jump, arm: entry.endsWith('+'), from, end: (end = at), gap, parts: timed })
  }
  // Between acts, now and then, one small thing.
  const kinds = ['feet', 'lamp', 'print', 'dust', 'gone']
  const first = Math.floor(unit(seed + 31) * kinds.length)
  const omens = []
  for (const [i, a] of acts.entries()) {
    const to = acts[i + 1]?.from ?? a.end + 12
    if (unit(seed + 40 + i) < 0.65 && to - a.end >= 6.5) omens.push({ omen: kinds[(first + i * 2) % kinds.length], start: a.end + 1.5, length: 5 })
  }
  made.set(cast, (s = { key, acts, omens }))
  return s
}

// An act is near: from `lead` s before it to `tail` s after he says nothing and nothing comic is drawn.
export const actNear = (level, time, motion, cast, lead = 2, tail = 2) =>
  !!cast && haunts(level) && schedule(level, cast, motion).acts.some((a) => time >= a.from - lead && time < a.end + tail)
// 0..1: how far his own shadow has left him. Once gone it stays gone.
export function shadowGone(level, time, motion, cast) {
  if (!cast || !haunts(level)) return 0
  const walk = schedule(level, cast, motion).acts.find((a) => a.act === 'shadow')?.parts.find((p) => p.phase === 'walk')
  return walk ? Math.max(0, Math.min(1, (time - walk.start) / 0.8)) : 0
}

// { act, phase, k (0..1 through it), t (s into it), start, from (the act's start), round, side (-1 left,
// 1 right), jump } or null. Without a cast: { phase, k, round, start, side }, the woman.
export function hauntAt(level, time, motion = true, cast) {
  if (!haunts(level) || !(time >= 0)) return null
  if (cast) {
    const a = schedule(level, cast, motion).acts.find((a) => time >= a.from && time < a.end)
    const p = a?.parts.find((p) => time >= p.start && time < p.start + p.length)
    if (!p || p.phase === 'rest') return null
    const side = unit(seedOf(level) + a.slot + 9) < 0.5 ? -1 : 1
    return { act: a.act, phase: p.phase, k: (time - p.start) / p.length, t: time - p.start, length: p.length, start: p.start, from: a.from, round: a.slot, side, jump: a.jump, arm: a.arm }
  }
  const round = Math.floor(time / HAUNT_ROUND),
    seed = seedOf(level) + round * 5
  let shift = 0
  for (const [i, [phase, from, length]] of PHASES.entries()) {
    shift += 1.1 * unit(seed + i)
    const start = round * HAUNT_ROUND + from + shift
    if (time < start || time >= start + length) continue
    if (phase === 'lunge' && (!motion || round >= LUNGES)) return null
    return { phase, k: (time - start) / length, round, start, side: unit(seed + 9) < 0.5 ? -1 : 1 }
  }
  return null
}

// The omens that have begun: [{ omen, t (s since), length }]. A handprint and a dead lamp stay.
export const omensAt = (level, time, motion, cast) =>
  cast && haunts(level) ? schedule(level, cast, motion).omens.filter((o) => time >= o.start).map((o) => ({ ...o, t: time - o.start })) : []

// How dark the light dips behind the players, 0..1: a blink where one part of an act gives way to the
// next, the long failing of the eyes, the fall of the crawler's silence. Soft with reduced motion.
const BLINK = { doll: ['sit', 'sit2', 'sit3', 'face'], tall: ['far', 'nearer', 'near'], dummies: ['one', 'two', 'three', 'four'] }
export function dimOf(h, motion = true) {
  if (!h?.act) return 0
  const { act, phase, t, length, jump } = h
  const ramp = (v) => Math.max(0, Math.min(1, v))
  const deep = motion ? 0.86 : 0.4,
    half = motion ? 0.24 : 0.5
  const names = BLINK[act]
  if (names) {
    const i = names.indexOf(phase)
    // None just before a jump: the light would flash back between the two darks.
    const out = i >= 0 && !(jump && phase === 'face') ? ramp(1 - (length - t) / half) : 0
    const back = i > 0 || names.length && !names.includes(phase) && phase !== 'lunge' ? ramp(1 - t / half) : 0
    return deep * Math.max(out, back)
  }
  if (act === 'eyes') return (motion ? 0.93 : 0.7) * (phase === 'fail' ? ramp(t / length) : phase === 'lit' ? ramp(1 - t / length) : 1)
  if (act === 'crawler') return 0.55 * (phase === 'hush' ? 0.4 + 0.6 * ramp(t) : phase === 'ceil' ? 0.4 * ramp(t) : phase === 'swing' ? 0 : 1)
  return 0
}

// ---- The deal ------------------------------------------------------------------------------------
// What the player's data keeps: 'n.letters', the horror stages dealt and the acts met, the latest last.
export function readScares(saved) {
  const [, n, letters] = /^(\d{1,7})\.([a-z]{0,32})$/.exec(typeof saved === 'string' ? saved : '') || [0, 0, '']
  const seen = [...letters].map((letter) => ACTS.find((act) => LETTERS[act] === letter)).filter(Boolean)
  return { n: Number(n), seen: seen.filter((act, i) => seen.lastIndexOf(act) === i) }
}
const writeScares = ({ n, seen }) => Math.min(n, 9999999) + '.' + seen.map((act) => LETTERS[act]).join('')
export function meet(saved, entry) {
  const act = actOf(entry)
  const s = readScares(saved)
  if (LETTERS[act]) s.seen = [...s.seen.filter((old) => old !== act), act]
  return writeScares(s)
}
export const countStage = (saved) => {
  const s = readScares(saved)
  return writeScares({ ...s, n: s.n + 1 })
}
// -1 for one never met, else its place from the longest ago.
const rankOf = (seen) => (act) => seen.indexOf(act)
export const SMILE_ODDS = 1 / 40
// The acts of one stage: those not yet met first, then the longest ago. At most one of them jumps.
export function dealCast(saved, rand = Math.random) {
  const { n, seen } = readScares(saved)
  const rank = rankOf(seen)
  const order = ACTS.map((act) => [act, rank(act), rand()]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(([act]) => act)
  const smile = n >= 2 && rand() < SMILE_ODDS
  const size = (rand() < 0.4 ? 2 : 3) - smile
  const cast = order.slice(0, size)
  // Where none of them can jump, one as long unmet as the last of them may take its place.
  if (!cast.some((act) => JUMPERS.includes(act))) {
    const other = order.slice(size).find((act) => JUMPERS.includes(act) && rank(act) === rank(cast.at(-1)))
    if (other && rand() < 0.6) cast[size - 1] = other
  }
  const able = cast.filter((act) => JUMPERS.includes(act))
  const jumper = able.includes('woman') ? 'woman' : rand() < 0.92 ? able[Math.floor(rand() * able.length)] : undefined
  // It comes after the others that are as long unmet: the worst last.
  if (jumper) {
    cast.splice(cast.indexOf(jumper), 1)
    let at = cast.length
    while (at && rank(cast[at - 1]) > rank(jumper)) at--
    cast.splice(at, 0, jumper)
  }
  const entries = cast.map((act) => (act === jumper ? act + '!' : act === 'hands' && rand() < 0.3 ? 'hands+' : act))
  return smile ? ['smile', ...entries] : entries
}
// For an act whose pictures have not come: one that needs none.
export function standIn(saved, cast) {
  const rank = rankOf(readScares(saved).seen)
  const free = PLAIN.filter((act) => !cast.some((entry) => actOf(entry) === act))
  return free.sort((a, b) => rank(a) - rank(b))[0] || 'words'
}
// #scare=ID (and ID! for its jump, arm for the long arm).
export const forcedCast = (id) =>
  id === 'arm' ? ['@', 'hands+'] : SCRIPTS[actOf(id)] ? ['@', actOf(id) === 'woman' ? 'woman!' : id] : undefined
