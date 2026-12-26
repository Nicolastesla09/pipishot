import test from 'node:test'
import assert from 'node:assert/strict'
import { solve, steady, turn } from './trial-bot.js'
import { dayAfter, dayCode, dayOf, IDEA_COUNT, trialOf, trialResult } from '../src/trial.js'
import { beginTry, bestOf, dailyText, loadBook, readBook, saveBook, settleTry, streakOf, TRIES, triesLeft, triesOf } from '../src/daily.js'
import { dayKey } from '../src/reality.js'
import { Player } from '../src/replay.js'

const from = process.env.DAILY_FROM || '2026-12-01'
const count = Number(process.env.DAILY_COUNT || 33)

test(`${count} daily puzzles from ${from} can all be cleared`, () => {
  const unsolved = []
  for (let i = 0; i < count; i++) {
    const day = dayAfter(from, i)
    const s = solve(dayCode(day))
    if (!s) unsolved.push(day + ' ' + JSON.stringify(trialOf(dayCode(day)).level))
    else if (process.env.DAILY_SHOW) console.log(day, s.angle, s.power, JSON.stringify(trialResult(s.game)))
  }
  assert.deepEqual(unsolved, [])
})

test('the day turns over at 00:00 UTC, whatever the clock on the wall says', () => {
  // The same moment, written in Bangkok and in New York.
  const bangkok = new Date('2026-12-25T06:59:00+07:00'),
    york = new Date('2026-12-24T18:59:00-05:00')
  assert.equal(dayKey(bangkok), '2026-12-24')
  assert.equal(dayKey(york), dayKey(bangkok))
  assert.equal(dayKey(new Date('2026-12-25T07:00:00+07:00')), '2026-12-25')
})

test('a day alone gives the whole puzzle; the caller cannot change it', () => {
  const code = dayCode('2026-12-24')
  assert.deepEqual(trialOf(code), trialOf(code))
  const a = turn(code),
    b = turn(code, { points: 9999, seed: 5, bottleTypes: ['zen', 'zen', 'zen'], supports: 3, luck: 7 })
  assert.equal(a.luck, b.luck)
  assert.deepEqual(a.level, b.level)
  assert.deepEqual([a.bottleTypes, a.supports, a.toilet], [b.bottleTypes, b.supports, b.toilet])
  assert.equal(a.evolution.swayScale, b.evolution.swayScale)
})

test('neighbouring days never share an idea, and a round uses each of them', () => {
  const key = (day) => {
    const { bumpers, wall, move, lift, lid, quake, drunk, bank } = trialOf(dayCode(day)).level
    return [bumpers?.map((b) => b.kind), !!wall, !!move, !!lift, !!lid, !!quake, !!drunk, !!bank].join('|')
  }
  const days = Array.from({ length: IDEA_COUNT * 3 }, (_, i) => dayAfter('2026-12-24', i))
  for (let i = 1; i < days.length; i++) assert.notEqual(key(days[i]), key(days[i - 1]), days[i])
  assert.ok(new Set(days.map(key)).size >= IDEA_COUNT)
})

test('only real days name a puzzle', () => {
  for (const bad of ['', 'day-', 'day-2026-02-30', 'day-2026-13-01', 'day-26-1-1', '3am', 'boss', null, undefined, 'day-2026-12-24x'])
    assert.equal(dayOf(bad), null, String(bad))
  assert.equal(dayOf('day-2026-12-24'), '2026-12-24')
})

test('the shape of the screen and reduced motion change nothing', () => {
  const code = dayCode('2026-12-26')
  const s = solve(code)
  const run = (aspect, motion) => {
    const player = new Player({ ...structuredClone(s.game.tape), motion })
    player.game.aspect = aspect
    while (!player.game.ended && player.game.steps < 9000) player.step()
    return trialResult(player.game)
  }
  const wide = run(1, true)
  assert.deepEqual(wide, trialResult(s.game))
  assert.deepEqual(run(1, false), wide)
  assert.deepEqual(run(1.9, true), wide)
})

