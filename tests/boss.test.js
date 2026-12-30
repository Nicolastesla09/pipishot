import test from 'node:test'
import assert from 'node:assert/strict'
import { levelAt, TOTAL_LEVELS, BOSS_STAGES, RESTROOM_STAGES, BOSS_TIME_LIMIT } from '../src/levels.js'
import { STEP, TANK, ORIGIN, REAL_M, dimsOf, fly, launch, predict, effectiveShot, bowlScale } from '../src/physics.js'
import { URINALS, BOSS_LAYOUTS, ENDLESS_HOLE, scene, porcelain } from '../src/urinal.js'
import { bossTremble, bossSchedule, TREMBLE_CALM, TREMBLE_WATCHED } from '../src/boss.js'
import { CHATTER } from '../src/character.js'
import { createPicker } from '../src/picker.js'
import { UI as STRINGS, LANGS, t } from '../src/i18n.js'
import { Game } from '../src/game.js'
import { play } from './bot.js'
import { hitWindow } from './window.js'

const stage = (i, seed = 1) => levelAt(i, seed, 'en', 2)
const bosses = (seed = 1) => BOSS_STAGES.map((i) => stage(i, seed))
const endless = (seed, count) => {
  const found = []
  for (let i = TOTAL_LEVELS; found.length < count; i++) if (stage(i, seed).boss) found.push(i)
  return found
}

test('each boss stage is a life-size men\'s room with its own urinal; endless bosses go round them', () => {
  const list = bosses()
  assert.deepEqual(list.map((l) => l.urinal), URINALS.map((u) => u.id))
  assert.equal(new Set(list.map((l) => l.urinal)).size, 7)
  assert.deepEqual(endless(1, 8).map((i) => stage(i).urinal), [...URINALS, URINALS[0]].map((u) => u.id))
  for (const [n, l] of list.entries()) {
    assert.ok(l.reality)
    assert.equal(l.timeLimit, 25)
    assert.equal(BOSS_TIME_LIMIT, 25)
    assert.ok(!l.bumpers && !l.wall && !l.rope && !l.move && !l.lift && !l.wind && l.weather === 'calm')
    const distance = (l.x - ORIGIN.x) * REAL_M
    assert.ok(distance >= 0.4 && distance <= 1.5, `boss ${n + 1}: ${distance}`)
    assert.ok(Math.abs(distance - l.distance) < 1e-9)
    assert.equal(l.drain, BOSS_LAYOUTS[n][1])
    const u = URINALS[n]
    assert.ok(u.lip <= 0.7 && u.drainY <= u.lip && u.drainY > 0.05, u.id)
    // Door in the middle, the boss's urinal at the mirror of the stickman's, behind his back.
    const room = scene(l, ORIGIN.x, REAL_M)
    assert.ok(room.wallLeft < room.bossDrain && room.bossDrain < room.door && room.door < ORIGIN.x && ORIGIN.x < l.x && l.x < room.wallRight)
    assert.ok(Math.abs(room.door - room.wallLeft - (room.wallRight - room.door)) < 1e-9)
  }
  assert.ok(Math.abs(dimsOf(list[0]).drain * 2 * REAL_M - list[0].drain) < 1e-9)
})

test('the visits between bosses borrow a later urinal at its own distance, with the last boss\'s hole', () => {
  for (const seed of [1, 7, 99]) {
    RESTROOM_STAGES.forEach((index, k) => {
      const l = stage(index, seed)
      const n = (k + 3) % 7
      assert.ok(l.reality && l.boss && l.timeLimit === BOSS_TIME_LIMIT && l.weather === 'calm')
      assert.equal(l.urinal, URINALS[n].id)
      assert.equal(l.distance, BOSS_LAYOUTS[n][0])
      assert.equal(l.drain, BOSS_LAYOUTS[k][1])
    })
  }
})

test('the holes tighten from the first boss to the last, and the first is the forgiving one', () => {
  const holes = bosses().map((l) => l.drain)
  holes.slice(1).forEach((h, i) => assert.ok(h < holes[i]))
  assert.ok(holes[0] <= 0.1 && holes.at(-1) >= 0.05)
  assert.equal(stage(endless(1, 1)[0]).drain, ENDLESS_HOLE)
  const windows = bosses().map((l) => hitWindow(l))
  assert.ok(windows[0] > windows[6] && windows.every((w) => w >= 100), windows.join(' '))
})

