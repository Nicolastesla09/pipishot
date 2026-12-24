// The open bar: what each drink changes, how two of them mix, and how it all ends.
import test from 'node:test'
import assert from 'node:assert/strict'
import { activeBrews, brewFactors, BREWS, DRINK_IDS, FLIPS, FLIP_WARN, flipState, freshBrew, MIX, pour, secretOf, SLIDE, SPEED_MAX, tintOf } from '../src/bar.js'
import { Game } from '../src/game.js'
import { effectiveShot, launch, originOf, REAL_M, STEP, TANK } from '../src/physics.js'
import { V_MAX } from '../src/bio.js'
import { copyTape, Player } from '../src/replay.js'
import { fetchDare } from '../src/challenge.js'
import { sealDare, readDare } from '../src/dare.js'
import { freeCode, isDareable, trialOf } from '../src/trial.js'
import { TRIAL_TEXT } from '../src/trial-i18n.js'
import { readProgress, keepBest } from '../src/progress.js'
import { readBottles, BOTTLE_TYPES } from '../src/ranking.js'
import { steady } from './trial-bot.js'

const free = (n = 1, luck = 7) => new Game(0, false, null, { trial: freeCode(n), lang: 'en', luck })
const run = (g, seconds, each) => {
  for (let i = 0, n = Math.round(seconds / STEP); i < n && !g.ended; i++) {
    each?.(g, i)
    g.step()
  }
  return g
}
const aimed = (g, angle = 45, power = 40) => (([g.angle, g.power] = [angle, power]), g)
const shot = (g) => effectiveShot(g.angle, g.power, g.stamina, g.level, g.time, 0, g.activeSwayScale, g.activeSpeedBuff)
const near = (a, b, d = 1e-6) => assert.ok(Math.abs(a - b) <= d, a + ' vs ' + b)

test('free rooms have an open bar, no clock and empty pockets; no other game has a bar', () => {
  for (const n of [1, 2, 3]) {
    const g = free(n)
    assert.equal(g.bar, true)
    assert.equal(g.timeLeft, null)
    assert.equal(g.bottles + g.supports, 0)
  }
  assert.equal(trialOf('t-free'), null)
  assert.equal(trialOf('t-free-4'), null)
  for (const opts of [{}, { silent: true }, { trial: 't-boss' }, { trial: 'day-2026-12-24' }]) {
    const g = new Game(3, false, null, opts)
    assert.equal(!!g.bar, false)
    assert.equal(g.level.brew, undefined)
    assert.equal(g.serve('beer'), null)
  }
})

test('water: the 35% it always was, never past a full tank, and nothing left working', () => {
  const g = aimed(free())
  g.spent = 100
  assert.equal(g.serve('water').refill, 0.35 * TANK)
  assert.equal(g.spent, 30)
  g.serve('water')
  assert.equal(g.spent, 0, 'a full tank stays full')
  assert.deepEqual(activeBrews(g.level, g.time), [])
  assert.deepEqual(brewFactors(g.level, g.time), { speed: 1, wind: 1, sway: 1, slow: 1, late: 0 })
})

test('each drink changes the thing it says it does, for the time it says', () => {
  const speed = { coffee: 1.18, energy: 1.2, tea: 0.88, chilli: 1.34, milk: 0.95 }
  for (const id of DRINK_IDS) {
    if (id === 'water' || id === 'mystery') continue
    const g = aimed(free())
    const plain = shot(g).speed
    g.serve(id)
    near(shot(g).speed / plain, speed[id] || 1)
    const { lasts } = BREWS[id]
    assert.ok(lasts >= 7 && lasts <= 14, id)
    run(g, lasts - 0.05)
    assert.equal(activeBrews(g.level, g.time).length, 1, id)
    run(g, 0.1)
    assert.equal(activeBrews(g.level, g.time).length, 0, id)
    near(shot(g).speed, plain)
    near(shot(g).angle, g.angle)
    assert.equal(tintOf(g.level, g.time), null)
  }
})

test('coffee and ice water shake the aim, green tea steadies it', () => {
  const swing = (...ids) => {
    const g = aimed(free())
    for (const id of ids) g.serve(id)
    let most = 0
    run(g, 3, () => (most = Math.max(most, Math.abs(shot(g).angle - g.angle))))
    return most
  }
  assert.ok(swing('coffee') > 2)
  assert.ok(swing('ice') > 1)
  assert.equal(swing('tea'), 0)
  assert.ok(swing('coffee', 'tea') < 0.3 * swing('coffee'))
})

