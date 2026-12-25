import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { REALITY_BOSSES, REALITY_RESTROOMS, REALITY_BONUS, REALITY_FIRST, realityPick, realityLayout, dayKey } from '../src/reality.js'
import { levelAt, TOTAL_LEVELS, BOSS_STAGES, RESTROOM_STAGES } from '../src/levels.js'
import { Game, ML_PER_UNIT } from '../src/game.js'
import { bodyCollider } from '../src/rig.js'
import { TANK, ORIGIN, REAL_M, dimsOf, predict, targetX, originOf, bladderPressure } from '../src/physics.js'
import { career, recordWin, resetRun, retryRun } from '../src/ranking.js'
import { realityTitle } from '../src/titles.js'
import { hitWindow } from './window.js'
import { play } from './bot.js'

const DAY = '2026-12-22'
const days = Array.from({ length: 60 }, (_, k) => new Date(Date.UTC(2026, 0, 1 + k)).toISOString().slice(0, 10))
const dayFor = (index) => days.find((day) => realityPick(day, index))
const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1]
const real = (index) => levelAt(index, 1, 'en', 2, dayFor(index))
const realStages = Array.from({ length: TOTAL_LEVELS }, (_, i) => i).filter(
  (i) => i >= REALITY_FIRST && !BOSS_STAGES.includes(i) && !RESTROOM_STAGES.includes(i),
)

test('placement: one stage in five from the daily date, never stages 1-6, never a boss', () => {
  assert.deepEqual(REALITY_BOSSES, BOSS_STAGES)
  assert.deepEqual(REALITY_RESTROOMS, RESTROOM_STAGES)
  assert.equal(dayKey(new Date('2026-12-22T23:59:59Z')), DAY)
  for (const day of days) {
    for (let i = 0; i < 6; i++) assert.ok(!realityPick(day, i))
    for (const i of [...BOSS_STAGES, ...RESTROOM_STAGES]) assert.ok(!realityPick(day, i))
    for (let start = 6; start < 300; start += 5) {
      const picked = [0, 1, 2, 3, 4].filter((k) => realityPick(day, start + k))
      assert.equal(picked.length, 1, `${day} block ${start}`)
    }
    assert.equal(realityPick(day, 30), realityPick(day, 30))
  }
  assert.ok(new Set(days.map((d) => realStages.filter((i) => realityPick(d, i)).join())).size > 30, 'days differ')
  for (let seed = 1; seed <= 40; seed++) {
    for (let i = 0; i < 120; i++) {
      const l = levelAt(i, seed, 'en', 2, DAY)
      // Boss stages are life size whatever the day; the day's pick never lands on them.
      if (levelAt(i, seed, 'en', 2).boss) assert.deepEqual(l, levelAt(i, seed, 'en', 2))
      else {
        assert.ok(!(l.reality && i < 6))
        assert.equal(!!l.reality, realityPick(DAY, i))
      }
    }
  }
})

test('arcade stages are untouched by the day', () => {
  for (let i = 0; i < 90; i++) {
    const plain = levelAt(i, 7, 'en', 2)
    assert.equal(!!plain.reality, !!plain.boss)
    if (!realityPick(DAY, i)) assert.deepEqual(levelAt(i, 7, 'en', 2, DAY), plain)
  }
})

test('Reality Check stages are life size', () => {
  // Three endless picks too (an endless boss stage is the men's room, not one of these).
  const later = Array.from({ length: 100 }, (_, k) => TOTAL_LEVELS + k)
    .filter((i) => realityPick(DAY, i) && !levelAt(i, 1, 'en', 2).boss).slice(0, 3)
  assert.equal(later.length, 3)
  for (const i of [...realStages, ...later]) {
    const l = real(i) || levelAt(i, 1, 'en', 2, DAY)
    if (!l.reality) continue
    const d = dimsOf(l)
    const distance = (l.x - ORIGIN.x) * REAL_M
    assert.ok(distance >= 0.7 - 1e-9 && distance <= 2.4 + 1e-9, `${i}: ${distance}`)
    assert.ok(d.oy * REAL_M >= 0.85 && d.oy * REAL_M <= 0.95)
    assert.ok(Math.abs(d.rim * REAL_M - 0.4) < 1e-9)
    assert.ok(l.opening >= 0.3 && l.opening <= 0.38 && l.drain > 0.04 && l.drain <= l.opening)
    assert.ok(!l.bumpers && !l.wall && !l.rope && !l.move && !l.lid && !l.quake && !l.dog && !l.pest && !l.drunk)
    assert.deepEqual(l.goals, levelAt(i, 1, 'en', 2).goals)
  }
})

test('tolerance: each layout is within 30% of the arcade hit window at its position', () => {
  const arcade = (i) => median([1, 2, 3, 4, 5, 6, 7, 8, 9].map((seed) => hitWindow(levelAt(i, seed, 'en', 2))))
  for (const i of realStages) {
    assert.ok(realityLayout(i), `no layout for ${i}`)
    const ratio = hitWindow(real(i)) / arcade(i)
    assert.ok(ratio >= 0.7 && ratio <= 1.3, `stage ${i}: ${ratio.toFixed(2)}`)
  }
  // Endless stages against the late ones of their own kind: the men's rooms, where he holds it
  // lower, are more forgiving than the rest.
  const kinds = Object.groupBy([44, 47, 50, 53, 56, 59, 62, 65, 68], (i) => !!levelAt(i, 1, 'en', 2).urinal)
  const late = { false: median(kinds.false.map(arcade)), true: median(kinds.true.map(arcade)) }
  for (let i = TOTAL_LEVELS; i < TOTAL_LEVELS + 80; i++) {
    const day = dayFor(i)
    const l = levelAt(i, 1, 'en', 2, day)
    if (!l.reality) continue
    const ratio = hitWindow(l) / late[!!l.urinal]
    assert.ok(ratio >= 0.7 && ratio <= 1.3, `endless ${i}: ${ratio.toFixed(2)}`)
  }
})