test('only what falls through the drain hole counts', () => {
  for (const l of bosses()) {
    const dims = dimsOf(l)
    const drop = (offset) => {
      const d = launch(45, 50, 100, 0, l, 0)
      Object.assign(d, { x: l.x + offset * (l.scale || 1), y: dims.floor + 0.05, vx: 0, vy: -0.5 })
      for (let i = 0; i < 400; i++) {
        const hit = fly(d, l, i * STEP)
        if (hit) return hit.type
      }
    }
    for (const k of [0, -0.8, 0.8]) assert.equal(drop(k * dims.drain), 'water', `${l.urinal} at ${k}`)
    for (const k of [-1.6, 1.6]) assert.notEqual(drop(k * dims.drain), 'water', `${l.urinal} at ${k}`)
    // What is drawn leaves exactly that gap.
    const [under, back] = porcelain(l.urinal, l.drain / 2)
    assert.equal(under.at(-1)[0], -l.drain / 2)
    assert.equal(back[0][0], l.drain / 2)
  }
})

// Fire for the whole stage, choosing the aim each tenth of a second with `aim`.
function spray(index, aim, scale = 1) {
  const g = new Game(index, false, null, { seed: 1, orderVersion: 2, bottles: 0 })
  g.aspect = 1
  g.level.scale = scale
  for (let frame = 0; frame < (BOSS_TIME_LIMIT + 5) / STEP && !g.ended; frame++) {
    if (frame % 12 === 0 && g.spent < TANK) {
      const shot = aim(g, frame)
      if (shot) {
        ;[g.angle, g.power] = shot
        if (!g.firing) g.tap(true)
      } else g.tap(false)
    }
    g.step()
  }
  return g
}

// Compensate the portrait camera on both the urinal and the drain.
const PHONE = bowlScale(2)

test('sweeping the bowl never reaches the goal', () => {
  for (const scale of [1, PHONE]) {
    for (const index of [...BOSS_STAGES, ...RESTROOM_STAGES]) {
      for (const angle of [15, 35, 55]) {
        // Power run up and down over everything that lands anywhere about the urinal.
        const g = spray(index, (game, frame) => [angle, 20 + Math.abs(((frame / 12) % 100) - 50)], scale)
        assert.ok(g.accuracy < g.level.goals[0] / 2, `stage ${index + 1} angle ${angle} scale ${scale}: ${g.accuracy}%`)
      }
    }
  }
})

test('every boss can be beaten on a tall phone too', () => {
  for (const index of [...BOSS_STAGES, ...RESTROOM_STAGES]) {
    const g = new Game(index, false, null, { seed: 1, orderVersion: 2, bottles: 0 })
    g.level.scale = PHONE
    play(g)
    assert.ok(g.rating >= 1, `stage ${index + 1}: ${g.accuracy}% vs ${g.level.goals[0]}%`)
  }
})

test('a stream held all round the hole, never through it, counts almost nothing', () => {
  for (const index of [BOSS_STAGES[0], BOSS_STAGES[3], BOSS_STAGES[6]]) {
    const near = []
    const level = stage(index)
    for (let power = 10; power <= 100; power++) {
      const f = predict(level, 5, 35, power, 70)
      const off = Math.abs(f.path.at(-1).x - level.x) / (level.scale || 1)
      const half = dimsOf(level).drain
      if (f.type !== 'water' && off > half && off < half + 0.12) near.push(power)
    }
    assert.ok(near.length > 1, `stage ${index + 1}`)
    const g = spray(index, (game, frame) => [35, near[Math.floor(frame / 12) % near.length]])
    assert.ok(g.accuracy < 25, `stage ${index + 1}: ${g.accuracy}%`)
  }
})

test('a miss close to the hole is marked there', () => {
  const g = new Game(BOSS_STAGES[0], false)
  const dims = dimsOf(g.level)
  g.nearHole({ x: g.level.x + (dims.drain + 0.02) * g.level.scale, y: dims.floor })
  assert.equal(g.soClose.x, g.level.x)
  assert.equal(g.soClose.y, dims.floor)
  g.soClose = null
  g.nearHole({ x: g.level.x + 0.5, y: dims.floor })
  assert.equal(g.soClose, null)
})

