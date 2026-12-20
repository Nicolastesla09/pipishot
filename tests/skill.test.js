import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import {
  career,
  recordSr,
  settleAbandoned,
  attemptSnapshot,
  stagePerformance,
  stageDifficulty,
  expectedResult,
  srK,
  srTier,
  srLadder,
  retryRun,
  reloadPenalty,
  SR_START,
  SR_ABANDON_MARGIN,
} from '../src/ranking.js'
import { results, ranking, pauseMenu, sparkline, srText } from '../src/dialogs.js'
import { emblem, emblemDefs, SR_EMBLEM_IDS } from '../src/icons.js'
import { UI } from '../src/i18n.js'

const fresh = () => career({ best: [] })
const win3 = { level: { goals: [50, 68, 85] }, index: 0, accuracy: 90, goals: [50, 68, 85], time: 12 }

test('SR starts at 1000 with empty history and defaults for missing/invalid saves', () => {
  const d = fresh()
  assert.equal(d.sr, SR_START)
  assert.equal(d.srPeak, 1000)
  assert.equal(d.srGames, 0)
  assert.deepEqual(d.srHist, [])
  assert.equal(d.attempt, null)
  for (const bad of [{ sr: 'x' }, { sr: NaN }, { sr: null }, { sr: {} }]) assert.equal(career(bad).sr, 1000)
})

test('SR save validation clamps 0..4000, keeps peak >= sr, trims history to 10', () => {
  assert.equal(career({ sr: -50 }).sr, 0)
  assert.equal(career({ sr: 99999 }).sr, 4000)
  assert.equal(career({ sr: 1234.6 }).sr, 1235)
  const d = career({ sr: 1500, srPeak: 1200, srGames: 7.5, srHist: [1, 'a', null, ...Array.from({ length: 14 }, (_, i) => i - 3), 9999] })
  assert.equal(d.srPeak, 1500)
  assert.equal(d.srGames, 0)
  assert.equal(d.srHist.length, 10)
  assert.equal(d.srHist.at(-1), 200)
  assert.ok(d.srHist.every((n) => Number.isInteger(n) && Math.abs(n) <= 200))
  assert.equal(career({ sr: 1500, srPeak: 9000 }).srPeak, 4000)
  // round trip through JSON is stable
  const saved = career({ sr: 1337, srPeak: 1400, srGames: 25, srHist: [5, -3, 12] })
  assert.deepEqual(career(JSON.parse(JSON.stringify(saved))), saved)
})

test('attempt snapshot is kept only while the stage is flagged active and is validated', () => {
  const attempt = { acc: 41, goals: [50, 68, 85], d: 1200, used: 1, retried: false }
  assert.equal(career({ run: { active: false }, attempt }).attempt, null)
  assert.deepEqual(career({ run: { active: true }, attempt }).attempt, attempt)
  assert.equal(career({ run: { active: true }, attempt: { acc: 'x', goals: [50], d: 1 } }).attempt, null)
  assert.equal(career({ run: { active: true }, attempt: { acc: 10, goals: [], d: 1000 } }).attempt, null)
  const clamped = career({ run: { active: true }, attempt: { acc: 500, goals: [50], d: 99999, used: -3 } }).attempt
  assert.equal(clamped.acc, 100)
  assert.equal(clamped.d, 2400)
  assert.equal(clamped.used, 0)
})