test('every Reality Check layout can be cleared, draining bladder included', () => {
  const failed = []
  // Every campaign layout, and enough endless stages to meet all five endless layouts.
  for (const i of [...realStages, ...Array.from({ length: 20 }, (_, k) => TOTAL_LEVELS + k)]) {
    const day = dayFor(i)
    const g = new Game(i, false, null, { seed: 1, orderVersion: 2, day })
    if (!g.level.reality) continue
    play(g)
    if (!(g.rating >= 1)) failed.push(`${i}: ${g.accuracy}%/${g.level.goals[0]}%`)
  }
  assert.deepEqual(failed, [])
})

test('predict() matches the live stream on a Reality Check stage', () => {
  for (const i of [8, 22, 39]) {
    for (const [angle, power] of [[35, 30], [45, 70], [60, 95]]) {
      const g = new Game(i, false, null, { seed: 1, orderVersion: 2, day: dayFor(i) })
      assert.ok(g.level.reality)
      g.angle = angle
      g.power = power
      g.aspect = 1
      const path = predict(g.level, 0, angle, power, g.stamina, bodyCollider(g), g.activeSwayScale, g.activeSpeedBuff, g.activeWindShield)
      let first = null
      g.splash = (d, hit) => {
        if (d.id === 0) first = { x: d.x, y: d.y, type: hit.type }
      }
      g.tap(true)
      for (let n = 0; n < 600 && !first; n++) g.step()
      assert.equal(first.type, path.type, `${i} ${angle}/${power}`)
      assert.ok(Math.hypot(first.x - path.path.at(-1).x, first.y - path.path.at(-1).y) < 0.08, `${i} ${angle}/${power}`)
    }
  }
})

test('the bladder drains by the volume that leaves, so the stream slows down', () => {
  const g = new Game(8, false, null, { seed: 1, orderVersion: 2, day: dayFor(8) })
  g.angle = -20
  g.tap(true)
  g.step()
  const first = g.exitMps
  let ml = g.drops[0].vol * ML_PER_UNIT
  while (g.spent < TANK && g.ticks < 120 * 60) {
    const before = g.parcels
    g.step()
    if (g.parcels > before) ml += g.drops.at(-1).vol * ML_PER_UNIT
  }
  assert.ok(Math.abs(ml - 400) < 0.01, `${ml} mL`)
  assert.ok(g.ticks / 120 > 10 && g.ticks / 120 < 30, `${g.ticks / 120} s`)
  assert.ok(g.exitMps < first && first < 5)
  assert.ok(bladderPressure(0) > bladderPressure(TANK * 0.95))
})

test('a near miss at the rim slows a Reality Check stage down, never an arcade one', () => {
  for (const day of [dayFor(8), null]) {
    const g = new Game(8, false, null, { seed: 1, orderVersion: 2, day })
    g.splash({ x: 0, y: 0, vx: 1, vy: -1 }, { type: 'rim', nx: 1, ny: 0, t: 0 })
    assert.equal(g.slowmo, !!day)
  }
})

test('a win pays x1.75, records whole drops and counts toward the Reality Check title', () => {
  const win = (reality) => {
    const data = career()
    const g = new Game(8, false, null, { seed: 1, orderVersion: 2, day: reality ? dayFor(8) : null })
    Object.assign(g, { hits: 130.6, spent: 140, time: 20, began: 1 })
    data.run.round = 8
    return { data, out: recordWin(data, g) }
  }
  const a = win(true),
    b = win(false)
  assert.ok(Math.abs(a.out.points / b.out.points - REALITY_BONUS) < 0.002)
  assert.equal(a.data.records[8].hits, 131)
  assert.equal(a.data.realityClears, 1)
  assert.equal(b.out.reality, null)
  assert.equal(career(JSON.parse(JSON.stringify(a.data))).realityClears, 1)
  assert.deepEqual([0, 4, 5, 14, 15, 29, 30, 99].map(realityTitle), [0, 0, 1, 1, 2, 2, 3, 3])
})

test('a saved run keeps the date it started with', () => {
  const data = career()
  assert.equal(data.run.day, dayKey())
  data.run.day = '2026-01-05'
  const saved = career(JSON.parse(JSON.stringify(data)))
  assert.equal(saved.run.day, '2026-01-05')
  retryRun(saved, new Game(0, false))
  assert.equal(saved.run.day, '2026-01-05')
  resetRun(saved)
  assert.equal(saved.run.day, dayKey())
  assert.equal(career({ run: { round: 3 } }).run.day, dayKey())
})

test('no UI text names the subject', () => {
  for (const file of ['i18n.js', 'share-i18n.js', 'index.html']) {
    const text = readFileSync(new URL('../src/' + file, import.meta.url), 'utf8')
    assert.doesNotMatch(text, /physic|f[ií]sic|物理/i, file)
  }
})
