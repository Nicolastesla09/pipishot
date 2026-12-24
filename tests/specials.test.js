// The special stages: each rule can be set off the same way twice, avoided, and beaten.
import test from 'node:test'
import assert from 'node:assert/strict'
import { flush, play, solve, steady, turn } from './trial-bot.js'
import { RUN_BOSS, RUN_LENGTH, runCode, runStage, SPECIALS, trialOf, trialResult } from '../src/trial.js'
import { HEARTS, keepBest, openStage, readProgress, settleStage, startRun } from '../src/progress.js'
import { acting, bagState, bidetState, flapState, gather, SHAKE, signOf, staggerState, urge } from '../src/specials.js'
import { launch, predict, TANK } from '../src/physics.js'
import { dogBlocks } from '../src/dog.js'
import { lidState } from '../src/hazards.js'
import { dareOf } from '../src/challenge.js'
import { packLog, readDare, unpackLog } from '../src/dare.js'
import { Player } from '../src/replay.js'
import { TRIAL_TEXT, tt } from '../src/trial-i18n.js'
import { REPLAY_TEXT } from '../src/replay-i18n.js'
import { LANGS } from '../src/i18n.js'
import { MOMENTS } from '../src/moments.js'
import { pose } from '../src/rig.js'

const aim = (a, p) => (g) => ([g.angle, g.power] = [a, p])
const both = (...steps) => (g) => steps.forEach((step) => step(g))
const on = (g) => g.tap(true),
  off = (g) => g.tap(false)
const WIDE = { angles: [-10, 80, 2], powers: [8, 92, 3] }
const beat = (code) => {
  const { rule } = trialOf(code)
  if (rule === 'flush') return { game: flush(code) }
  return solve(code, rule === 'boss' ? WIDE : rule === 'zero' ? { angles: [0, 60, 3], powers: [10, 90, 5] } : {})
}

for (const code of [...SPECIALS.map((name) => 't-' + name), ...Array.from({ length: RUN_LENGTH }, (_, i) => runCode(i + 1))])
  test(code + ' can be cleared, and its tape and its link end the same way', () => {
    const won = beat(code)?.game
    assert.ok(won?.rating, code)
    const again = new Player(structuredClone(won.tape))
    while (!again.game.ended) again.step()
    assert.deepEqual(trialResult(again.game), trialResult(won))
    assert.deepEqual(again.game.feats, won.feats)
    const dare = readDare(JSON.parse(JSON.stringify(dareOf(won))))
    assert.equal(dare.mode, code)
    const ghost = new Player({ ...structuredClone(won.tape), motion: true, inputs: unpackLog(dare.log), lines: null })
    while (!ghost.game.ended) ghost.step()
    assert.deepEqual(trialResult(ghost.game), trialResult(won))
    assert.equal(packLog(unpackLog(dare.log)), dare.log)
  })

test('every fifth stage of the gauntlet is a boss, and nothing else names a stage', () => {
  for (let n = 1; n <= RUN_LENGTH; n++) {
    assert.equal(trialOf(runCode(n)).rule === 'boss', n % RUN_BOSS === 0)
    assert.equal(runStage(runCode(n)), n)
  }
  for (const bad of ['t-run-0', 't-run-21', 't-run', 't-nope', 't-constructor', 't-']) assert.equal(trialOf(bad), null, bad)
  // Neighbours never share a rule.
  for (let n = 2; n <= RUN_LENGTH; n++) assert.notEqual(trialOf(runCode(n)).rule, trialOf(runCode(n - 1)).rule)
})

test('the boss opens with the question about the file, and cuts the stream', () => {
  for (const lang of LANGS) {
    let asked = '',
      cut = false
    const g = turn('t-boss', { lang })
    g.power = 40
    for (let i = 0; i < 900; i++) {
      if (!g.firing && !g.shotBlock && g.spent < 100) g.tap(true)
      const flowing = g.firing
      g.step()
      cut ||= flowing && !g.firing && !!g.bossState.looking
      asked ||= g.ask?.text || ''
    }
    assert.equal(asked, tt(lang, 'bossFinal'))
    assert.ok(cut)
  }
})

test('drunk: the lurch is announced, throws the aim that way and is over again', () => {
  const { level } = trialOf('t-drunk')
  const seen = []
  for (let i = 0; i < 1200; i++) {
    const s = staggerState(level, i / 120)
    if (s.phase !== seen.at(-1)?.phase) seen.push({ ...s, at: i / 120 })
  }
  assert.deepEqual(seen.slice(0, 5).map((s) => s.phase), ['calm', 'warn', 'on', 'calm', 'warn'])
  assert.ok(seen[2].at - seen[1].at > 0.8, 'at least 0.8 s of warning')
  assert.equal(seen[1].side, seen[2].side)
  const mid = seen[2].at + level.stagger.duration / 2
  const steadyLevel = { ...level, stagger: undefined }
  const angle = (l) => Math.atan2(launch(40, 40, 100, 0, l, mid).vy, launch(40, 40, 100, 0, l, mid).vx) * (180 / Math.PI)
  assert.ok((angle(level) - angle(steadyLevel)) * seen[1].side > 15)
})

