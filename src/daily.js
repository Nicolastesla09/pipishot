// The player's own book of daily puzzles: three counted goes a day, the best of each day and how many
// days in a row were cleared. It lives in this browser only and claims nothing more than that.
import { dayAfter, dayOf, dayCode } from './trial.js'
import { dayKey } from './reality.js'

export const DAILY_KEY = 'pipishot-daily-1'
export const TRIES = 3
const KEEP = 60 // days

const whole = (n, max) => Number.isSafeInteger(n) && n >= 0 && n <= max
// A go is `null` from its first drop until it is settled: a page closed in between has used it up.
const readTry = (t) => (t && whole(t.score, 5000) && typeof t.won === 'boolean' ? { score: t.score, won: t.won } : null)

export function readBook(raw) {
  const book = { days: {}, streak: 0, best: 0, last: '' }
  if (!raw || typeof raw !== 'object') return book
  for (const [day, tries] of Object.entries(raw.days || {}))
    if (dayOf(dayCode(day)) && Array.isArray(tries)) book.days[day] = tries.slice(0, TRIES).map(readTry)
  if (dayOf(dayCode(raw.last))) {
    book.last = raw.last
    book.streak = whole(raw.streak, 1e5) ? raw.streak : 0
    book.best = Math.max(book.streak, whole(raw.best, 1e5) ? raw.best : 0)
  }
  return book
}

export const triesOf = (book, day) => book.days[day] || []
export const triesLeft = (book, day, today = dayKey()) => (day === today ? TRIES - triesOf(book, day).length : 0)
export const bestOf = (book, day) => triesOf(book, day).reduce((best, t) => (t && (!best || t.score > best.score) ? t : best), null)
// Days cleared in a row, still alive today or until today is over.
export const streakOf = (book, today = dayKey()) => (book.last === today || book.last === dayAfter(today, -1) ? book.streak : 0)

// The first drop of a turn: which counted go it is, or -1 for practice (an old day, or no goes left).
export function beginTry(book, day, today = dayKey()) {
  if (triesLeft(book, day, today) <= 0) return -1
  const tries = (book.days[day] ||= [])
  tries.push(null)
  const days = Object.keys(book.days).sort()
  for (const old of days.slice(0, Math.max(0, days.length - KEEP))) delete book.days[old]
  return tries.length - 1
}
// The end of go `n`, whatever day it is by now. Only once: a second report changes nothing.
export function settleTry(book, day, n, { score, won }) {
  const tries = triesOf(book, day)
  if (n < 0 || n >= tries.length || tries[n]) return false
  tries[n] = { score, won }
  if (won && day > book.last) {
    book.streak = book.last === dayAfter(day, -1) ? book.streak + 1 : 1
    book.best = Math.max(book.best, book.streak)
    book.last = day
  }
  return true
}

// What to paste to a friend: how it went, never how it is done.
export function dailyText(book, day, url, today = dayKey()) {
  const tries = triesOf(book, day)
  const marks = tries.map((t) => (!t ? '\u26aa' : t.won ? '\ud83d\udebd' : t.score >= 40 ? '\ud83d\udca6' : '\ud83d\udca7')).join('')
  const best = bestOf(book, day)
  const streak = streakOf(book, today)
  return ['PipiShot ' + day, marks + (best ? ' ' + best.score : '') + (streak > 1 ? ' \ud83d\udd25' + streak : ''), url].join('\n')
}

// Just asking for the storage of a browser that forbids it throws, so it is only asked for inside.
export function loadBook(storage) {
  try {
    return readBook(JSON.parse((storage || localStorage).getItem(DAILY_KEY)))
  } catch {
    return readBook(null)
  }
}
export function saveBook(book, storage) {
  try {
    ;(storage || localStorage).setItem(DAILY_KEY, JSON.stringify(book))
    return true
  } catch {
    return false
  }
}