test('tier and division mapping at every boundary', () => {
  const at = (sr) => srTier(sr, 'en').label
  assert.equal(at(0), 'Bronze III')
  assert.equal(at(999), 'Bronze III')
  assert.equal(at(1000), 'Bronze II')
  assert.equal(at(1049), 'Bronze II')
  assert.equal(at(1050), 'Bronze I')
  assert.equal(at(1099), 'Bronze I')
  assert.equal(at(1100), 'Silver III')
  assert.equal(at(1149), 'Silver III')
  assert.equal(at(1150), 'Silver II')
  assert.equal(at(1200), 'Silver I')
  assert.equal(at(1249), 'Silver I')
  assert.equal(at(1250), 'Gold III')
  assert.equal(at(1312), 'Gold II')
  assert.equal(at(1399), 'Gold I')
  assert.equal(at(1400), 'Platinum III')
  assert.equal(at(1549), 'Platinum I')
  assert.equal(at(1550), 'Diamond III')
  assert.equal(at(1699), 'Diamond I')
  assert.equal(at(1700), 'Master III')
  assert.equal(at(1849), 'Master I')
  assert.equal(at(1850), 'Grandmaster III')
  assert.equal(at(1999), 'Grandmaster I')
  assert.equal(at(2000), 'Legend')
  assert.equal(at(4000), 'Legend')
  assert.equal(at(-5), 'Bronze III')
  assert.equal(srTier(2500).division, 0)
  assert.equal(srTier(2500).next, null)
  assert.equal(srTier(1312).division, 2)
  // keys strictly increase so promotions/demotions compare correctly
  let last = -1
  for (let sr = 0; sr <= 2100; sr += 10) {
    const key = srTier(sr).key
    assert.ok(key >= last)
    last = key
  }
  const gold = srTier(1312)
  assert.equal(gold.floor, 1300)
  assert.equal(gold.next, 1350)
  assert.ok(Math.abs(gold.progress - 0.24) < 1e-9)
})

test('tier names exist in English and Spanish, ladder lists 8 tiers with the current one marked', () => {
  const ids = ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'master', 'grandmaster', 'legend']
  for (const lang of ['en', 'es']) for (const id of ids) assert.ok(UI[lang]['srTier_' + id], lang + id)
  assert.equal(srTier(1312, 'es').label, 'Oro II')
  assert.equal(srTier(2100, 'es').label, 'Leyenda')
  const ladder = srLadder(1312, 'en')
  assert.equal(ladder.length, 8)
  assert.deepEqual(ladder.map((r) => r.min), [0, 1100, 1250, 1400, 1550, 1700, 1850, 2000])
  assert.deepEqual(ladder.map((r) => r.state), ['passed', 'passed', 'current', 'locked', 'locked', 'locked', 'locked', 'locked'])
})

test('expected result and K schedule', () => {
  assert.equal(expectedResult(1500, 1500), 0.5)
  assert.ok(Math.abs(expectedResult(1400, 1000) - 10 / 11) < 1e-9)
  assert.ok(Math.abs(expectedResult(1000, 1400) - 1 / 11) < 1e-9)
  assert.ok(expectedResult(1000, 900) > expectedResult(1000, 1500))
  assert.equal(srK(0), 40)
  assert.equal(srK(19), 40)
  assert.equal(srK(20), 24)
  assert.equal(srK(500), 24)
})

test('stage difficulty grows with stage index, obstacles, movement, weather, rope; unknown fields ignored', () => {
  const base = stageDifficulty({ goals: [50] }, 0)
  assert.ok(base >= 900 && base < 960)
  assert.ok(stageDifficulty({ goals: [50] }, 10) > stageDifficulty({ goals: [50] }, 5))
  assert.ok(stageDifficulty({ goals: [50], bumpers: [{}, {}] }, 3) > stageDifficulty({ goals: [50] }, 3))
  assert.ok(stageDifficulty({ goals: [50], wall: [5, 3] }, 3) > stageDifficulty({ goals: [50] }, 3))
  assert.ok(stageDifficulty({ goals: [50], move: 0.9 }, 3) > stageDifficulty({ goals: [50] }, 3))
  assert.ok(stageDifficulty({ goals: [50], weather: 'sandstorm' }, 3) > stageDifficulty({ goals: [50], weather: 'wind' }, 3))
  assert.ok(stageDifficulty({ goals: [50], rope: { y: 2 } }, 3) >= stageDifficulty({ goals: [50] }, 3) + 100)
  assert.ok(stageDifficulty({ goals: [50], obstacles: [{ move: 1 }, {}] }, 3) > stageDifficulty({ goals: [50] }, 3))
  assert.equal(stageDifficulty({ goals: [50], whatever: 1, bumpers: 'no', obstacles: 7 }, 3), stageDifficulty({ goals: [50] }, 3))
  assert.equal(stageDifficulty(undefined, undefined), stageDifficulty({}, 0))
  assert.equal(stageDifficulty({ goals: [90], rope: 1, wall: 1, move: 1, weather: 'sandstorm', bumpers: [1, 2, 3] }, 500), 2400)
  assert.ok(stageDifficulty({}, -4) >= 900)
})