test('trickshot: straight in counts for nothing, two bounces do', () => {
  const g = turn('t-trick')
  const straight = []
  for (let a = 20; a <= 80; a += 2) for (let p = 20; p <= 90; p += 2) {
    const s = predict(g.level, 0, a, p, 100)
    if (s.type === 'water' && s.bounces === 0) straight.push([a, p])
  }
  assert.ok(straight.length)
  const lost = play('t-trick', { 1: both(aim(...straight[0]), on) }, {})
  assert.equal(lost.hits, 0)
  assert.ok(lost.unbanked > 20)
  assert.ok(beat('t-trick').game.maxBouncesScored >= 2)
})

test('shake: holding on goes from hopping to shaking to an accident; a short burst calms it', () => {
  const at = {}
  const g = play('t-shake', { 0: aim(76, 72) }, { steps: 1400, each: (g, i) => (at[urge(g.level)] ??= i / 120) })
  assert.ok(Math.abs(at[1] - SHAKE.hop) < 0.05 && Math.abs(at[2] - SHAKE.wild) < 0.05 && Math.abs(at[3] - SHAKE.burst) < 0.05, JSON.stringify(at))
  assert.equal(g.feats.accidents, 1)
  assert.ok(g.spent > 40 && g.spent < 100, 'the accident cost ' + g.spent)
  assert.equal(g.moment.kind, 'gush')
  // Letting go during the accident does nothing.
  const holdOn = play('t-shake', { [10.3 * 120]: off, [10.5 * 120]: off }, { steps: 1400 })
  assert.ok(holdOn.spent > 40)
  // A short burst every couple of seconds, and it never comes to that.
  const calm = play('t-shake', Object.fromEntries(Array.from({ length: 12 }, (_, i) => [[240 * i + 200, on], [240 * i + 230, off]]).flat()), { steps: 1800 })
  assert.equal(calm.feats.accidents, 0)
})

test('shake: only time in which he could have gone counts', () => {
  const g = turn('t-shake')
  for (let i = 0; i < 240; i++) g.step()
  const held = g.level.hold
  assert.ok(Math.abs(held - 2) < 0.02)
  // Forced to stop (soaked, here): the count stands still. In a menu no step is taken at all.
  g.soaked = g.time + 1
  for (let i = 0; i < 100; i++) g.step()
  assert.ok(g.level.hold - held < 0.02)
})

const chain = {
  't-fan': { aim: [44, 36], act: 'blow' }, 't-bell': { aim: [44, 36], act: 'dog' }, 't-sensor': { aim: [60, 42], act: 'spray' },
}
const hitting = (code) => {
  const { devices } = trialOf(code).level
  const g = turn(code)
  if (!devices[0].beam) {
    for (let a = 40; a <= 80; a += 2) for (let p = 20; p <= 80; p += 2) if (predict(g.level, 0, a, p, 100).device === 0) return [a, p]
  }
  return chain[code].aim
}
for (const code of Object.keys(chain))
  test(code + ': struck, it answers after a pause, works a few times at most, and can be left alone', () => {
    const { act } = chain[code]
    const { devices } = trialOf(code).level
    const g = play(code, { 1: both(aim(...hitting(code)), on) })
    const events = g.level.events
    assert.ok(events.length >= 1 && events.length <= devices[0].cap, events.length + ' times')
    for (const [i, e] of events.entries()) {
      assert.equal(e.act, act)
      assert.ok(e.from - e.hit >= 0.5, 'a pause to see it coming')
      if (i) assert.ok(e.hit > events[i - 1].to, 'one at a time')
    }
    assert.equal(signOf(g.level, events[0].hit + 0.1).state, 'warn')
    assert.equal(signOf(g.level, events[0].from + 0.1).state, 'on')
    // Same inputs, same chain.
    const again = play(code, { 1: both(aim(...hitting(code)), on) })
    assert.deepEqual(again.level.events, events)
  })

