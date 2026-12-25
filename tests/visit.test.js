// Readable bubbles, and the men's-room stages where someone walks in to talk.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { VISIT, CHATTER, readTime } from '../src/character.js'
import { bossSchedule, visitSchedule, visitClock, visitOf, eavesdrop, bossTremble, roleOf, personOf, VISIT_BLOCK, IT_SILENCE, IT_STEP, CURLY } from '../src/boss.js'
import { BOSS_STAGES, RESTROOM_STAGES, levelAt } from '../src/levels.js'
import { STEP, REAL_M, dimsOf } from '../src/physics.js'
import { pose } from '../src/rig.js'
import { LANGS, t } from '../src/i18n.js'

const words = (s) => s.split(/\s+/).filter(Boolean).length
const chars = (s) => [...s.replace(/\s/g, '')].length
// Characters in Chinese and Japanese, words elsewhere.
const short = (s, lang) => ({ zh: chars(s) <= 13, ja: chars(s) <= 18 })[lang] ?? words(s) <= 7
// A game on a men's-room stage; BOSS_STAGES[4] is boss level 5, so two visits.
const make = (opts = {}, index = BOSS_STAGES[0]) => new Game(index, false, null, { seed: 1, orderVersion: 2, ...opts })
const run = (g, until, each = () => {}) => {
  while (g.time < until - STEP / 2 && !g.ended) {
    g.step()
    each()
  }
}

test('read time: a moment to notice, then each word or Chinese character, within bounds', () => {
  assert.equal(readTime('Yes.', 'en'), 3.2)
  assert.ok(Math.abs(readTime('one two three four five six seven', 'en') - 3.66) < 1e-9)
  assert.ok(Math.abs(readTime('一二三四五六七八九十一二三', 'zh') - 3.86) < 1e-9)
  assert.equal(readTime('word '.repeat(40), 'es'), 6.5)
})

test('visit lines: enough of them, all short enough to read within the block, in every language', () => {
  const least = { visitBossAsk: 40, visitColleagueAsk: 40, visitReply: 40, visitBye: 12, ideadAsk: 45, ideadReply: 15, ideadBye: 6 }
  for (const lang of LANGS) {
    for (const [key, list] of Object.entries(VISIT[lang])) {
      assert.equal(new Set(list).size, list.length, `${lang}.${key} has duplicates`)
      assert.ok(list.length >= (least[key] || 1), `${lang}.${key}: ${list.length}`)
      if (key === 'itSet') continue
      for (const line of list) {
        assert.ok(short(line, lang), `${lang}.${key}: ${line}`)
        assert.ok(readTime(line, lang) <= VISIT_BLOCK, `${lang}.${key}: ${line}`)
      }
    }
    assert.equal(VISIT[lang].itSet.length, 10)
    for (const set of VISIT[lang].itSet) {
      const lines = set.split('|')
      assert.equal(lines.length, 4, set)
      for (const line of lines) assert.ok({ zh: chars(line) <= 8, ja: chars(line) <= 10 }[lang] ?? words(line) <= 3, `${lang}: ${line}`)
    }
  }
  assert.deepEqual(VISIT.en.itSet[0].split('|'), ['Block AI.', 'Block Skynet.', 'Block all.', 'Block me.'])
  const own = [...VISIT.en.visitReply, ...VISIT.en.greetIt].join(' ')
  for (const phrase of ['Ya ya', "That's right", 'Great great', 'Excellent', "Yes, I'm phin", 'Mi good', 'how am I doing?'])
    assert.ok(own.includes(phrase), phrase)
  for (const line of ['New stage, new idead!', 'Can you find my cousin a job?', 'Heard your family works at ABC Corp?'])
    assert.ok(VISIT.en.ideadAsk.includes(line), line)
  assert.ok(VISIT.en.ideadFamily.some((line) => /family/.test(line)))
})

test('the visit schedule: one visit at boss levels 1-2, two from level 3, spaced out, inside the clock', () => {
  for (let level = 1; level <= 5; level++)
    for (const variant of [0, 1, 2])
      for (const who of [variant, 6, 7]) {
        const boss = visitOf({ variant, level, who })
        const visits = visitSchedule(boss)
        assert.equal(visits.length, level >= 3 ? 2 : 1)
        assert.equal(visits[0].door, 3)
        for (const v of visits) {
          assert.ok(v.stop - v.door >= 0.8)
          assert.equal(v.free - v.stop, VISIT_BLOCK)
        }
        if (visits[1]) assert.ok(visits[1].door - visits[0].free >= 7 - 1e-9)
        const clock = visitClock(boss, 25)
        const watched = bossSchedule({ variant, level }).reduce((sum, [a, b]) => sum + b - a, 0)
        assert.ok(clock - visits.length * VISIT_BLOCK >= 25 - watched - 1e-9, `level ${level}: ${clock}`)
        assert.ok(clock >= visits.at(-1).free)
      }
})