test('performance: loss from accuracy, wins by stars, penalties for supports and retries', () => {
  const g = [50, 68, 85]
  const flop = stagePerformance({ accuracy: 5, goals: g }).p
  const near = stagePerformance({ accuracy: 48, goals: g }).p
  const one = stagePerformance({ accuracy: 55, goals: g, time: 30 }).p
  const two = stagePerformance({ accuracy: 70, goals: g, time: 30 }).p
  const three = stagePerformance({ accuracy: 90, goals: g, time: 12 }).p
  assert.ok(flop < 0.02 && near > 0.35 && near < 0.45)
  assert.ok(near < one && one < two && two < three && three <= 1)
  assert.equal(stagePerformance({ accuracy: 48, goals: g }).won, false)
  assert.equal(stagePerformance({ accuracy: 50, goals: g }).won, true)
  const clean = stagePerformance({ accuracy: 70, goals: g, time: 20 }).p
  const assisted = stagePerformance({ accuracy: 70, goals: g, time: 20, supportsUsed: 2 }).p
  const retried = stagePerformance({ accuracy: 70, goals: g, time: 20, retried: true }).p
  assert.ok(assisted < clean && retried < clean)
  assert.ok(Math.abs(clean - assisted - 0.1) < 1e-9)
  assert.ok(Math.abs(clean - retried - 0.08) < 1e-9)
  assert.ok(stagePerformance({ accuracy: 50, goals: g, supportsUsed: 9, retried: true, time: 99 }).p >= 0.3)
  // faster is better
  assert.ok(stagePerformance({ accuracy: 70, goals: g, time: 8 }).p > stagePerformance({ accuracy: 70, goals: g, time: 45 }).p)
  assert.ok(stagePerformance({ accuracy: 70, goals: g }).p > 0) // missing time is fine
})

test('a clean win on an easy stage gains, a flop loses, a near miss loses little', () => {
  const win = fresh()
  const r = recordSr(win, win3)
  assert.equal(r.before, 1000)
  assert.ok(r.delta > 0 && r.after === 1000 + r.delta)
  assert.equal(r.k, 40)
  assert.equal(r.won, true)
  assert.equal(win.sr, r.after)
  assert.equal(win.srGames, 1)
  assert.equal(win.srPeak, r.after)
  assert.deepEqual(win.srHist, [r.delta])
  const flop = fresh()
  const f = recordSr(flop, { ...win3, accuracy: 4 })
  const near = fresh()
  const n = recordSr(near, { ...win3, accuracy: 47 })
  assert.ok(f.delta < 0 && n.delta < 0)
  assert.ok(f.delta < n.delta, 'flop costs more than a near miss')
  assert.equal(f.won, false)
  // exact numbers for the documented formula: SR 1000 vs D 900 (stage 0, goal 50), K 40
  const e = expectedResult(1000, stageDifficulty({ goals: [50, 68, 85] }, 0))
  assert.equal(win.srHist[0], Math.round(40 * (stagePerformance(win3).p - e)))
})

test('beating a harder stage than your rating pays more than an easy one', () => {
  const a = fresh()
  const b = fresh()
  const easy = recordSr(a, { ...win3, index: 0 })
  const hard = recordSr(b, { ...win3, index: 12, level: { goals: [60, 76, 89], weather: 'cold', bumpers: [1], wall: [5, 3] }, goals: [60, 76, 89] })
  assert.ok(hard.delta > easy.delta)
})

test('K drops to 24 after 20 rated attempts; peak, history and clamping behave', () => {
  const d = fresh()
  for (let i = 0; i < 20; i++) recordSr(d, { ...win3, index: 8, goals: [58, 74, 88], level: { goals: [58, 74, 88] } })
  assert.equal(d.srGames, 20)
  const r = recordSr(d, { ...win3, index: 8 })
  assert.equal(r.k, 24)
  assert.equal(d.srHist.length, 10)
  assert.equal(d.srPeak, d.sr)
  const low = career({ sr: 0 })
  const l = recordSr(low, { ...win3, accuracy: 0 })
  assert.equal(low.sr, 0)
  assert.equal(l.delta, 0)
  const high = career({ sr: 3995, srGames: 99 })
  recordSr(high, { ...win3, index: 19, level: { goals: [60] }, accuracy: 100, goals: [60], time: 1 })
  assert.ok(high.sr <= 4000)
  const top = career({ sr: 4000, srGames: 99 })
  assert.equal(recordSr(top, { ...win3, index: 19, accuracy: 100 }).after, 4000)
  const peak = career({ sr: 1500, srPeak: 1800, srGames: 40 })
  recordSr(peak, { ...win3, accuracy: 0, index: 0 })
  assert.equal(peak.srPeak, 1800)
  assert.ok(peak.sr < 1500)
})

