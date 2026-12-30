// Order version 6: version 5 with office places in six of the men's-room stages, gossip and the snake boss.
import test from 'node:test'
import assert from 'node:assert/strict'
import { levelAt, openingDeal, STAFF_ORDER, MOTION_ORDER, ADAPTIVE_ORDER, OFFICE_ORDER, ERAS_ORDER, TOTAL_LEVELS, BOSS_STAGES, RESTROOM_STAGES } from '../src/levels.js'
import { WILD_FIRST, MOTION_SLOTS } from '../src/wild.js'
import { OFFICE_PLACES, SNAKE, GOSSIPS, SNAKE_PHASES, HEAR_WARN, HEAR_TIME, snakeState, snakeAt, hearMoments,
  overhear, officeSway, company } from '../src/office.js'
import { haunts } from '../src/haunt.js'
import { OFFICE_AIRS, roomMoods } from '../src/places.js'
import { predict, launch, fly, effectiveShot, STEP, WIDTH } from '../src/physics.js'
import { levelFixture } from '../src/fixtures.js'
import { pose } from '../src/rig.js'
import { IDEAD } from '../src/boss.js'
import { OFFICE_LINES } from '../src/officelines.js'
import { ROOM_NAMES, LANGS } from '../src/i18n.js'
import { sceneNames } from '../src/scenes.js'
import { toiletPool } from '../src/toilets.js'
import { roomsFor, encode, decode, DEFAULT } from '../src/custom.js'
import { career } from '../src/ranking.js'
import { Game } from '../src/game.js'
import { Player, copyTape } from '../src/replay.js'
import { play, solve } from './bot.js'
import { gossipLayout, gossipSpots } from '../src/officeart.js'

const SEEDS = Array.from({ length: 300 }, (_, n) => Math.imul(n + 1, 2654435761) >>> 1)
const MENS = [...BOSS_STAGES, ...RESTROOM_STAGES].sort((a, b) => a - b)
const stages = (seed, version = OFFICE_ORDER) => Array.from({ length: TOTAL_LEVELS }, (_, i) => levelAt(i, seed, 'en', version))
const office = (index, seed, opts = {}) => new Game(index, false, null, { seed, orderVersion: OFFICE_ORDER, ...opts })
const firstOffice = (seed, snake = false) => stages(seed).findIndex((l) => l.gossip && !!l.snake === snake)
const until = (g, time) => { while (g.time < time && !g.ended) g.step() }

test('version 6 deals six office places in men\'s-room stages, one of them early', () => {
  assert.equal(career({}).run.orderVersion, STAFF_ORDER)
  const met = new Set()
  for (const seed of SEEDS) {
    const levels = stages(seed)
    const at = levels.flatMap((l, i) => (l.gossip ? [i] : []))
    assert.equal(at.length, 6, 'seed ' + seed)
    assert.equal(new Set(at.map((i) => levels[i].room)).size, 6, 'seed ' + seed)
    assert.ok(at.some((i) => i >= 1 && i <= 6), 'seed ' + seed)
    assert.ok(at.every((i) => MENS.includes(i) && i !== MENS[0]), 'seed ' + seed)
    for (const i of at) {
      const l = levels[i]
      met.add(l.room)
      assert.ok(OFFICE_PLACES.includes(l.room) && !l.boss && !l.fixture && !l.dog && !l.pest, `${seed}:${i}`)
      assert.ok(OFFICE_AIRS.includes(l.weather) && roomMoods(l.room).includes(l.mood), `${seed}:${i}`)
      assert.ok(toiletPool(l.room).includes(l.toiletId), `${seed}:${i}`)
      assert.ok([2, 3].includes(l.gossip.who.length) && l.gossip.who.every((w) => GOSSIPS.includes(w)), `${seed}:${i}`)
    }
    const men = MENS.flatMap((i) => (levels[i].boss ? [{ i, ...levels[i].boss }] : []))
    assert.equal(men.length, 8, 'seed ' + seed)
    assert.equal(men[0].i, MENS[0])
    assert.equal(men.filter((d) => d.group).length, 2)
    assert.equal(men.filter((d) => d.who === IDEAD).length, 1)
    assert.ok(men.find((d) => d.who === IDEAD).i <= 16)
    let run = 0
    men.forEach((d, k) => {
      run = d.kind ? run + 1 : 0
      assert.ok(run <= 3, 'seed ' + seed)
      if (k) assert.notEqual(d.who, men[k - 1].who, 'seed ' + seed)
    })
    const inOffice = levels.filter((l) => l.snake).length
    const visits = men.filter((d) => d.who === SNAKE).length
    assert.equal(inOffice, 1, 'seed ' + seed)
    assert.ok(visits >= 1 && visits <= 2, 'seed ' + seed)
  }
  assert.equal(met.size, OFFICE_PLACES.length)
})

