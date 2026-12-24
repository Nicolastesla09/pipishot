// Challenges players build, and what Streamer Mode hides.
import test from 'node:test'
import assert from 'node:assert/strict'
import { CLIMATES, decode, DEFAULT, encode, FIELDS, GOALS, isCustom, OBSTACLES, roomsFor, shuffle, SIZES, tidy, TIMES, TWISTS } from '../src/custom.js'
import { isDareable, trialOf } from '../src/trial.js'
import { validMode } from '../src/dare.js'
import { dareOf, fetchDare } from '../src/challenge.js'
import { sealDare } from '../src/dare.js'
import { keepBest, loadProgress, readProgress, saveProgress } from '../src/progress.js'
import { loadBook, saveBook } from '../src/daily.js'
import { Room } from '../src/online.js'
import { loadDraft, makerCard, saveDraft } from '../src/maker.js'
import { loadStream, saveStream, shownBoard, shownName, streamSection } from '../src/streamer.js'
import { trialName } from '../src/modes.js'
import { LANGS } from '../src/i18n.js'
import { solve, steady, turn } from './trial-bot.js'

const shelf = () => {
  const kept = {}
  return { getItem: (key) => kept[key] ?? null, setItem: (key, value) => (kept[key] = String(value)) }
}
let state = 1
const rand = () => ((state = (state * 48271) % 2147483647) / 2147483647)

test('a code is the whole recipe, and says the same thing both ways', () => {
  for (let i = 0; i < 400; i++) {
    const c = shuffle(rand)
    const code = encode(c)
    assert.deepEqual(decode(code), c)
    assert.ok(validMode(code) && isCustom(code) && isDareable(code), code)
    assert.ok(roomsFor(c.weather).includes(c.room))
    const { level, seed } = trialOf(code)
    assert.equal(level.room, c.room)
    assert.deepEqual([level.goals[0], level.timeLimit, level.weather], [GOALS[c.goal], TIMES[c.time], CLIMATES[c.weather][0]])
    assert.ok(seed > 0)
    assert.equal(JSON.stringify(trialOf(code)), JSON.stringify(trialOf(code)))
  }
})

test('nothing outside the lists gets in', () => {
  const good = encode(DEFAULT)
  assert.ok(trialOf(good))
  // One digit at a time, past the end of its list; a room the weather does not suit; a size for no obstacle.
  const bad = ['c-', 'c-1', good + '0', good.slice(0, -1), 'c-2' + good.slice(3), good.toUpperCase(), 'c-199' + good.slice(5), 'c-142' + good.slice(5), 'c-1545' + good.slice(6),
    'c-1090010122', 'c-1' + '13' + good.slice(5), 'C-1' + good.slice(3), 'c-__proto__', null, undefined, 7]
  for (let at = 6; at < 12; at++) bad.push(good.slice(0, at) + '9' + good.slice(at + 1))
  for (const code of bad) {
    assert.equal(decode(code), null, String(code))
    assert.equal(trialOf(code), null, String(code))
  }
  assert.deepEqual(tidy({ room: 999, weather: -1, obstacle: 'x', goal: 2.5, size: 2 }), { ...DEFAULT, room: roomsFor(0)[0], size: 2 })
  assert.equal(tidy({ ...DEFAULT, obstacle: 0, size: 2 }).size, 0)
  assert.deepEqual(Object.keys(tidy({})).sort(), [...FIELDS].sort())
})

test('every obstacle, size and twist runs to its end without a hitch', () => {
  OBSTACLES.forEach((_, obstacle) => SIZES.forEach((__, size) => TWISTS.forEach((___, twist) => {
    const code = encode({ ...DEFAULT, obstacle, size, twist, distance: (obstacle + size) % 3, weather: (obstacle + size * 3 + twist) % CLIMATES.length, time: 0 })
    const g = turn(code)
    g.angle = 50
    g.power = 30
    g.tap(true)
    for (let i = 0; i < 4000 && !g.ended; i++) g.step()
    assert.ok(g.ended, code)
    assert.ok(Number.isFinite(g.accuracy), code)
  })))
})

test('each obstacle can be cleared, at its mildest and at its worst', () => {
  OBSTACLES.forEach((name, obstacle) => {
    for (const size of obstacle ? [0, 2] : [0]) {
      const code = encode({ ...DEFAULT, obstacle, size, goal: 0, time: 3 })
      assert.ok(solve(code, { powers: [8, 100, 4], tries: 20 }), name + ' ' + size)
    }
  })
})

