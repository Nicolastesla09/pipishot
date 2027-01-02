import test from 'node:test'
import assert from 'node:assert/strict'
import { statSync, existsSync } from 'node:fs'
import { ACTS, JUMPERS, PLAIN, PICTURES, actOf, picturesOf, hauntAt, schedule, omensAt, dimOf, dealCast, readScares, meet,
  countStage, standIn, forcedCast, haunts, actNear, shadowGone } from '../src/haunt.js'
import { Game } from '../src/game.js'
import { Player, copyTape, busy } from '../src/replay.js'
import { SCARE_FILES, ACT_SOUNDS, CUES } from '../src/audio.js'
import { SCARE_LINES } from '../src/scare-lines.js'
import { career } from '../src/ranking.js'

const horror = { mood: 'horror', x: 6.4, room: 7 }
const seeded = (s) => () => ((s = (Math.imul(1664525, s) + 1013904223) | 0) >>> 0) / 4294967296
const EVERY = [...ACTS, 'smile', 'hands+']
// Each moment of a cast's stage.
function* frames(cast, motion = true, step = 1 / 60, level = horror) {
  const end = schedule(level, cast, motion).acts.at(-1).end + 1
  for (let t = 0; t < end; t += step) yield [t, hauntAt(level, t, motion, cast)]
}
const phases = (cast, motion) => {
  const out = []
  for (const [, h] of frames(cast, motion)) if (h && out.at(-1) !== h.phase) out.push(h.phase)
  return out
}

test('every act has a script, its pictures and its sounds', () => {
  assert.equal(ACTS.length, 12)
  for (const entry of EVERY) {
    assert.ok(phases(['@', entry]).length, entry)
    assert.equal(schedule(horror, ['@', entry]).acts[0].from, 3, entry)
    for (const name of picturesOf(entry)) assert.ok(existsSync(new URL('../art/scenes/' + name + '.webp', import.meta.url)), name)
  }
  for (const act of PLAIN) assert.equal(PICTURES[act], undefined)
  for (const name of Object.values(CUES)) assert.ok(SCARE_FILES[name], name)
  for (const [cue, name] of Object.entries(CUES)) assert.ok(ACT_SOUNDS[cue.split('.')[0]].includes(name), cue)
  for (const path of Object.values(SCARE_FILES)) assert.ok(statSync(new URL('../art/' + path, import.meta.url)).size < 30 * 1024, path)
  const lines = Object.values(SCARE_LINES)
  assert.equal(lines.length, 3)
  for (const list of lines) assert.equal(new Set(list).size, 14)
  assert.equal(forcedCast('nothing'), undefined)
  assert.deepEqual(forcedCast('arm'), ['@', 'hands+'])
})

test('a stage has its acts at uneven moments, with quiet between', () => {
  const gaps = new Set()
  for (let i = 0; i < 300; i++) {
    const cast = dealCast('', seeded(i + 1))
    assert.ok(cast.length === 2 || cast.length === 3)
    const { acts, omens } = schedule({ mood: 'horror', x: i / 7, room: i % 40 }, cast)
    assert.ok(acts[0].from >= 5 && acts[0].from <= 11, String(acts[0].from))
    for (const [k, a] of acts.entries()) {
      if (!k) continue
      const gap = a.from - acts[k - 1].end
      assert.ok(gap >= 7 - 1e-9 && gap <= 16 + 1e-9, String(gap))
      if (cast[k].endsWith('!')) assert.ok(gap >= 13 - 1e-9)
      gaps.add(Math.round(gap))
    }
    // One omen at a time, and none over an act.
    for (const o of omens) assert.ok(acts.every((a) => o.start + o.length <= a.from || o.start >= a.end), o.omen)
  }
  assert.ok(gaps.size > 4)
  assert.equal(omensAt(horror, 100, true, undefined).length, 0)
})

test('every act is met once before any comes again', () => {
  for (let player = 0; player < 60; player++) {
    const rand = seeded(player * 77 + 5)
    let saved = ''
    const met = []
    for (let stage = 0; stage < 80; stage++) {
      const cast = dealCast(saved, rand)
      saved = countStage(saved)
      for (const entry of cast) {
        saved = meet(saved, entry)
        if (actOf(entry) !== 'smile') met.push(actOf(entry))
      }
    }
    for (let i = 0; i + ACTS.length <= met.length; i += ACTS.length)
      assert.equal(new Set(met.slice(i, i + ACTS.length)).size, ACTS.length, 'player ' + player + ' round ' + i / ACTS.length)
  }
})