test('older versions have no office place, gossip or snake', () => {
  for (const seed of SEEDS.slice(0, 40))
    for (let version = 1; version <= ERAS_ORDER; version++)
      for (const l of stages(seed, version))
        assert.ok(!l.gossip && !l.snake && !OFFICE_PLACES.includes(l.room) && l.boss?.who !== SNAKE)
  // What a new run is told it will see is what it is dealt.
  for (const i of [1, 3, 4])
    assert.equal(openingDeal(145).places[i], 'r' + levelAt(i, 145, 'en', ADAPTIVE_ORDER).room)
})

test('the places have six names and can be built, and the pictures are asked for', () => {
  for (const lang of LANGS) assert.equal(ROOM_NAMES[lang].length, WILD_FIRST + MOTION_SLOTS.length, lang)
  for (const room of OFFICE_PLACES) {
    assert.ok(roomsFor(DEFAULT.weather).includes(room) || roomsFor('calm').includes(room), `room ${room}`)
  }
  const i = firstOffice(2, true)
  const names = sceneNames(levelAt(i, 2, 'en', OFFICE_ORDER))
  assert.ok(names.includes('man-15') && names.includes('snake-peek'), String(names))
})

test('every line is there in the six languages, and the snake hisses', () => {
  const count = { gossipPlain: 14, gossipTold: 14, gossipFlatter: 14, gossipWait: 14, gossipSnake: 14,
    gossipReply: 8, greetSnake: 4, snakeAsk: 16, snakeBye: 10, snakeReply: 12 }
  for (const lang of LANGS)
    for (const [key, n] of Object.entries(count)) {
      const pool = OFFICE_LINES[lang][key]
      assert.equal(new Set(pool).size, n, `${lang}.${key}`)
    }
  const hiss = { en: /sss/i, es: /sss|zzz|ss/i, zh: /嘶/, ja: /シャー/, pt: /sss|cc|ss/i, id: /sss/i }
  for (const lang of LANGS) for (const line of OFFICE_LINES[lang].snakeAsk) assert.match(line, hiss[lang], lang)
})

test('what they whisper follows how he does, and they fall silent while the snake is in', () => {
  const g = office(firstOffice(2), 2)
  assert.equal(g.gossipKind, 'gossipPlain')
  g.missRun = 16
  assert.equal(g.gossipKind, 'gossipTold')
  g.missRun = 0
  g.cleanHits = 24
  assert.equal(g.gossipKind, 'gossipFlatter')
  g.cleanHits = 0
  g.time = 7
  assert.equal(g.gossipKind, 'gossipWait')

  // A turn in his fortunes is remarked on as soon as the last line has been read.
  const turn = office(firstOffice(2), 2)
  until(turn, 2)
  turn.cleanHits = 24
  until(turn, 3.3)
  assert.ok(OFFICE_LINES.en.gossipFlatter.includes(turn.whisper.text), turn.whisper.text)

  const s = office(firstOffice(3, true), 3)
  const from = snakeAt(s.level.snake)
  const to = from + SNAKE_PHASES.reduce((a, [, t]) => a + t, 0)
  until(s, from - 0.1)
  assert.ok(s.whisper)
  until(s, from + 0.1)
  assert.equal(s.whisper, null)
  until(s, to - 0.1)
  assert.equal(s.whisper, null)
  until(s, to + 0.1)
  assert.ok(OFFICE_LINES.en.gossipSnake.includes(s.whisper.text), s.whisper?.text)
})

