// The two group scenes: how order version 4 deals them, what they say and when.
import test from 'node:test'
import assert from 'node:assert/strict'
import { levelAt, PLACES_ORDER, GROUPS_ORDER, ERAS_ORDER, ADAPTIVE_ORDER, SPECIAL_ORDER, TOTAL_LEVELS, BOSS_STAGES, RESTROOM_STAGES } from '../src/levels.js'
import { career } from '../src/ranking.js'
import { Game } from '../src/game.js'
import { VISIT, readTime } from '../src/character.js'
import { visitSchedule, eavesdrop, bossTremble, VISIT_BLOCK } from '../src/boss.js'
import { STEP, G, acceleration, launch, weatherOf } from '../src/physics.js'
import { SPACE_ROOMS } from '../src/places.js'
import { pose } from '../src/rig.js'
import { LANGS, t } from '../src/i18n.js'
import { sceneNames } from '../src/scenes.js'

const SEEDS = Array.from({ length: 150 }, (_, n) => Math.imul(n + 1, 2654435761) >>> 1)
const MENS = [...BOSS_STAGES, ...RESTROOM_STAGES].sort((a, b) => a - b)
const ENDLESS = TOTAL_LEVELS + 120

test('new runs use version 9 and saved runs preserve their order version', () => {
  assert.equal(career({}).run.orderVersion, ADAPTIVE_ORDER)
  for (const orderVersion of [1, 2, 3, 4, 5, 6, 7, SPECIAL_ORDER])
    assert.equal(career({ run: { orderVersion } }).run.orderVersion, orderVersion)
})

test('ice caves use freezing physics in the campaign and endless, including at launch', () => {
  for (const index of [3, 51]) {
    const { level } = new Game(index, true, null, { seed: 0, orderVersion: ERAS_ORDER })
    assert.equal(level.room, 14)
    assert.equal(level.weather, 'cold')
    assert.ok(weatherOf(level).speedScale < 1 && weatherOf(level).swayAmp > 0)
    assert.equal(launch(45, 80, 100, 0, level).ay, -G)
    assert.equal(acceleration({ vx: 0, vy: 0 }, level).ay, -G)
  }
})

test('frozen rooms stay wintry and low gravity is confined to space', () => {
  const frozen = new Set([6, 14, 24, 35, 39])
  const seen = new Set()
  for (const seed of SEEDS.slice(0, 20)) {
    for (let i = 0; i < ENDLESS; i++) {
      const l = levelAt(i, seed, 'en', ERAS_ORDER)
      if (l.boss) continue
      assert.equal(l.weather === 'lowgrav', SPACE_ROOMS.has(l.room), l.name)
      if (frozen.has(l.room)) {
        assert.ok(['cold', 'snow'].includes(l.weather), l.name)
        seen.add(l.room)
      }
      if (l.space) assert.equal(launch(45, 80, 100, 0, l).ay, -G * 0.55)
    }
  }
  assert.deepEqual(seen, frozen)
})

test('version 4 is version 3 with two group scenes and the office cast: who drops in changes, nothing else', () => {
  const plots = [0, 0]
  let endless = 0, devs = 0, flats = 0
  for (const seed of SEEDS) {
    const old = Array.from({ length: ENDLESS }, (_, i) => levelAt(i, seed, 'en', PLACES_ORDER))
    const stages = Array.from({ length: ENDLESS }, (_, i) => levelAt(i, seed, 'en', GROUPS_ORDER))
    stages.slice(0, TOTAL_LEVELS).forEach((l, i) => {
      // In the campaign, places, moods and targets are untouched.
      for (const key of ['room', 'mood', 'layout', 'toiletId', 'fixture'])
        assert.equal(l[key], old[i][key], `seed ${seed} stage ${i + 1}: ${key}`)
    })
    const men = stages.flatMap((l, i) => (l.boss ? [{ i, ...l.boss }] : []))
    men.forEach((s, k) => {
      const at = `seed ${seed} stage ${s.i + 1}`
      const prev = men[k - 1]
      if (s.group) {
        assert.equal(s.kind, 'visit', at)
        assert.equal(s.who, s.group === 'devs' ? 8 : 2, at)
        assert.ok(!prev?.group && !men[k + 1]?.group, at)
      }
      if (!prev) return
      assert.notEqual(s.who, prev.who, at)
      if (s.group === 'flatter') assert.ok(![2, 4].includes(prev.who) && ![2, 4].includes(men[k + 1]?.who), at)
      if (k > 1) assert.ok(!(s.kind && prev.kind && men[k - 2].kind), at)
    })
    const own = men.slice(0, MENS.length)
    assert.equal(own.filter((s) => s.kind === 'visit').length, 7, 'seed ' + seed)
    // Mr. Idead has one visit; the ideas man, the two who help and the sleep leader come once each.
    for (const who of [6, 11, 12, 13, 14]) assert.equal(own.filter((s) => s.who === who).length, 1, `seed ${seed}: ${who}`)
    assert.equal(own.filter((s) => s.who === 7).length, 1)
    assert.equal(own.filter((s) => s.group === 'devs').length, 1, 'seed ' + seed)
    assert.equal(own.filter((s) => s.group === 'flatter').length, 1, 'seed ' + seed)
    assert.ok(own.findIndex((s) => s.group) > own.findIndex((s) => s.kind), 'seed ' + seed)
    // The plot alternates: by seed, then from one telling to the next.
    const told = men.filter((s) => s.group === 'flatter').map((s) => s.plot)
    assert.equal(told[0], seed % 2)
    told.forEach((plot, n) => assert.equal(plot, (seed + n) % 2))
    plots[told[0]]++
    for (const s of men.slice(MENS.length)) {
      endless++
      if (s.group === 'devs') devs++
      if (s.group === 'flatter') flats++
    }
  }
  assert.ok(plots[0] && plots[1])
  assert.ok(devs / endless > 0.02 && devs / endless < 0.1, `devs ${devs}/${endless}`)
  assert.ok(flats / endless > 0.02 && flats / endless < 0.1, `flatterers ${flats}/${endless}`)
})