test('nerves shake the aim the same way every time, more while he looks, and the preview knows', () => {
  const level = stage(BOSS_STAGES[1])
  let calm = 0,
    watched = 0
  const turns = bossSchedule(level.boss)
  for (let time = 0; time < BOSS_TIME_LIMIT; time += STEP) {
    const a = bossTremble(level, time)
    assert.equal(a, bossTremble({ ...level }, time))
    if (turns.some(([from, to]) => time >= from && time < to)) watched = Math.max(watched, Math.abs(a))
    else if (turns.every(([from, to]) => time < from - 1 || time > to + 1)) calm = Math.max(calm, Math.abs(a))
  }
  assert.ok(calm > 0 && calm <= TREMBLE_CALM && watched > TREMBLE_CALM && watched <= TREMBLE_WATCHED, `${calm} ${watched}`)
  assert.notEqual(bossTremble(level, 1.234), bossTremble({ ...level, tremble: level.tremble + 1 }, 1.234))
  const steady = { ...level, tremble: undefined }
  assert.equal(bossTremble(steady, 1.234), 0)
  assert.ok(Math.abs(effectiveShot(30, 50, 100, level, 1.234).angle - effectiveShot(30, 50, 100, steady, 1.234).angle - bossTremble(level, 1.234)) < 1e-9)

  const g = new Game(BOSS_STAGES[1], false, null, { seed: 1, orderVersion: 2 })
  for (let i = 0; i < 250; i++) g.step()
  g.angle = 30
  g.power = 50
  const preview = predict(g.level, g.time, 30, 50, g.stamina, undefined, g.activeSwayScale, g.activeSpeedBuff)
  const same = launch(30, 50, g.stamina, 0, g.level, g.time, g.activeSwayScale, g.activeSpeedBuff)
  assert.deepEqual(preview.path[0], { x: same.x, y: same.y })
  for (let i = 0, time = g.time; i < 3; i++, time += STEP) fly(same, g.level, time)
  assert.deepEqual(preview.path[1], { x: same.x, y: same.y })
  g.tap(true)
  const spread = 0.35
  const live = launch(30, 50, g.drops[0].pressure ?? 100, spread, g.level, g.time, g.activeSwayScale, g.activeSpeedBuff)
  assert.ok(Math.abs(Math.atan2(g.drops[0].vy, g.drops[0].vx) - Math.atan2(live.vy, live.vx)) < 1e-9)
})

test('campaign and endless boss clocks end at exactly 15 seconds', () => {
  for (const index of [BOSS_STAGES[0], ...endless(1, 1)]) {
    const g = new Game(index, false, null, { seed: 1, orderVersion: 2 })
    assert.equal(g.timeLeft, 15)
    for (let i = 0; i < 15 / STEP - 1; i++) g.step()
    assert.equal(g.timeUp, false)
    g.step()
    assert.equal(g.timeUp, true)
  }
})

test('the boss asks every question once before any comes round again, in every language', () => {
  for (const lang of LANGS) {
    const all = CHATTER[lang].bossAsk
    assert.ok(all.length >= 20 && new Set(all).size === all.length, `${lang}: ${all.length}`)
    let seed = 9
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647
    const pick = createPicker(() => null)
    const round = () => new Set(all.map(() => pick(lang, all, random)))
    assert.equal(round().size, all.length)
    assert.equal(round().size, all.length)
  }
  const g = new Game(BOSS_STAGES[0], false, null, { lang: 'es' })
  while (!g.bossState.looking) g.step()
  g.step()
  assert.ok(CHATTER.es.bossAsk.includes(g.ask.text))
  assert.ok(g.ask.until > g.time)
})

test('the new words exist in every language and never say physics', () => {
  const keys = ['bossProTitle', 'bossProMode', 'soClose', 'bossNote']
  for (const lang of LANGS) {
    for (const key of keys) {
      assert.ok(STRINGS[lang][key], `${lang}.${key}`)
      assert.equal(t(lang, key), STRINGS[lang][key])
    }
    assert.match(t(lang, 'bossNote'), /15/, lang)
    const words = [...keys.map((k) => STRINGS[lang][k]), ...CHATTER[lang].bossAsk].join(' ')
    assert.doesNotMatch(words, /physic|física|fisica|物理/i)
  }
})

test('every urinal can be beaten by the bot, shaking and against the clock', () => {
  // The seven campaign bosses are covered in physics.test.js; here, each urinal at the endless hole size.
  for (const index of endless(1, 7)) {
    const g = new Game(index, false, null, { seed: 1, orderVersion: 2, bottles: 0 })
    play(g)
    assert.ok(g.rating >= 1 && g.time <= BOSS_TIME_LIMIT + 3, `${g.level.urinal}: ${g.accuracy}% vs ${g.level.goals[0]}%`)
  }
})