test('abandoned attempts always cost SR and can never gain', () => {
  for (const sr of [0, 300, 1000, 1500, 2500, 4000]) {
    for (const acc of [0, 25, 49, 70, 100]) {
      const d = career({ sr, srGames: 30, run: { active: true } })
      d.attempt = { acc, goals: [50, 68, 85], d: 1100, used: 0, retried: false }
      const r = settleAbandoned(d)
      assert.ok(r.delta <= 0, `sr ${sr} acc ${acc}`)
      assert.equal(d.attempt, null)
      assert.equal(d.srGames, 1 + 30)
      const e = expectedResult(sr, 1100)
      // at least 0.15*K below the expected result (unless clamped at 0)
      if (sr > 0 && e > SR_ABANDON_MARGIN) assert.ok(r.delta <= Math.round(24 * -SR_ABANDON_MARGIN) , `min loss ${r.delta}`)
    }
  }
  assert.equal(settleAbandoned(fresh()), null)
  // a flop costs at least as much as a near miss
  const a = fresh()
  a.attempt = { acc: 2, goals: [50, 68, 85], d: 1100, used: 0, retried: false }
  const b = fresh()
  b.attempt = { acc: 48, goals: [50, 68, 85], d: 1100, used: 0, retried: false }
  assert.ok(settleAbandoned(a).delta <= settleAbandoned(b).delta)
})

test('retrying never dodges SR: the thrown-away attempt is settled from its accuracy', () => {
  const data = fresh()
  data.run.round = 2
  data.run.active = true
  const g = new Game(2, false, 'smart', { seed: 7, bottles: 3, supports: 3 })
  g.hits = 60
  assert.equal(g.useSupport(), true)
  data.attempt = attemptSnapshot(g, 1, false)
  assert.equal(data.attempt.acc, g.accuracy)
  assert.equal(data.attempt.used, 1)
  assert.ok(data.attempt.d > 900)
  const before = data.sr
  assert.equal(retryRun(data, g).ok, true)
  const r = settleAbandoned(data)
  assert.ok(r.delta < 0 && data.sr === before + r.delta)
  assert.equal(data.attempt, null)
  // settling twice is a no-op
  assert.equal(settleAbandoned(data), null)
})

test('reload mid-stage: the persisted snapshot is settled once, then the run penalty applies', () => {
  const data = career({
    sr: 1600,
    srGames: 30,
    run: { round: 3, score: 900, streak: 2, bottles: 2, supports: 2, retried: false, active: true },
    attempt: { acc: 30, goals: [52, 70, 86], d: 1300, used: 0, retried: false },
  })
  const reloaded = JSON.parse(JSON.stringify(data))
  const back = career(reloaded)
  assert.ok(back.attempt)
  const settled = settleAbandoned(back)
  assert.ok(settled.delta < 0)
  assert.equal(reloadPenalty(back), 'retry')
  assert.equal(back.run.streak, 0)
  // a second reload with no new attempt costs no further SR
  assert.equal(settleAbandoned(back), null)
  // snapshot without the active flag cannot be used to farm or dodge anything
  assert.equal(career({ sr: 1600, run: { active: false }, attempt: data.attempt }).attempt, null)
})

test('SR deltas on retried stages are smaller than clean play for the same result', () => {
  const a = fresh()
  const b = fresh()
  const clean = recordSr(a, { ...win3, accuracy: 70, retried: false })
  const retried = recordSr(b, { ...win3, accuracy: 70, retried: true, supportsUsed: 1 })
  assert.ok(retried.delta < clean.delta)
})