test('three goes count, the fourth is practice', () => {
  const book = readBook(null),
    day = '2026-12-24'
  for (let n = 0; n < TRIES; n++) {
    assert.equal(triesLeft(book, day, day), TRIES - n)
    assert.equal(beginTry(book, day, day), n)
    assert.equal(settleTry(book, day, n, { score: 100 + n, won: false }), true)
  }
  assert.equal(beginTry(book, day, day), -1)
  assert.equal(settleTry(book, day, -1, { score: 4000, won: true }), false)
  assert.equal(bestOf(book, day).score, 102)
})

test('an old day is practice: it touches neither the book nor the streak', () => {
  const book = readBook(null)
  assert.equal(beginTry(book, '2026-12-20', '2026-12-24'), -1)
  assert.deepEqual(book.days, {})
})

test('a turn that runs over midnight is settled on the day it began', () => {
  const book = readBook(null)
  const n = beginTry(book, '2026-12-24', '2026-12-24')
  // 00:00 UTC goes by here.
  assert.equal(settleTry(book, '2026-12-24', n, { score: 1200, won: true }), true)
  assert.deepEqual(triesOf(book, '2026-12-24'), [{ score: 1200, won: true }])
  assert.deepEqual(triesOf(book, '2026-12-25'), [])
  assert.equal(triesLeft(book, '2026-12-25', '2026-12-25'), TRIES)
  assert.equal(streakOf(book, '2026-12-25'), 1)
})

test('the same go is settled once, and a reload in the middle has used it up', () => {
  const store = new Map(),
    storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }
  const book = loadBook(storage),
    day = '2026-12-24'
  const n = beginTry(book, day, day)
  saveBook(book, storage)
  const again = loadBook(storage)
  assert.equal(triesLeft(again, day, day), TRIES - 1)
  assert.equal(settleTry(book, day, n, { score: 55, won: false }), true)
  assert.equal(settleTry(book, day, n, { score: 999, won: true }), false)
  assert.equal(bestOf(book, day).score, 55)
  assert.equal(streakOf(book, day), 0)
})

test('the streak counts days in a row, once a day, and breaks on a missed one', () => {
  const book = readBook(null)
  const win = (day) => settleTry(book, day, beginTry(book, day, day), { score: 1100, won: true })
  win('2026-12-30')
  win('2026-12-30')
  assert.equal(streakOf(book, '2026-12-30'), 1)
  win('2026-12-31')
  win('2027-01-01')
  assert.equal(streakOf(book, '2027-01-02'), 3)
  assert.equal(streakOf(book, '2027-01-03'), 0)
  win('2027-01-03')
  assert.equal(streakOf(book, '2027-01-03'), 1)
  assert.equal(book.best, 3)
})

test('a damaged or edited book is read as far as it makes sense', () => {
  for (const bad of [undefined, 5, 'x', [], { days: 4 }, { days: { nope: [1] } }]) assert.deepEqual(readBook(bad).days, {})
  const book = readBook({ days: { '2026-12-24': [{ score: 1e9, won: true }, { score: 50, won: false }, null, { score: 1, won: true }] }, streak: -4, last: 'x' })
  assert.deepEqual(book.days['2026-12-24'], [null, { score: 50, won: false }, null])
  assert.equal(book.streak, 0)
})

test('the text to share tells how it went and not how it is done', () => {
  const book = readBook(null),
    day = '2026-12-24'
  settleTry(book, day, beginTry(book, day, day), { score: 30, won: false })
  settleTry(book, day, beginTry(book, day, day), { score: 1300, won: true })
  const text = dailyText(book, day, 'https://example.test/?play=day-2026-12-24', day)
  assert.match(text, /^PipiShot 2026-12-24\n\S+ 1300\nhttps:/)
  assert.doesNotMatch(text, /°|angle|power|calm|wind/i)
})

test('holding a bad aim down does not clear it', () => {
  const g = steady(dayCode('2026-12-24'), 5, 10)
  assert.equal(g.rating, 0)
  assert.ok(g.ended)
})