test('a visitor blocks the stream for exactly four seconds, and nothing trembles while nobody is there', () => {
  for (const index of [BOSS_STAGES[0], BOSS_STAGES[4], RESTROOM_STAGES[0]]) {
    const g = make({ visit: true }, index)
    const visits = visitSchedule(g.level.boss)
    assert.equal(g.level.timeLimit, visitClock(g.level.boss, levelAt(index, 1, 'en', 2).timeLimit ?? 25))
    let blocked = 0,
      cut = false
    run(g, visits.at(-1).gone + 1, () => {
      if (g.shotBlock !== 'visitWait') {
        if (!g.firing && g.spent < 20) g.tap(true)
        return
      }
      blocked++
      cut ||= !g.firing
      const spent = g.spent
      g.tap(true)
      assert.equal(g.spent, spent)
      assert.equal(g.firing, false)
    })
    assert.ok(cut)
    assert.ok(Math.abs(blocked * STEP - visits.length * VISIT_BLOCK) <= 2 * STEP * visits.length, blocked * STEP)
    for (const v of visits) {
      assert.equal(bossTremble(g.level, v.door - 0.1), 0)
      assert.equal(bossTremble(g.level, v.gone + 0.1), 0)
      assert.notEqual(bossTremble(g.level, v.stop + 1), 0)
    }
  }
})

// Play a whole stage in silence, checking the rules every bubble obeys.
function listen(g) {
  let ask = null,
    speech = null
  const shown = []
  while (!g.ended) {
    g.step()
    assert.ok(!(g.askUp && g.talking), `two bubbles at ${g.time}: ${g.ask?.text} / ${g.speech.text}`)
    if (g.ask && g.ask !== ask) shown.push({ ...g.ask, time: g.time, object: g.ask, by: 'visitor' })
    if (g.speech.text && g.speech !== speech) {
      // A line gives way before its read time only to the hurry call, or to him.
      if (speech && speech.until - speech.started > 0 && g.speech.started < speech.started + readTime(speech.text, g.lang) - STEP)
        assert.ok(g.speech.priority >= 4, `${speech.text} -> ${g.speech.text}`)
      shown.push({ ...g.speech, time: g.time, by: 'stickman' })
    }
    ask = g.ask
    speech = g.speech
  }
  return shown
}

test('one bubble at a time, each long enough to read, greeting first and by role', () => {
  const roles = { 0: 'greetBoss', 4: 'greetColleague', 5: 'greetCaretaker', 6: 'greetIdead', 7: 'greetIt' }
  for (const lang of LANGS)
    for (const [who, greeting] of Object.entries(roles))
      for (const index of [BOSS_STAGES[0], BOSS_STAGES[4]]) {
        const g = make({ visit: Number(who), lang }, index)
        const shown = listen(g)
        const first = shown.find((s) => s.by === 'stickman')
        assert.ok(VISIT[lang][greeting].includes(first.text), `${who}: ${first.text}`)
        const question = shown.find((s) => s.by === 'visitor')
        assert.ok(first.time < question.time && first.until <= question.started + STEP, first.text)
        for (const s of shown.filter((s) => s.by === 'stickman'))
          assert.ok(s.until - s.started >= readTime(s.text, lang) - 1e-9, s.text)
        for (const s of shown.filter((s) => s.by === 'visitor' && !s.lines))
          assert.ok(s.object.until - s.started >= Math.min(VISIT_BLOCK, readTime(s.text, lang)) - 1e-9, s.text)
      }
  assert.equal(t('en', 'role' + roleOf(6)), 'Team Leader Mr. Idead')
})