test('dialogs: ranking shows the SR card with tier, SR, ladder and sparkline in en and es', () => {
  const d = career({ sr: 1312, srPeak: 1405, srGames: 31, srHist: [18, -6, 22, 9, -12] })
  const en = ranking(d, true, 'en')
  assert.match(en, /Gold II/)
  assert.match(en, /1,312/)
  assert.match(en, /Skill Rank/)
  assert.match(en, /Peak/)
  assert.match(en, /class="sr-spark"/)
  assert.match(en, /Best Score/)
  for (const name of ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Master', 'Grandmaster', 'Legend']) assert.match(en, new RegExp(name))
  assert.equal((en.match(/aria-current="true"/g) || []).length, 1)
  assert.match(en, /<details class="fold evo-fold">/)
  const es = ranking(d, true, 'es')
  assert.match(es, /Oro II/)
  assert.match(es, /Rango de habilidad/)
  assert.match(es, /Leyenda/)
  assert.doesNotMatch(es, /Skill Rank/)
  assert.match(ranking(career({ sr: 2400 }), true, 'en'), /Legend/)
  assert.match(sparkline(fresh(), 'en'), /Play a stage/)
  assert.equal(srText(1312, 'en'), 'Gold II · 1,312 SR')
})

test('dialogs: result shows SR change, promotion and demotion banners in en and es', () => {
  const g = new Game(0, false, 'smart', { seed: 3 })
  g.ended = true
  g.hits = 0
  const data = fresh()
  g.sr = { before: 1095, after: 1112, delta: 17, p: 0.9, e: 0.5, d: 900, k: 40, won: true }
  const promoted = results(g, data, 'en')
  assert.match(promoted, /Silver III · 1,112 SR/)
  assert.match(promoted, /\(\+17\)/)
  assert.match(promoted, /sr-delta up/)
  assert.match(promoted, /PROMOTED to Silver III!/)
  assert.match(promoted, /sr-banner promoted major/)
  assert.match(results(g, data, 'es'), /¡ASCENSO a Plata III!/)
  g.sr = { before: 1112, after: 1090, delta: -22, won: false }
  const demoted = results(g, data, 'en')
  assert.match(demoted, /Bronze I · 1,090 SR/)
  assert.match(demoted, /sr-delta down/)
  assert.match(demoted, /\(\u221222\)/)
  assert.match(demoted, /Demoted to Bronze I/)
  assert.match(results(g, data, 'es'), /Descenso a Bronce I/)
  g.sr = { before: 1300, after: 1312, delta: 12, won: true }
  const same = results(g, data, 'en')
  assert.match(same, /Gold II · 1,312 SR/)
  assert.doesNotMatch(same, /sr-banner/)
  // division-only change is a promotion but not a "major" (tier) one
  g.sr = { before: 1295, after: 1305, delta: 10, won: true }
  assert.doesNotMatch(results(g, data, 'en'), /promoted major/)
  delete g.sr
  assert.doesNotMatch(results(g, data, 'en'), /sr-line/)
})

test('menu info card has a Skill rank row', () => {
  const g = new Game(0, false, 'smart', { seed: 3 })
  const data = career({ sr: 1312 })
  assert.match(pauseMenu(g, true, 'en', data), /Skill rank[\s\S]*Gold II · 1,312 SR/)
  assert.match(pauseMenu(g, true, 'es', data), /Rango de habilidad[\s\S]*Oro II · 1\.?312 SR/)
  assert.match(pauseMenu(g, true, 'en'), /Bronze II · 1,000 SR/)
})

test('emblems: one distinct crisp SVG per tier, gradients defined in the shared sprite', () => {
  assert.equal(SR_EMBLEM_IDS.length, 8)
  const seen = new Set()
  for (const id of SR_EMBLEM_IDS) {
    const svg = emblem(id)
    assert.match(svg, /^<svg class="emblem emblem-/)
    assert.match(svg, new RegExp('url\\(#srg-' + id + '-r\\)'))
    for (const part of ['r', 'f', 'g']) assert.ok(emblemDefs.includes('id="srg-' + id + '-' + part + '"'), id + part)
    seen.add(svg)
  }
  assert.equal(seen.size, 8)
  assert.match(emblem('nope'), /emblem-nope|srg-bronze/)
})

test('SR strings exist in every language', () => {
  const keys = Object.keys(UI.en).filter((k) => k.startsWith('sr'))
  assert.ok(keys.length >= 20)
  for (const k of keys) assert.ok(UI.es[k], 'es.' + k)
  assert.ok(UI.en.evoSection && UI.es.evoSection)
})