test('one speaks at a time: his remark waits for theirs, and the snake has his own line', () => {
  const g = office(firstOffice(2), 2)
  while (!g.othersSpeak && g.time < 20) g.step()
  assert.ok(g.othersSpeak && !g.talking)
  g.later = null
  assert.equal(g.say('gossipReply', { priority: 3 }), false)
  assert.equal(g.later.category, 'gossipReply')
  while (g.othersSpeak) g.step()
  g.step()
  assert.ok(OFFICE_LINES.en.gossipReply.includes(g.speech.text), g.speech.text)

  const s = office(firstOffice(3, true), 3)
  const look = snakeAt(s.level.snake) + SNAKE_PHASES[0][1] + SNAKE_PHASES[1][1]
  until(s, look + 0.1)
  assert.ok(OFFICE_LINES.en.snakeAsk.includes(s.snakeLine.text))
  assert.ok(!s.talking)
})

test('they stand in the widest open floor before the bowl, two if three do not fit, else behind him', () => {
  const [x, tall] = [75, 85]
  const open = gossipSpots(x, tall, 3, [[260, 320]], 360)
  assert.equal(open.length, 3)
  assert.ok(open[0] > x && open.at(-1) < 260, String(open))
  // A wall in the way: they take the wider side of it.
  const beyond = gossipSpots(x, tall, 2, [[300, 340], [120, 150]], 360)
  assert.ok(beyond[0] > 150 && beyond[1] < 300, String(beyond))
  assert.equal(gossipSpots(x, tall, 3, [[160, 340]], 360).length, 2)
  const behind = gossipSpots(x, tall, 3, [[100, 340]], 360)
  assert.ok(behind.length === 2 && behind[0] >= 0.13 * tall && behind[1] < x - 0.34 * tall, String(behind))
})

const officeMetrics = (w, ground) => {
  const sx = w / (WIDTH + 1.86)
  const u = 1.58 * sx
  return { w, sx, u, X: (x) => w / 2 + (x - WIDTH / 2) * sx, Y: (y) => ground - y * u }
}

test('office coworkers read as adults a step behind the player on narrow screens', () => {
  const g = new Game(1, false, null, { seed: 3, orderVersion: MOTION_ORDER, place: 72 })
  const p = pose(g, 0, false)
  for (const width of [320, 360]) {
    const m = officeMetrics(width, 430)
    const { h, at, floor } = gossipLayout(m, { ...g.level, scale: m.u / m.sx })
    const standing = (36 * p.headScale - p.head[1]) * m.u / 100
    assert.ok(h >= 0.85 * standing && h <= 0.89 * standing)
    assert.ok(m.Y(0) - floor >= 0.12 * standing && m.Y(0) - floor <= 0.14 * standing)
    assert.equal(at.length, 3)
    assert.ok(at.every((x, i) => x > 0 && x < width && (!i || x - at[i - 1] >= 0.45 * h)))
  }
})

test('gossip leaves room for a wide fixture at the leftmost point of its shifted sweep', () => {
  const m = officeMetrics(320, 430)
  const level = { x: 7.9, scale: m.u / m.sx, fixture: 'cauldron', move: 0.4, gossip: { who: [2, 4, 8] } }
  const unshifted = gossipLayout(m, level).at
  level.xShift = -0.2
  const { h, at, x } = gossipLayout(m, level)
  const { x0 } = levelFixture(level).sprite
  const fixtureLeft = m.X(level.x + level.xShift - level.move + x0 * level.scale)
  assert.equal(at.length, 2)
  assert.ok(at[0] - 0.25 * h > x)
  assert.ok(at[1] < unshifted[1])
  assert.ok(at[1] + 0.25 * h <= fixtureLeft)
})

test('coworkers on the left stay clear of the player and the screen edge', () => {
  for (const width of [320, 360]) {
    const m = officeMetrics(width, 430)
    const level = { x: 8.9, scale: m.u / m.sx, fixture: 'eggurinal', wall: [6, 2.1], gossip: { who: [10, 8] } }
    const { h, at, x } = gossipLayout(m, level)
    assert.equal(at.length, 2)
    assert.ok(at[0] >= 0.16 * h)
    assert.ok(at[1] + 0.14 * h < x - 0.42 * h)
  }
})

test('the snake comes in five moves', () => {
  const level = { snake: { seed: 9 } }
  const from = snakeAt(level.snake)
  assert.equal(snakeState(level, from - 0.01), null)
  let time = from
  for (const [phase, length] of SNAKE_PHASES) {
    assert.equal(snakeState(level, time + 0.01).phase, phase)
    assert.equal(snakeState(level, time + length - 0.01).phase, phase)
    time += length
  }
  assert.equal(snakeState(level, time + 0.01), null)
})