test('an act that was dealt but never played is dealt again first', () => {
  let saved = ''
  for (const act of ACTS.filter((a) => a !== 'door')) saved = meet(saved, act)
  for (let i = 0; i < 40; i++) assert.ok(dealCast(saved, seeded(i + 1)).some((entry) => actOf(entry) === 'door'))
})

test('at most one jump a stage, about one stage in three has none, and the smile is rare', () => {
  const rand = seeded(9)
  let saved = '', none = 0, smiles = 0
  const N = 6000
  for (let i = 0; i < N; i++) {
    const cast = dealCast(saved, rand)
    if (i < 2) assert.ok(!cast.includes('smile'))
    saved = countStage(saved)
    for (const entry of cast) saved = meet(saved, entry)
    const jumps = cast.filter((entry) => entry.endsWith('!'))
    assert.ok(jumps.length <= 1)
    assert.ok(jumps.every((entry) => JUMPERS.includes(actOf(entry))))
    if (cast.includes('woman')) assert.fail('woman always jumps')
    none += !jumps.length
    smiles += cast.includes('smile')
    let seen = 0
    if (i % 50) continue
    let last = null
    for (const [, h] of frames(cast)) {
      if (h?.phase === 'lunge' && last !== h.start) seen++
      if (h) last = h.start
    }
    assert.equal(seen, jumps.length)
  }
  assert.ok(none / N > 0.25 && none / N < 0.42, String(none / N))
  assert.ok(smiles > N / 80 && smiles < N / 25, String(smiles))
})

test('the light falls or returns at most three times in any second', () => {
  for (const entry of EVERY)
    for (const jump of entry.endsWith('+') ? [''] : ['', '!']) {
      for (const motion of [true, false]) {
        const turns = []
        let before = 0,
          way = 0,
          mark = 0
        for (const [t, h] of frames(['@', entry + jump], motion, 1 / 240)) {
          // A jump draws its own dark over the dip: one fall, one cut, one return.
          const dim = h?.phase === 'lunge' ? before : dimOf(h, motion)
          assert.ok(dim >= 0 && dim <= (motion ? 0.93 : 0.7), entry)
          const now = Math.sign(dim - before)
          if (now && now !== way && Math.abs(dim - mark) > 0.08) {
            turns.push(t)
            way = now
          }
          if (now === way) mark = dim
          before = dim
        }
        turns.forEach((t, i) => assert.ok(!(turns[i + 3] - t < 1), entry + jump + ' at ' + t))
      }
    }
})

test('with reduced motion nothing jumps', () => {
  for (const entry of EVERY) assert.ok(!phases(['@', entry.endsWith('+') ? entry : entry + '!'], false).includes('lunge'), entry)
  assert.ok(phases(['@', 'doll!'], false).includes('gone'))
  assert.ok(phases(['@', 'doll!'], true).includes('lunge'))
  assert.ok(!phases(['@', 'doll'], true).includes('lunge'))
})

test('a damaged or old save is read as far as it can be', () => {
  for (const junk of [undefined, null, 7, {}, [], '', 'x', '3', '-1.wc', '2.WC', '1.' + 'w'.repeat(99)]) assert.deepEqual(readScares(junk), { n: 0, seen: [] }, String(junk))
  assert.deepEqual(readScares('4.wzzcw'), { n: 4, seen: ['crawler', 'woman'] })
  assert.ok(dealCast(12, seeded(1)).length)
  assert.equal(meet('garbage', 'doll!'), '0.d')
  assert.equal(countStage('9999999.d'), '9999999.d')
  assert.equal(career({ scares: '2.dw' }).scares, '2.dw')
  assert.equal(career({ scares: 5 }).scares, undefined)
  assert.equal(career(null).scares, undefined)
})

