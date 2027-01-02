// Pass the phone: who plays, who wins, and that both really play the same thing.
import test from 'node:test'
import assert from 'node:assert/strict'
import { bothDone, newPass, nightsOf, swapTurns, takeTurn, verdictOf, whoPlays } from '../src/pass.js'
import { passResult } from '../src/duocards.js'
import { dareOf, nightOf, rivalOf, settleDare } from '../src/challenge.js'
import { DUO, ORDER, duo } from '../src/duo-i18n.js'
import { LANGS } from '../src/i18n.js'
import { solve, steady, turn } from './trial-bot.js'

const kept = (game) => ({ dare: dareOf(game), night: nightOf(game) })
const at = (score) => ({ dare: null, night: { score, won: score >= 1000 } })

test('two turns, then the verdict by player; the other one starts the next match', () => {
  const p = newPass('t-bell')
  assert.equal(whoPlays(p), 0)
  p.on = true
  assert.equal(takeTurn(p, at(1200)), false)
  assert.equal(p.on, false)
  assert.equal(whoPlays(p), 1)
  assert.equal(takeTurn(p, at(1300)), true)
  assert.equal(verdictOf(p), 1)
  assert.deepEqual(p.wins, [0, 1])
  assert.equal(takeTurn(p, at(9999)), true, 'a third turn changes nothing')
  assert.deepEqual(p.wins, [0, 1])
  swapTurns(p)
  assert.equal(bothDone(p), false)
  assert.equal(whoPlays(p), 1, 'player 2 starts now')
  takeTurn(p, at(50))
  assert.equal(whoPlays(p), 0)
  takeTurn(p, at(1100))
  assert.deepEqual(nightsOf(p).map((n) => n.score), [1100, 50], 'by player, whoever went first')
  assert.equal(verdictOf(p), 0)
  assert.deepEqual(p.wins, [1, 1])
})

test('the same score is a draw and nobody gets a win', () => {
  const p = newPass('t-bell')
  takeTurn(p, at(1200))
  takeTurn(p, at(1200))
  assert.equal(verdictOf(p), -1)
  assert.deepEqual([p.wins, p.ties], [[0, 0], 1])
})

test('both play the same room, and the ghost is the first turn over again', () => {
  const best = solve('t-bell')
  const first = kept(best.game)
  assert.equal(JSON.stringify(turn('t-bell').level), JSON.stringify(turn('t-bell').level))
  const ghost = rivalOf(first.dare, 'es')
  for (let i = 0; i < 9000 && !ghost.game.ended; i++) ghost.step()
  assert.deepEqual(nightOf(ghost.game), first.night)
  assert.deepEqual(settleDare(first.dare), first.night)
  // The same hands a second time tie; worse ones lose.
  const p = newPass('t-bell')
  takeTurn(p, first)
  takeTurn(p, kept(steady('t-bell', best.angle, best.power)))
  assert.equal(verdictOf(p), -1)
  swapTurns(p)
  takeTurn(p, kept(steady('t-bell', 5, 100)))
  takeTurn(p, first)
  assert.equal(verdictOf(p), 0)
})

test('every saying for two players is there in all supported languages', () => {
  assert.deepEqual(ORDER, LANGS)
  const holes = (s) => (s.match(/\{\w+\}/g) || []).sort().join()
  for (const [key, row] of Object.entries(DUO)) {
    assert.equal(row.length, LANGS.length, key)
    row.forEach((text, i) => {
      assert.ok(text?.trim(), key + ' ' + LANGS[i])
      assert.equal(holes(text), holes(row[0]), key + ' ' + LANGS[i])
      assert.equal(text, text.normalize('NFC'))
    })
    // Not one of the long ones was left in English.
    if (row[0].length > 14) for (let i = 1; i < row.length; i++) assert.notEqual(row[i], row[0], key + ' ' + LANGS[i])
  }
  assert.equal(duo('es', 'roundN', { n: 2 }), 'Asalto 2')
  assert.equal(duo('xx', 'roundN', { n: 2 }), 'Round 2')
})

test('passResult offers both replay (pass-swap) and random stage (pass-random)', () => {
  const p = newPass('t-bell')
  const night = (score) => ({ dare: null, night: { score, won: score >= 1000, acc: 65, left: 40, time: 12.3 } })
  takeTurn(p, night(1200))
  takeTurn(p, night(1100))
  const html = passResult(p, { ended: false }, 'en')
  assert.match(html, /data-action="pass-swap"/)
  assert.match(html, /data-action="pass-random"/)
  assert.match(html, /Replay stage/)
  assert.match(html, /Random stage/)
})