test('the fan blows it back into his face, the bell brings the dog, the shower beats the stream down', () => {
  const fan = play('t-fan', { 1: both(aim(...hitting('t-fan')), on) })
  assert.ok(fan.selfHits > 5, fan.selfHits + ' drops came back')
  const quiet = steady('t-fan', 40, 5)
  assert.equal(quiet.selfHits, 0)
  const bell = play('t-bell', { 1: both(aim(...hitting('t-bell')), on) }, { steps: 400 })
  const e = bell.level.events[0]
  assert.ok(!dogBlocks(bell.level.dog, e.from - 0.01) && dogBlocks(bell.level.dog, e.from + 0.5) && !dogBlocks(bell.level.dog, e.to + 0.01))
  assert.equal(bell.firing, false)
  const { level } = turn('t-sensor')
  const dry = predict(level, 0, 38, 38, 100).path.at(-1).x
  level.events.push({ act: 'spray', device: 0, hit: 0, from: 0, to: 9 })
  assert.ok(predict(level, 1, 38, 38, 100).path.at(-1).x < dry - 0.2)
})

test('flush: the lid is shut until the button throws it open, for a while', () => {
  const g = beat('t-flush').game
  const [e] = g.level.events
  assert.equal(e.act, 'lid')
  assert.ok(flapState(g.level, e.hit).closed && lidState(g.level, e.from + 1).closed === false && flapState(g.level, e.to + 0.1).closed)
  // Without the button nothing gets in.
  const [a, p] = g.tape.inputs.filter((i) => i[1] === 'a').at(-1).slice(2)
  const shut = play('t-flush', { 1: both(aim(a, p), on) })
  assert.equal(shut.hits, 0)
})

test('slip: water that falls short spreads to his feet and takes them from under him, three times at most', () => {
  const warned = []
  const g = play('t-slip', { 1: both(aim(20, 12), on) }, { each: (g) => warned.push(signOf(g.level, g.time)?.key) })
  assert.ok(g.feats.slips >= 1 && g.feats.slips <= 3)
  assert.equal(g.moment.kind, 'slip')
  assert.ok(warned.indexOf('slipSoon') < warned.indexOf('slipOn') - 60)
  assert.equal(beat('t-slip').game.feats.slips, 0)
})

test('revenge: caught with the stream on he is soaked; stopping dodges it and five hits beat it back', () => {
  const { level } = trialOf('t-bidet')
  const squirt = level.bidet.first + level.bidet.warn
  const caught = play('t-bidet', { 1: aim(5, 10), [Math.round((squirt - 0.3) * 120)]: on }, { steps: 400 })
  assert.equal(caught.feats.soaks, 1)
  assert.equal(caught.moment.kind, 'soaked')
  assert.equal(caught.shotBlock, 'soakWait')
  const dodged = play('t-bidet', { 1: both(aim(5, 10), on), 60: off }, { steps: 500 })
  assert.deepEqual([dodged.feats.soaks, dodged.feats.dodges], [0, 1])
  // Hit it as it comes up.
  const g = turn('t-bidet')
  g.time = level.bidet.first + 0.5
  let hit
  for (let a = 30; a <= 70 && !hit; a += 2) for (let p = 20; p <= 60 && !hit; p += 1) {
    const s = predict(g.level, g.time - 0.6, a, p, 100)
    const end = s.path.at(-1)
    if (s.type === 'wall' && Math.hypot(end.x - level.x - 0.05, end.y - 1.07) < 0.2) hit = [a, p]
  }
  assert.ok(hit)
  const parried = play('t-bidet', { 1: aim(...hit), [Math.round((level.bidet.first - 0.2) * 120)]: on, [Math.round((squirt - 0.02) * 120)]: off }, { steps: 500 })
  assert.deepEqual([parried.feats.soaks, parried.feats.parries], [0, 1])
  assert.equal(bidetState(parried.level, squirt + 0.4).phase, 'calm')
})

test('luggage: it rattles before it falls, is solid only then, and is part of the preview', () => {
  const { level } = trialOf('t-plane')
  const bag = level.bumpers[0]
  const phases = []
  for (let i = 0; i < 1200; i++) {
    const { phase } = bagState(bag, i / 120)
    if (phase !== phases.at(-1)) phases.push(phase)
  }
  assert.ok(phases.join().includes('bin,warn,fall,lie,bin'))
  let struck = false
  play('t-plane', { 1: both(aim(48, 36), on) }, { each: (g) => (struck ||= g.bankHits > 0) })
  assert.ok(struck, 'the stream meets a bag')
  // Shut lockers never stop a drop.
  const open = Array.from({ length: 1200 }, (_, i) => i / 120).find((t) => level.bumpers.every((b) => [t, t + 0.5, t + 1].every((k) => bagState(b, k).phase === 'bin')))
  assert.equal(predict({ ...level, quake: undefined }, open, 60, 60, 100).bounces, 0)
})