test('a link only opens with a turn that clears it', async () => {
  const code = encode({ ...DEFAULT, obstacle: 0, goal: 0 })
  const won = solve(code).game
  const got = await fetchDare({ sealed: await sealDare(dareOf(won)) })
  assert.equal(got.dare.mode, code)
  assert.equal(got.night.won, true)
  const lost = steady(code, 5, 100)
  lost.tap(true)
  assert.equal((await fetchDare({ sealed: await sealDare({ ...dareOf(won), log: '1a5,100;1t1;60t0' }) })).error, 'broken', 'an unproven stage')
  assert.equal((await fetchDare({ sealed: await sealDare({ ...dareOf(won), mode: code.slice(0, -1) + '9' }) })).error, 'broken', 'a stage that cannot be built')
})

test('drafts and best scores: only what the game made itself is kept', () => {
  const box = shelf()
  assert.equal(loadDraft(box), encode(DEFAULT))
  const code = encode(shuffle(rand))
  saveDraft(code, box)
  assert.equal(loadDraft(box), code)
  saveDraft('c-1<script>', box)
  assert.equal(loadDraft(box), encode(DEFAULT))
  assert.equal(keepBest(readProgress(null), code, 1500), false, 'a stage of his own is no record')
})

test('a browser that forbids storage still plays: asking for it throws', () => {
  const names = ['localStorage', 'sessionStorage']
  const before = names.map((name) => Object.getOwnPropertyDescriptor(globalThis, name))
  for (const name of names) Object.defineProperty(globalThis, name, { configurable: true, get() { throw new Error('SecurityError') } })
  try {
    assert.equal(loadDraft(), encode(DEFAULT))
    saveDraft(encode(DEFAULT))
    assert.equal(loadStream().on, false)
    saveStream({ on: true, cam: 'left' })
    assert.deepEqual(loadBook().days, {})
    assert.equal(saveBook(loadBook()), false)
    assert.equal(loadProgress().run, null)
    assert.equal(saveProgress(loadProgress()), false)
    assert.equal(Room.kept(), null)
    new Room().forget()
  } finally {
    names.forEach((name, i) => (before[i] ? Object.defineProperty(globalThis, name, before[i]) : delete globalThis[name]))
  }
})

test('the card offers what suits the weather, in every language', () => {
  for (const lang of LANGS) {
    const snow = encode({ ...DEFAULT, weather: 7 })
    const card = makerCard(snow, lang)
    assert.equal((card.match(/<select/g) || []).length, FIELDS.length)
    assert.equal((card.match(/ selected/g) || []).length, FIELDS.length)
    assert.doesNotMatch(card, /undefined|\b(?:f|ob|tw|far|size)_/)
    assert.match(makerCard(encode({ ...DEFAULT, obstacle: 0 }), lang), /data-field="size" disabled/)
    assert.ok(trialName(snow, lang).includes('\u00b7'))
  }
})

test('Streamer Mode covers his own name and nobody else\u2019s', () => {
  const box = shelf()
  assert.deepEqual(loadStream(box), { on: false, cam: 'left' })
  saveStream({ on: true, cam: 'right' }, box)
  const on = loadStream(box)
  assert.deepEqual(on, { on: true, cam: 'right' })
  box.setItem('pipishot-stream-1', '{"on":"yes","cam":"middle"}')
  assert.deepEqual(loadStream(box), { on: false, cam: 'left' })
  assert.equal(shownName('Sam', { on: false }, 'en'), 'Sam')
  assert.equal(shownName('Sam', on, 'en'), 'Anonymous')
  assert.equal(shownName('', on, 'en'), '')
  const board = { rank: 2, top: [{ name: 'Kim', score: 9 }, { name: 'Sam', score: 5, me: true }] }
  assert.deepEqual(shownBoard(board, on, 'en').top.map((r) => r.name), ['Kim', 'Anonymous'])
  assert.equal(board.top[1].name, 'Sam', 'the board itself is left alone')
  assert.equal(shownBoard(null, on, 'en'), null)
  assert.match(streamSection(on, 'en'), /aria-pressed="true"[^>]*data-action="stream-cam:right"/)
})