const DAY = '2026-12-23'
const stage = (opts) => new Game(2, true, null, { seed: 2, orderVersion: 2, day: DAY, ...opts })
function play(g, steps = 3600, extra) {
  for (let i = 0; i < steps && !g.ended; i++) {
    if (i % 90 === 30) g.tap(true)
    if (i % 90 === 75) g.tap(false)
    extra?.(i, g)
    g.step()
  }
  return g
}
// (Not the words: which closing line comes does not follow the seed.)
const story = (g) => structuredClone({ steps: g.steps, time: g.time, hits: g.hits, spent: g.spent, drops: g.drops.map((d) => [d.x, d.y]),
  misses: g.misses, moment: g.moment, ended: g.ended })

test('an act changes nothing that is played', () => {
  const plain = play(stage({ luck: 5, lineRand: () => 0.3 }))
  const dealt = play(stage({ luck: 5, lineRand: () => 0.3, cast: ['hands', 'doll!', 'rocker'] }))
  assert.deepEqual(story(dealt), story(plain))
})

test('a replay shows the same acts as the turn, a stand-in among them', () => {
  const now = (g) => JSON.stringify([hauntAt(g.level, g.time, g.motion, g.cast), g.watch])
  const cast = ['dummies', 'rocker', 'hands']
  const first = [],
    again = []
  const live = play(stage({ cast }), 3600, (i, g) => {
    if (i === 10) g.recast(1, standIn('', g.cast))
    first.push(now(g))
  })
  assert.deepEqual(cast, ['dummies', 'rocker', 'hands'])
  assert.equal(live.cast[1], 'shadow')
  const player = new Player(copyTape(live.tape))
  while (player.game.steps < live.steps) {
    again.push(now(player.game))
    player.step()
  }
  assert.deepEqual(again, first)
  assert.deepEqual(player.game.cast, live.cast)
  assert.deepEqual(story(player.game), story(live))
  assert.equal(busy(player.game), busy(live))
})

test('a tape without a cast plays her as before', () => {
  const g = play(stage({}), 600)
  assert.equal(g.tape.setup.cast, undefined)
  const again = new Player(copyTape(g.tape)).game
  assert.equal(again.cast, undefined)
  const level = { ...horror }
  const shown = []
  for (let t = 0; t < 30; t += 0.05) {
    const h = hauntAt(level, t, true, again.cast)
    if (h && shown.at(-1) !== h.phase) shown.push(h.phase)
  }
  assert.deepEqual(shown, ['far', 'near', 'lunge'])
})

test('#scare makes any stage a horror one, kept on the tape', () => {
  const g = stage({ cast: forcedCast('tall') })
  assert.equal(g.level.mood, 'horror')
  assert.equal(new Player(copyTape(g.tape)).game.level.mood, 'horror')
})

test('near an act he says nothing, and between them only his nerves', () => {
  const g = new Game(0, true, null, { cast: ['@', 'eyes', 'words', 'other'] })
  assert.ok(haunts(g.level))
  const { acts } = schedule(g.level, g.cast, true)
  const said = []
  let at
  while (g.time < acts.at(-1).end + 20 && !g.ended) {
    g.step()
    if (g.speech.text && g.speech.started !== at) {
      at = g.speech.started
      said.push([g.time, g.time + g.speech.until - g.talk, g.speech])
    }
  }
  assert.ok(said.length, 'something between')
  for (const [from, to, line] of said) {
    if (line.priority === 4) continue
    assert.equal(line.priority, 1)
    assert.ok(!actNear(g.level, from, true, g.cast) && acts.every((a) => to < a.from - 2 || from >= a.end + 2), line.text)
  }
  assert.equal(g.say('quake'), false)
  assert.ok(actNear(g.level, acts[0].from - 1.9, true, g.cast))
  assert.ok(actNear(g.level, acts[0].end + 1.9, true, g.cast))
  assert.ok(!actNear(g.level, acts[0].from - 1, true, undefined))
})

test('once his shadow has walked off he has none for the rest of the stage', () => {
  const cast = ['@', 'shadow', 'eyes']
  const walk = schedule(horror, cast).acts[0].parts.at(-1)
  assert.equal(walk.phase, 'walk')
  assert.equal(shadowGone(horror, walk.start - 0.01, true, cast), 0)
  assert.equal(shadowGone(horror, walk.start + 1, true, cast), 1)
  assert.equal(shadowGone(horror, walk.start + 500, true, cast), 1)
  assert.equal(shadowGone(horror, 500, true, ['@', 'eyes']), 0)
})