test('beer: up to two tanks, the rest lost as it wears off; the bowl still counts out of one tank', () => {
  const g = aimed(free())
  g.serve('beer')
  g.serve('beer')
  g.serve('water')
  assert.equal(g.spent, -TANK, 'never more than two')
  assert.equal(activeBrews(g.level, g.time).length, 1, 'the same one does not stack')
  assert.equal(g.accuracy, 0)
  g.hits = 50
  assert.equal(g.accuracy, 25)
  assert.ok(g.stamina <= 104, 'no more pressure than a full bladder')
  run(g, BREWS.beer.lasts - 0.05)
  assert.equal(g.spent, -TANK)
  run(g, 0.1)
  assert.equal(g.spent, 0)
  assert.equal(g.accuracy, 25)
})

test('beer pushed out by a third drink takes its room with it', () => {
  const g = aimed(free())
  g.serve('beer')
  run(g, 9)
  g.serve('tea')
  assert.ok(g.spent < 0)
  assert.equal(g.serve('ice').out, 'beer')
  assert.equal(g.spent, 0)
  assert.equal(activeBrews(g.level, g.time).length, MIX)
})

test('beer turns the aim round its own anchor, and always says so first', () => {
  const g = aimed(free(), 50)
  g.serve('beer')
  const [[from, to]] = FLIPS
  run(g, from - 0.05)
  assert.equal(flipState(g.level, g.time).phase, 'warn')
  run(g, 0.1)
  assert.equal(flipState(g.level, g.time).phase, 'on')
  const level = shot(g).angle
  g.angle += 10
  near(shot(g).angle, level - 10)
  run(g, to - from)
  assert.equal(flipState(g.level, g.time).phase, '')
  for (let t = 0; t < 14; t += 0.1)
    if (flipState({ brew: { list: [{ id: 'beer', from: 0, until: 14 }] } }, t).phase === 'on')
      assert.equal(flipState({ brew: { list: [{ id: 'beer', from: 0, until: 14 }] } }, FLIPS.find(([a, b]) => t >= a && t < b)[0] - FLIP_WARN + 0.01).phase, 'warn')
})

test('energy: the wind lets go of the stream, and the aim climbs while he holds', () => {
  const blown = (id) => {
    const g = aimed(free(2), 60, 45)
    if (id) g.serve(id)
    return g.activeWindShield
  }
  assert.equal(blown(), 1)
  assert.ok(blown('energy') < 0.2)
  const g = aimed(free())
  g.serve('energy')
  g.tap(true)
  run(g, 1.3)
  near(shot(g).angle, g.angle + BREWS.energy.recoil)
  g.tap(false)
  run(g, 0.8)
  near(shot(g).angle, g.angle)
})

test('coffee with an energy drink pushes him back, and he comes forward again', () => {
  const g = aimed(free())
  g.serve('coffee')
  g.serve('energy')
  const x = originOf(g.level, 0).x
  near(g.activeSpeedBuff, 1.18 * 1.2)
  g.tap(true)
  run(g, 1.2)
  near(x - originOf(g.level, g.time).x, SLIDE)
  assert.equal(launch(45, 40, 100, 0, g.level, g.time).x, originOf(g.level, g.time).x)
  g.tap(false)
  run(g, 1)
  near(originOf(g.level, g.time).x, x)
  g.serve('chilli')
  assert.ok(g.activeSpeedBuff <= SPEED_MAX)
})

test('chilli: it goes on after he lets go, and stops at last', () => {
  const after = (id) => {
    const g = aimed(free())
    if (id) g.serve(id)
    g.tap(true)
    run(g, 0.5)
    g.tap(false)
    let n = 0
    run(g, 1.5, () => g.firing && n++)
    assert.equal(g.firing, false)
    return n * STEP
  }
  assert.ok(after() < 0.1)
  const late = after('chilli')
  assert.ok(late > 0.6 && late < 1.1, String(late))
})

test('milk: half as fast, so the tank lasts twice as long', () => {
  const spent = (id) => {
    const g = aimed(free(), 10, 10)
    if (id) g.serve(id)
    g.tap(true)
    return run(g, 1).spent
  }
  near(spent('milk') / spent(), 0.5, 0.03)
})

test('ice water: hot air no longer bends the aim', () => {
  const g = aimed(free(3))
  let bent = 0
  run(g, 2, () => (bent = Math.max(bent, Math.abs(shot(g).sway))))
  assert.ok(bent > 1)
  g.serve('ice')
  assert.equal(Math.abs(shot(g).sway), 0)
})

test('beetroot: misses are marked, the bowl never is, and marks change nothing', () => {
  const play = (id) => {
    const g = aimed(free(), 45, 22)
    if (id) g.serve(id)
    g.tap(true)
    run(g, 1)
    aimed(g, 45, 34)
    run(g, 1.4)
    return g
  }
  const g = play('beet')
  assert.ok(g.level.brew.marks.length > 0 && g.level.brew.marks.length <= 60)
  for (const m of g.level.brew.marks) assert.ok(Math.abs(m.x - g.level.x) >= 0.5 || m.y <= 0.7)
  const plain = play()
  assert.deepEqual([g.hits, g.parcels], [plain.hits, plain.parcels])
})

