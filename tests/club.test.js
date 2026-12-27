// Order version 7: bar/club stages, curved urinals, horror trembling, boosted dogs/pests, guaranteed Mr. Sleep.
import test from 'node:test'
import assert from 'node:assert/strict'
import { levelAt, CLUB_ORDER, ADAPTIVE_ORDER, OFFICE_ORDER, TOTAL_LEVELS, URINAL_FIXTURES, BOSS_STAGES, RESTROOM_STAGES, HAUNTED_ROOM } from '../src/levels.js'
import { CLUB_PLACES, CLUB_AIRS, clubDizzy } from '../src/club.js'
import { CLUB_DOG_ROOMS } from '../src/dog.js'
import { CLUB_PEST_ROOMS } from '../src/pests.js'
import { SLEEPER } from '../src/boss.js'
import { frightOf } from '../src/hazards.js'
import { pose } from '../src/rig.js'
import { predict, launch, fly, STEP } from '../src/physics.js'
import { career } from '../src/ranking.js'
import { Game } from '../src/game.js'
import { Sounds } from '../src/audio.js'
import { results, ranking, pauseMenu } from '../src/dialogs.js'
import { VISIT } from '../src/character.js'
import { LANGS } from '../src/i18n.js'
import { play, solve } from './bot.js'

const SEEDS = Array.from({ length: 100 }, (_, n) => Math.imul(n + 1, 2654435761) >>> 1)
const SLEEP_SEEDS = Array.from({ length: 200 }, (_, n) => Math.imul(n + 1, 2654435761) >>> 1)
const stages = (seed, v = CLUB_ORDER) => Array.from({ length: TOTAL_LEVELS }, (_, i) => levelAt(i, seed, 'en', v))

test('new runs default to version 9 and versions 1–6 predate clubs', () => {
  assert.equal(CLUB_ORDER, 7)
  assert.equal(career({}).run.orderVersion, ADAPTIVE_ORDER)
  for (const seed of SEEDS.slice(0, 20)) {
    for (let v = 1; v <= OFFICE_ORDER; v++) {
      for (const l of stages(seed, v)) {
        assert.ok(!l.club && !CLUB_PLACES.includes(l.room), `v${v} room ${l.room}`)
        assert.ok(!URINAL_FIXTURES.includes(l.fixture), `v${v} fixture ${l.fixture}`)
        assert.notEqual(l.fright, 'horror', `v${v} horror fright`)
      }
    }
  }
})

test('every v7 campaign has 3 spaced club rooms, boosted dogs/pests, and many curved urinals', () => {
  let totalUrinalStages = 0
  for (const seed of SEEDS) {
    const levels = stages(seed)
    const clubs = levels.flatMap((l, i) => (l.club ? [i] : []))
    assert.equal(clubs.length, 3, 'seed ' + seed)
    assert.deepEqual(clubs.map((i) => levels[i].room).sort((a, b) => a - b), CLUB_PLACES, 'seed ' + seed)
    for (let k = 1; k < clubs.length; k++) assert.ok(clubs[k] - clubs[k - 1] >= 2, 'club spacing seed ' + seed)
    for (const i of clubs) {
      const l = levels[i]
      assert.ok(CLUB_AIRS.includes(l.weather), 'club air ' + l.weather)
      assert.ok(l.drunk >= 0.78 && l.drunk <= 0.96, 'club drunk ' + l.drunk)
      assert.ok(URINAL_FIXTURES.includes(l.fixture), 'club fixture ' + l.fixture)
      assert.ok(!l.dog && !l.pest && !l.quake && !l.lid && !l.rope && !l.move, `club clean ${seed}:${i}`)
    }
    const dogs = levels.flatMap((l, i) => (l.dog ? [i] : []))
    const pests = levels.flatMap((l, i) => (l.pest ? [i] : []))
    assert.ok(dogs.length >= 4 && dogs.length <= 6, `dogs=${dogs.length} seed=${seed}`)
    assert.ok(pests.length >= 5 && pests.length <= 7, `pests=${pests.length} seed=${seed}`)
    for (const i of dogs) {
      const l = levels[i]
      assert.ok(i >= 3 && !l.boss && !l.gossip && !l.club && l.room !== HAUNTED_ROOM && !l.pest && CLUB_DOG_ROOMS.has(l.room))
    }
    for (const i of pests) {
      const l = levels[i]
      assert.ok(i >= 3 && !l.boss && !l.gossip && !l.club && l.room !== HAUNTED_ROOM && !l.dog && CLUB_PEST_ROOMS[l.room])
    }
    const officeUrinals = levels.filter((l) => l.gossip && URINAL_FIXTURES.includes(l.fixture)).length
    const stationaryOffice = levels.filter((l) => l.gossip && !l.move).length
    const allUrinals = levels.filter((l) => URINAL_FIXTURES.includes(l.fixture)).length
    assert.equal(officeUrinals, Math.min(3, stationaryOffice), `office urinals seed=${seed}`)
    assert.ok(allUrinals >= 6, `total urinals=${allUrinals} seed=${seed}`)
    totalUrinalStages += allUrinals
  }
  assert.ok(totalUrinalStages / SEEDS.length >= 8)
  // Endless also serves club rooms and curved urinals
  const endless = Array.from({ length: 80 }, (_, i) => levelAt(TOTAL_LEVELS + i, 145, 'en', CLUB_ORDER))
  assert.ok(endless.some((l) => l.club), 'endless includes club')
  assert.ok(endless.filter((l) => URINAL_FIXTURES.includes(l.fixture)).length >= 10, 'endless includes urinals')
})

