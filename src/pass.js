// Pass the phone: two people take turns on the same trial, on one device. The second may see the first
// one's stream as a ghost. A turn is kept as a dare (its inputs), so it is judged and shown like any other.
import { compareNights } from './nights.js'

export const newPass = (code) => ({ code, first: 0, turns: [], wins: [0, 0], ties: 0, on: false })
export const bothDone = (p) => p.turns.length === 2
// Whose turn it is, or was last: 0 or 1.
export const whoPlays = (p) => (p.turns.length ? 1 - p.first : p.first)
// `turn`: { dare, night }. True when that was the second.
export function takeTurn(p, turn) {
  if (bothDone(p)) return true
  p.turns.push(turn)
  p.on = false
  if (!bothDone(p)) return false
  const w = verdictOf(p)
  if (w < 0) p.ties++
  else p.wins[w]++
  return true
}
// By player, not by who went first.
export const nightsOf = (p) => (p.first ? [...p.turns].reverse() : p.turns).map((turn) => turn.night)
export function verdictOf(p) {
  const by = compareNights(...nightsOf(p))
  return by > 0 ? 0 : by < 0 ? 1 : -1
}
// Once more, and the other one goes first: going second is worth something.
export function swapTurns(p) {
  p.first = 1 - p.first
  p.turns = []
  p.on = false
}