test('the mystery bottle: by the seed, never water, said at once', () => {
  for (let seed = 1; seed < 40; seed++) {
    const g = free(1, seed)
    const drink = g.serve('mystery')
    assert.equal(drink.secret, true)
    assert.equal(drink.id, secretOf(seed, 0))
    assert.equal(g.lastDrink.id, drink.id)
    assert.ok(BREWS[drink.id].lasts)
  }
  assert.equal(new Set(Array.from({ length: 60 }, (_, n) => secretOf(5, n))).size, 8, 'all of them come up')
})

test('at an empty tank a drink saves the turn; once the turn is lost there is nothing to save', () => {
  const g = aimed(free(), 45, 20)
  g.tap(true)
  run(g, 9, () => g.spent < TANK || g.halt())
  assert.equal(g.ended, true)
  assert.equal(g.serve('water'), null)
  const h = aimed(free(), 45, 20)
  h.tap(true)
  while (h.spent < TANK) h.step()
  assert.ok(h.serve('milk'))
  assert.equal(h.spent, TANK - BREWS.milk.refill)
  run(h, 2)
  assert.equal(h.ended, false)
  h.tap(true)
  assert.equal(h.firing, true)
})

test('a whole evening at the bar plays back drop for drop, and starts clean the next time', () => {
  const g = free(2, 99)
  g.motion = true
  aimed(g, 55, 38)
  DRINK_IDS.concat('mystery', 'beer', 'coffee', 'energy').forEach((id, n) => {
    run(g, 1.1, (g, i) => {
      if (i === 5) g.serve(id)
      if (i === 20) g.tap(true)
      if (i === 70) g.angle += n % 2 ? 3 : -3
      if (i === 90) g.tap(false)
    })
  })
  const p = new Player(copyTape(g.tape))
  while (p.game.steps < g.steps) p.step()
  for (const key of ['spent', 'hits', 'parcels', 'time', 'ended']) assert.equal(p.game[key], g[key], key)
  assert.deepEqual(p.game.level.brew, g.level.brew)
  assert.deepEqual(p.game.drops, g.drops)
  assert.deepEqual(free(2, 99).level.brew, freshBrew(99))
})

test('the bowl can be filled in every free room, with the bar and not without it', () => {
  const dry = steady(freeCode(1), 52, 44)
  assert.equal(dry.rating, 0)
  for (const n of [1, 2, 3]) {
    let won = false
    for (let a = 40; a <= 64 && !won; a += 4)
      for (let p = 30; p <= 56 && !won; p += 4) {
        const g = steady(freeCode(n), a, p, (g) => g.spent > 140 && g.serve('water'))
        won = !!g.rating && g.accuracy === 100
      }
    assert.ok(won, 'room ' + n)
  }
})

test('a Reality Check keeps its own limit whatever he has drunk', () => {
  const level = { reality: true, brew: freshBrew(1) }
  pour(level, 'chilli', 0)
  pour(level, 'energy', 0)
  const { speed } = brewFactors(level, 1)
  assert.equal(speed, SPEED_MAX)
  assert.ok(effectiveShot(45, 100, 104, level, 1, 1, 1, speed).speed <= V_MAX / REAL_M + 1e-9)
})

test('no dares in free mode, and no scores kept', async () => {
  assert.equal(isDareable(freeCode(1)), false)
  assert.equal(isDareable('t-boss'), true)
  const sealed = await sealDare({ v: 1, mode: freeCode(1), log: '5t1;60t0' })
  assert.equal((await fetchDare({ sealed })).error, 'broken')
  assert.equal(readDare({ v: 1, mode: 't-boss', log: '5kbeer;5t1' }), null)
  const p = readProgress(null)
  assert.equal(keepBest(p, freeCode(1), 1400), false)
})

test('old saves: the pockets know their three bottles and turn nothing else into one', () => {
  assert.deepEqual(Object.keys(BOTTLE_TYPES), ['classic', 'xl', 'zen'])
  assert.deepEqual(readBottles(['xl', 'beer', 'zen']), ['xl', 'classic', 'zen'])
  const g = new Game(2, false, null, { bottleTypes: ['xl', 'zen', 'classic'] })
  g.spent = 150
  g.drink()
  assert.equal(g.spent, 150 - 86)
})

test('every drink is named and explained in every language', () => {
  for (const [lang, text] of Object.entries(TRIAL_TEXT))
    for (const id of DRINK_IDS) for (const k of ['d_', 'e_']) assert.ok(text[k + id], lang + ' ' + k + id)
})