test('the sway is only while he overhears or the hood is open, and no stronger than a visit\'s nerves', () => {
  for (const seed of SEEDS.slice(0, 40)) {
    const level = levelAt(firstOffice(seed, seed % 2 === 0), seed, 'en', OFFICE_ORDER)
    const moments = hearMoments(level)
    assert.ok(moments.length >= 2 && moments.length <= 3)
    let most = 0
    for (let time = 0; time < 45; time += STEP) {
      const sway = officeSway(level, time)
      const on = overhear(level, time)?.phase === 'hear' || snakeState(level, time)?.phase === 'hood'
      if (!on) assert.equal(sway, 0, `${seed} at ${time}`)
      most = Math.max(most, Math.abs(sway))
    }
    assert.ok(most > 0.5 && most <= 2.7, `${seed}: ${most}`)
    assert.ok(overhear(level, moments[0] + HEAR_WARN / 2).phase === 'warn')
    assert.ok(overhear(level, moments[0] + HEAR_WARN + HEAR_TIME / 2).phase === 'hear')
  }
})

test('preview, live stream and replay agree while he overhears', () => {
  const i = firstOffice(2)
  const g = office(i, 2)
  g.motion = false
  const moment = hearMoments(g.level)[0]
  until(g, moment + 1)
  assert.ok(officeSway(g.level, g.time) !== 0)
  const [angle, power] = [50, 66]
  g.angle = angle
  g.power = power
  const preview = predict(g.level, g.time, angle, power, g.stamina, undefined, g.activeSwayScale, g.activeSpeedBuff)
  const same = launch(angle, power, g.stamina, 0, g.level, g.time, g.activeSwayScale, g.activeSpeedBuff)
  assert.deepEqual(preview.path[0], { x: same.x, y: same.y })
  for (let k = 0, time = g.time; k < 3; k++, time += STEP) fly(same, g.level, time)
  assert.deepEqual(preview.path[1], { x: same.x, y: same.y })
  const calm = { ...g.level, gossip: undefined }
  assert.notEqual(effectiveShot(angle, power, 100, g.level, g.time).angle, effectiveShot(angle, power, 100, calm, g.time).angle)

  for (const snake of [false, true]) {
    const live = play(office(firstOffice(2, snake), 2))
    const again = new Player(copyTape(live.tape))
    while (again.game.steps < live.steps) again.step()
    for (const key of ['spent', 'hits', 'time', 'ended']) assert.equal(again.game[key], live[key], key)
    assert.deepEqual(again.game.drops, live.drops)
    assert.deepEqual(again.game.whisper, live.whisper)
  }
})

test('#room and #snake put an arcade stage in an office place', () => {
  const g = new Game(1, false, null, { seed: 3, orderVersion: OFFICE_ORDER, place: 75, snake: true })
  assert.equal(g.level.room, 75)
  assert.ok(g.level.gossip && g.level.snake)
  // With the air an office would have.
  for (let round = 0; round < 40; round++) {
    const l = new Game(round, false, null, { seed: 3, orderVersion: OFFICE_ORDER, place: 70 }).level
    if (!l.boss) assert.ok(OFFICE_AIRS.includes(l.weather) && l.mood !== 'sad', `stage ${round + 1}: ${l.weather} ${l.mood}`)
  }
})

test('the bot clears every office stage and snake visit on what it is dealt', () => {
  for (const seed of [2, 19, 77, 145])
    for (const [i, level] of stages(seed).entries()) {
      if (!level.gossip && level.boss?.who !== SNAKE) continue
      const g = solve(i, seed, OFFICE_ORDER)
      assert.ok(g.ended && g.rating >= 1, `seed ${seed} stage ${i + 1}: ${g.accuracy}% vs ${g.level.goals[0]}%`)
    }
})

test('in a horror stage the colleagues have gone home, and the snake keeps the ghosts away', () => {
  const at = firstOffice(2)
  const g = office(at, 2, { lang: 'en' })
  g.level.mood = 'horror'
  until(g, 10)
  assert.equal(g.whisper ?? null, null)
  assert.equal(company(g.level), undefined)
  assert.ok(company({ ...g.level, mood: 'comic' }))
  assert.ok(haunts(g.level) && !haunts({ ...g.level, snake: { seed: 1 } }))
})