test('Mr. Sleep appears in 100% of v7 campaigns and asks "How am I?" in all 6 languages', () => {
  const mens = [...BOSS_STAGES, ...RESTROOM_STAGES]
  for (const seed of SLEEP_SEEDS) {
    const levels = stages(seed)
    assert.ok(mens.some((i) => levels[i].boss?.who === SLEEPER), 'missing Mr. Sleep seed ' + seed)
  }
  const match = {
    en: /how am i/i,
    es: /c[oó]mo estoy/i,
    zh: /我.*怎么样/,
    ja: /僕[、は]?どう|元気/,
    pt: /como eu estou|como estou/i,
    id: /apa kabarku|bagaimana kabarku/i,
  }
  for (const lang of LANGS) {
    const lines = VISIT[lang].sleeperAsk
    assert.equal(lines.length, 16, lang)
    assert.equal(new Set(lines).size, 16, lang + ' unique')
    const howAmI = lines.filter((s) => match[lang].test(s))
    assert.ok(howAmI.length >= 8, `${lang} howAmI=${howAmI.length}`)
  }
})

test('every v7 horror mood stage trembles, matches predict(), and stays clearable', () => {
  let checked = 0
  let solvedOne = false
  for (const seed of SEEDS.slice(0, 30)) {
    for (let i = 0; i < TOTAL_LEVELS; i++) {
      const l = levelAt(i, seed, 'en', CLUB_ORDER)
      if (l.boss || l.mood !== 'horror') continue
      checked++
      if (l.room === HAUNTED_ROOM) assert.equal(l.fright, true)
      else assert.equal(l.fright, 'horror', `seed=${seed} stage=${i}`)
      const f = frightOf(l, 1.3)
      assert.ok(Math.abs(f.angle) > 0.01 || Math.abs(f.speed) > 0.001, 'non-zero frightOf')
      const peakAngle = Math.max(...Array.from({ length: 120 }, (_, k) => Math.abs(frightOf(l, k * 0.1).angle)))
      assert.ok(peakAngle > 2.5, `horror angle tremble peak=${peakAngle}`)
      const g = new Game(i, false, null, { seed, orderVersion: CLUB_ORDER })
      const p0 = pose(g, 1.3, true, true)
      assert.ok(p0.shotAngle !== null && Number.isFinite(p0.shotAngle))
      // Predict matches live first terminal hit at t=1.3
      const guide = predict(l, 1.3, 46, 68, 104)
      const d = launch(46, 68, 104, 0, l, 1.3)
      let hit
      for (let k = 0; !hit && k < 540; k++) {
        const res = fly(d, l, 1.3 + k * STEP)
        if (res && !res.bounced) hit = res
      }
      if (hit) {
        assert.equal(hit.type, guide.type)
        assert.ok(Math.hypot(d.x - guide.path.at(-1).x, d.y - guide.path.at(-1).y) < 1e-8)
      }
      if (!solvedOne && !l.club && !l.pest && !l.dog) {
        play(g)
        assert.ok(g.ended && g.accuracy >= g.level.goals[0], `horror clearable seed=${seed} stage=${i} acc=${g.accuracy}`)
        solvedOne = true
      }
    }
  }
  assert.ok(checked >= 30 && solvedOne)
})