test('on glance stages the boss is greeted, then asks without talking over anyone', () => {
  for (const lang of LANGS)
    for (const index of [...BOSS_STAGES, ...RESTROOM_STAGES]) {
      const g = make({ lang }, index)
      const shown = listen(g)
      assert.ok(VISIT[lang].greetBoss.includes(shown[0].text), shown[0].text)
      const question = shown.find((s) => s.by === 'visitor')
      // The curly man has his own question, slogan and all.
      const asks = personOf(g.level.boss) === CURLY ? VISIT[lang].curlyAsk : CHATTER[lang].bossAsk
      assert.ok(asks.includes(question.text), question.text)
      assert.ok(question.until - question.started >= readTime(question.text, lang) - 1e-9)
    }
})

test('Mr. Idead: a new idead every time, and the family costs no extra time', () => {
  const asked = []
  for (let i = 0; i < 20; i++) {
    const g = make({ visit: 6, family: false }, BOSS_STAGES[4])
    asked.push(...listen(g).filter((s) => s.by === 'visitor' && s.kind === 'ask').map((s) => s.text))
  }
  assert.equal(new Set(asked).size, asked.length)
  for (const family of [true, false]) {
    const g = make({ visit: 6, family })
    let blocked = 0
    run(g, visitSchedule(g.level.boss)[0].gone, () => (blocked += g.shotBlock ? 1 : 0))
    assert.equal(g.visit.family, family)
    assert.ok(Math.abs(blocked * STEP - VISIT_BLOCK) <= 2 * STEP)
  }
  const g = make({ visit: 6 }, BOSS_STAGES[4])
  const [first, second] = visitSchedule(g.level.boss)
  run(g, first.stop)
  assert.equal(g.visit.family, false)
  run(g, second.stop)
  assert.equal(g.visit.family, true)
})

test('the IT man stares, then blocks line by line while the stickman eavesdrops', () => {
  const g = make({ visit: 7 }, BOSS_STAGES[4])
  const visits = visitSchedule(g.level.boss)
  const sets = []
  for (const v of visits) {
    run(g, v.stop + STEP * 2)
    assert.equal(g.shotBlock, 'eavesdropWait')
    assert.equal(g.ask.text, '...')
    for (let n = 1; n <= 4; n++) {
      run(g, v.stop + IT_SILENCE + (n - 1) * IT_STEP + 0.1)
      assert.equal(g.ask.text.split('\n').length, n)
    }
    assert.ok(g.askUp && g.ask.until - g.talk >= readTime(g.ask.lines.join(' '), 'en') - 0.2)
    sets.push(g.ask.lines)
    const spent = g.spent
    g.tap(true)
    assert.equal(g.spent, spent)
    assert.equal(eavesdrop(g.level.boss, g.time).big, true)
    assert.equal(pose(g, g.time).mood, 'eavesdrop')
    run(g, v.free + 0.05)
    assert.equal(g.shotBlock, '')
    assert.equal(eavesdrop(g.level.boss, g.time), null)
  }
  assert.deepEqual(sets[0], ['Block AI.', 'Block Skynet.', 'Block all.', 'Block me.'])
  assert.notDeepEqual(sets[1], sets[0])
  // Colleagues gossip too, with the small ear; a boss does not get one.
  const colleague = make({ visit: 4 })
  assert.equal(eavesdrop(colleague.level.boss, visitSchedule(colleague.level.boss)[0].stop + 1).big, false)
  assert.equal(eavesdrop(make({ visit: 0 }).level.boss, 8), null)
})

test('in a men\'s room he is the size of the office people; elsewhere and in trials he is as before', () => {
  const g = make()
  const p = pose(g, 1, false)
  const top = ((-p.head[1] + 32.5 * p.headScale) * REAL_M) / 100
  assert.ok(top > 1.45 && top < 1.65, `${top} m`)
  assert.ok(p.shoulders[1] > p.head[1] && p.backFoot[1] === -10 && p.frontFoot[1] === -10)
  assert.deepEqual(p.grip, [-4.5, -dimsOf(g.level).oy * 100 + 1.5])

  // A stage with no urinal keeps the cartoon build.
  const plain = pose(new Game(0, false, null, { seed: 1 }), 1, false)
  assert.deepEqual([plain.headScale, plain.thick], [1, 1])
  assert.equal(Math.round(plain.hip[1]), -81)

  // A trial's recorded shots collide with the adult build it was made with.
  const trial = pose({ ...g, level: { ...g.level, fixed: true } }, 1, false)
  assert.deepEqual([trial.headScale, trial.thick], [0.87, 1])
  assert.ok(trial.hip[1] < -90)
})