test('weightless drops slow down, gather into bigger ones without losing any, and drift back', () => {
  const g = play('t-zero', { 1: both(aim(40, 45), on), 80: off }, { steps: 420 })
  const volume = g.drops.reduce((sum, d) => sum + (d.vol ?? 1), 0) + g.hits + Object.values(g.misses).reduce((a, b) => a + b)
  assert.ok(Math.abs(volume + g.selfHits - g.spent) < 1e-6, volume + ' of ' + g.spent)
  assert.ok(g.drops.some((d) => d.vol > 2), 'some have gathered')
  assert.ok(g.drops.every((d) => (d.vol ?? 1) <= g.level.float.cap))
  assert.ok(g.drops.filter((d) => d.vx < 0).length > g.drops.length / 2, 'they drift back')
  const crowd = Array.from({ length: TANK }, (_, i) => ({ x: 4 + (i % 20) * 0.01, y: 2, vx: 0, vy: 0, age: 2, vol: 1, id: i }))
  const kept = gather(crowd, { merge: 0.13, cap: 12 })
  assert.equal(kept.reduce((sum, d) => sum + d.vol, 0), TANK)
  assert.ok(kept.length < TANK)
})

test('the looks of a special stage add neither score nor collisions', () => {
  for (const name of SPECIALS) {
    const code = 't-' + name
    const script = { 1: both(aim(46, 40), on), 90: off, 200: on, 330: off, 420: on }
    const still = play(code, script)
    const moving = play(code, script, { prepare: (g) => (g.motion = true) })
    assert.deepEqual([moving.hits, moving.spent, moving.selfHits, moving.misses, moving.feats], [still.hits, still.spent, still.selfHits, still.misses, still.feats], code)
    // The figure that is drawn moves; the one that is hit does not.
    if (name === 'shake') {
      moving.level.hold = 7
      assert.notDeepEqual(pose(moving, 3.1, true).hip, pose(moving, 3.1, false).hip)
    }
  }
})

test('the gauntlet: three hearts, one step at a time, and a closed page costs one', () => {
  const p = readProgress(null)
  startRun(p)
  assert.equal(settleStage(p, true), null, 'nothing is settled before water has flowed')
  openStage(p)
  assert.equal(settleStage(p, true), 'next')
  assert.equal(settleStage(p, true), null, 'and only once')
  openStage(p)
  const reloaded = readProgress(JSON.parse(JSON.stringify(p)))
  assert.deepEqual(reloaded.run, { stage: 2, hearts: HEARTS, open: true })
  assert.equal(settleStage(reloaded, false), 'again')
  openStage(reloaded)
  settleStage(reloaded, false)
  openStage(reloaded)
  assert.equal(settleStage(reloaded, false), 'over')
  assert.equal(reloaded.run, null)
  assert.equal(reloaded.furthest, 1)
  startRun(p)
  for (let n = 1; n < RUN_LENGTH; n++) openStage(p), assert.equal(settleStage(p, true), 'next')
  openStage(p)
  assert.equal(settleStage(p, true), 'won')
  assert.equal(p.furthest, RUN_LENGTH)
})

test('damaged progress is read as far as it makes sense', () => {
  for (const bad of [null, 4, 'x', [], { best: 7 }, { run: { stage: 99, hearts: 3 } }, { run: { stage: 1, hearts: 0 } }]) {
    const p = readProgress(bad)
    assert.equal(p.run, null)
    assert.deepEqual(p.best, {})
  }
  assert.deepEqual(readProgress({ best: { 't-fan': 1200, 't-nope': 5, 't-run-3': 9, 't-zero': 1e9 } }).best, { 't-fan': 1200 })
  const p = readProgress(null)
  assert.ok(keepBest(p, 't-fan', 40) && !keepBest(p, 't-fan', 30) && !keepBest(p, 't-run-3', 1300))
})

test('every language says everything', () => {
  const keys = Object.keys(TRIAL_TEXT.en).sort()
  const holes = (text) => (text.match(/\{\w+\}/g) || []).sort().join()
  for (const [lang, pack] of Object.entries(TRIAL_TEXT)) {
    assert.deepEqual(Object.keys(pack).sort(), keys, lang)
    for (const key of keys) assert.equal(holes(pack[key]), holes(TRIAL_TEXT.en[key]), lang + ' ' + key)
  }
  for (const name of SPECIALS) for (const kind of ['name_', 'do_', 'rule_']) assert.ok(TRIAL_TEXT.en[kind + name], kind + name)
  for (const [lang, pack] of Object.entries(REPLAY_TEXT)) for (const kind of Object.keys(MOMENTS)) assert.ok(pack[kind], lang + ' ' + kind)
  // Everything the sign can say.
  for (const name of SPECIALS) {
    const g = turn('t-' + name)
    g.power = 40
    g.tap(true)
    for (let i = 0; i < 1500; i++) {
      if (i % 200 === 0) g.tap(i % 400 === 0)
      g.step()
      const s = signOf(g.level, g.time)
      if (s) assert.ok(TRIAL_TEXT.en['sg_' + s.key], s.key)
    }
  }
  assert.equal(acting({ events: [] }, 'blow', 1), 0)
})