const words = (s) => s.split(/\s+/).filter(Boolean).length
const chars = (s) => [...s.replace(/\s/g, '')].length
const KEYS = ['greetDevs', 'devsAsk', 'devsMeet', 'devsReply', 'greetFlat', 'flatLeader', 'flatColleague', 'plotAsk',
  'plotNo', 'plotYes', 'plotOT', 'plotCalm', 'flatReply']
const run = (g, until, each = () => {}) => {
  while (g.time < until - STEP / 2 && !g.ended) {
    g.step()
    each()
  }
}

test('group lines: in every language, without repeats, short enough to read within the block', () => {
  for (const lang of LANGS)
    for (const key of KEYS) {
      const list = VISIT[lang][key]
      assert.ok(list?.length >= 3, `${lang}.${key}`)
      assert.equal(new Set(list).size, list.length, `${lang}.${key} has duplicates`)
      for (const line of list) {
        assert.ok({ zh: chars(line) <= 13, ja: chars(line) <= 18 }[lang] ?? words(line) <= 7, `${lang}.${key}: ${line}`)
        assert.ok(readTime(line, lang) <= VISIT_BLOCK, `${lang}.${key}: ${line}`)
      }
    }
})

for (const [name, seed, keys] of [
  ['devs', 145, ['devsAsk', 'devsMeet', 'devsMeet']],
  ['flatter', 145, ['flatLeader', 'flatColleague', 'plotAsk', 'plotYes', 'plotCalm']],
  ['flatter', 146, ['flatLeader', 'flatColleague', 'plotAsk', 'plotNo', 'plotOT']],
]) {
  test(`${name}, seed ${seed}: one line at a time, each readable, and the stream held for four seconds`, () => {
    const g = new Game(BOSS_STAGES[0], false, null, { seed, orderVersion: 2, visit: name })
    const [v, more] = visitSchedule(g.level.boss)
    assert.equal(more, undefined)
    assert.deepEqual(v.script.map((s) => s.key), keys)
    assert.equal(v.free - v.stop, VISIT_BLOCK)
    assert.ok(g.level.timeLimit >= v.gone + 4, 'the clock outlasts the scene')
    const heard = []
    let last, blocked = 0, from
    run(g, v.turn, () => {
      if (g.shotBlock) {
        blocked += STEP
        from ??= g.time
      }
      if (g.ask && g.ask !== last) {
        if (last) assert.ok(g.talk >= last.until - STEP, 'cut off: ' + last.text)
        heard.push(g.ask)
        last = g.ask
      }
    })
    assert.ok(Math.abs(from - v.stop) < 2 * STEP && Math.abs(blocked - VISIT_BLOCK) < 3 * STEP, `${from} ${blocked}`)
    assert.equal(heard.length, keys.length)
    heard.forEach((said, n) => {
      assert.ok(VISIT.en[keys[n]].includes(said.text), keys[n] + ': ' + said.text)
      assert.ok(said.until - said.started >= readTime(said.text, 'en') - STEP)
      assert.equal(!!said.chirp, keys[n].startsWith('flat'))
    })
    run(g, v.turn + 0.5)
    assert.ok(VISIT.en[name === 'devs' ? 'devsReply' : 'flatReply'].includes(g.speech.text), g.speech.text)
  })
}

test('he holds his breath for the developers and pricks up an ear for the flatterers', () => {
  const at = (name) => {
    const g = new Game(BOSS_STAGES[0], false, null, { seed: 1, orderVersion: 2, visit: name })
    const [v] = visitSchedule(g.level.boss)
    run(g, v.stop + 1)
    return { g, v }
  }
  const devs = at('devs')
  assert.equal(pose(devs.g, devs.g.time).holding, true)
  assert.ok(!eavesdrop(devs.g.level.boss, devs.g.time))
  assert.equal(devs.g.blockName, 'breathWait')
  // They go on staring: he may fire, trembling more than before they came.
  const worst = (from) => Math.max(...Array.from({ length: 60 }, (_, i) => Math.abs(bossTremble(devs.g.level, from + i * STEP))))
  assert.ok(worst(devs.v.free) > 1.2 && worst(devs.v.free) > worst(devs.v.gone - 0.5), `${worst(devs.v.free)}`)
  const flat = at('flatter')
  assert.ok(eavesdrop(flat.g.level.boss, flat.g.time).big)
  assert.equal(flat.g.blockName, 'eavesdropWait')
  for (const lang of LANGS)
    for (const key of ['breathWait', 'roleDevs', 'roleFlat']) assert.notEqual(t(lang, key), key)
})

test('a group stage fetches the picture of everyone in it', () => {
  for (const [name, men] of [['devs', ['man-8', 'man-9', 'man-10']], ['flatter', ['man-4', 'man-2']]]) {
    const g = new Game(BOSS_STAGES[0], false, null, { seed: 1, orderVersion: 2, visit: name })
    assert.deepEqual(sceneNames(g.level).filter((n) => n.startsWith('man-')), men)
  }
})