test('ranking, result, and pause dialogs show Best Score only with zero SR point grinding', () => {
  const d = career({ bestScore: 4782, bestStreak: 3 })
  const g = new Game(2, false, 'smart', { seed: 5 })
  g.level.goals = [50, 68, 85]
  Object.assign(g, { ended: true, hits: 140, score: { points: 2326, time: 12, runScore: 4782, streak: 3, bestScore: 4782, newBest: true, bottles: 3, supports: 3 } })
  const res = results(g, d, 'en')
  assert.match(res, /Best Score: 4,782/)
  assert.match(res, /NEW BEST!/)
  assert.doesNotMatch(res, /\bSR\b|PROMOTED|Bronze|sr-result/)
  const rnk = ranking(d, true, 'en')
  assert.match(rnk, /Best Score/)
  assert.match(rnk, /title-badge/)
  assert.doesNotMatch(rnk, /Skill Rank|sr-card|sr-spark/)
  const pm = pauseMenu(g, true, 'en', d)
  assert.match(pm, /Best Score/)
  assert.doesNotMatch(pm, /Skill rank|\bSR\b/)
})

test('clubDizzy is deterministic, zero outside clubs, matches predict(), and club rooms clear', () => {
  assert.deepEqual(clubDizzy({ room: 4 }, 2.5), { angle: 0, speed: 0, roll: 0, dx: 0, dy: 0 })
  for (const room of CLUB_PLACES) {
    const g = new Game(10, false, null, { seed: 7, orderVersion: CLUB_ORDER, place: room })
    assert.ok(g.level.club && g.level.drunk >= 0.78 && !g.level.move)
    assert.deepEqual(clubDizzy(g.level, 3.2), clubDizzy(g.level, 3.2))
    assert.ok(Math.abs(clubDizzy(g.level, 1.4).angle) > 0 || Math.abs(clubDizzy(g.level, 1.4).roll) > 0)
    const guide = predict(g.level, 2.0, 47, 68, 104)
    const d = launch(47, 68, 104, 0, g.level, 2.0)
    let hit
    for (let k = 0; !hit && k < 540; k++) {
      const res = fly(d, g.level, 2.0 + k * STEP)
      if (res && !res.bounced) hit = res
    }
    if (hit) {
      assert.equal(hit.type, guide.type, 'room ' + room)
      assert.ok(Math.hypot(d.x - guide.path.at(-1).x, d.y - guide.path.at(-1).y) < 1e-8, 'room ' + room)
    }
    const gPlay = new Game(10, false, null, { seed: 7, orderVersion: CLUB_ORDER, place: room })
    gPlay.level.goals = [50, 50, 50]
    play(gPlay)
    assert.ok(gPlay.ended && gPlay.accuracy >= 50, `club ${room} acc=${gPlay.accuracy}`)
  }
})

test('Sounds.club schedules EDM beat nodes when unmuted and stops cleanly', () => {
  const s = new Sounds()
  let osc = 0, filters = 0
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {} })
  s.ctx = {
    state: 'running',
    currentTime: 10,
    createOscillator: () => (osc++, { type: '', frequency: param(), connect(n) { return n }, start() {}, stop() {} }),
    createGain: () => ({ gain: param(), connect(n) { return n } }),
    createBiquadFilter: () => (filters++, { type: '', frequency: param(), Q: param(), connect(n) { return n } }),
    createBufferSource: () => ({ buffer: null, loop: false, connect(n) { return n }, start() {}, stop() {} }),
  }
  s.output = {}
  s.noise = {}
  s.on = true
  s.club(124)
  s.ctx.currentTime += 0.3
  s.club(124)
  s.ctx.currentTime += 0.3
  s.club(124)
  assert.ok(s.clubBpm === 124 && osc > 0 && filters > 0)
  const beforeStop = osc
  s.stopClub()
  assert.equal(s.clubBpm, 0)
  s.club(0)
  assert.equal(osc, beforeStop)
})
