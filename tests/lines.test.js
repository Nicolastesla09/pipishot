import test from 'node:test'
import assert from 'node:assert/strict'
import { CHATTER, SPEECH, pickChatter } from '../src/character.js'
import { createPicker } from '../src/picker.js'
import { Game } from '../src/game.js'
import { wrapSpeech } from '../src/wrap.js'
import { LANGS } from '../src/i18n.js'

const BIG = ['win', 'lose', 'perfect']
const NEEDED = ['win', 'lose', 'perfect', 'barely', 'nearMiss', 'streak', 'bank', 'bossBeaten',
  'revive', 'drink', 'bossBlock', 'dog', 'pest', 'quake', 'lid', 'ghost', 'lowWater', 'hurry',
  'tauntAim', 'tauntSelf', 'idle']

const memory = () => {
  const data = new Map()
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) }
}
const seeded = (seed) => () => (seed = (seed * 48271) % 2147483647) / 2147483647

test('every category has a large pool of distinct lines in every language', () => {
  const keys = Object.keys({ ...CHATTER.en, ...SPEECH.en }).sort()
  for (const key of NEEDED) assert.ok(keys.includes(key), key)
  for (const lang of LANGS) {
    const all = { ...CHATTER[lang], ...SPEECH[lang] }
    assert.deepEqual(Object.keys(all).sort(), keys, lang)
    for (const key of keys) {
      assert.equal(new Set(all[key]).size, all[key].length, `${lang}.${key} has duplicates`)
      assert.ok(all[key].length >= (BIG.includes(key) ? 30 : 20), `${lang}.${key}: ${all[key].length}`)
    }
  }
})

test('shuffle bag: no repeat inside a cycle, nor across its boundary', () => {
  const pool = ['a', 'b', 'c', 'd', 'e', 'f', 'g']
  const pick = createPicker(memory())
  const rand = seeded(7)
  let previous
  for (let cycle = 0; cycle < 30; cycle++) {
    const seen = pool.map(() => pick('k', pool, rand))
    assert.equal(new Set(seen).size, pool.length, 'cycle ' + cycle)
    assert.notEqual(seen[0], previous)
    previous = seen.at(-1)
  }
})

test('shuffle bag: persists across a reload and is deterministic with an injected RNG', () => {
  const pool = Array.from({ length: 30 }, (_, i) => 'line ' + i)
  const storage = memory()
  const before = createPicker(storage)
  const rand = seeded(3)
  const first = Array.from({ length: 18 }, () => before('k', pool, rand))
  const after = createPicker(storage)
  const rest = Array.from({ length: 12 }, () => after('k', pool, rand))
  assert.equal(new Set([...first, ...rest]).size, 30)
  const run = () => {
    const pick = createPicker(memory()), r = seeded(11)
    return Array.from({ length: 40 }, () => pick('k', pool, r))
  }
  assert.deepEqual(run(), run())
})

test('shuffle bag: survives blocked or corrupt storage', () => {
  const broken = { getItem: () => '{nonsense', setItem: () => { throw new Error('quota') } }
  const pick = createPicker(broken)
  assert.notEqual(pick('k', ['a', 'b'], () => 0), pick('k', ['a', 'b'], () => 0))
  assert.equal(createPicker(null)('k', ['only']), 'only')
})

test('in-game lines come from the bag of their language', () => {
  const seen = new Set()
  for (let i = 0; i < CHATTER.zh.idle.length; i++) seen.add(pickChatter('idle', 'zh'))
  assert.equal(seen.size, CHATTER.zh.idle.length)
})

test('end-of-stage quote follows how the stage went', () => {
  const g = new Game(0, false, null, { lang: 'zh' })
  g.bursts = 3
  g.spent = 40
  assert.equal(g.winKind, 'win')
  g.spent = 180
  assert.equal(g.winKind, 'barely')
  g.streak = 2
  assert.equal(g.winKind, 'streak')
  g.bursts = 1
  assert.equal(g.winKind, 'perfect')
  g.bankHits = 1
  assert.equal(g.winKind, 'bank')
  g.level.boss = {}
  assert.equal(g.winKind, 'bossBeaten')
  g.hits = 0
  assert.equal(g.loseKind, 'lose')
  g.hits = g.level.goals[0] * 2 - 2
  assert.equal(g.loseKind, 'nearMiss')
  g.endSpeech(g.loseKind)
  assert.ok(SPEECH.zh.nearMiss.includes(g.endQuote))
})

test('speech bubbles wrap words and Chinese characters instead of squeezing', () => {
  const measure = (s) => [...s].length * 10
  for (const text of ['The quick brown stickman jumps over the lazy porcelain bowl today',
    '马桶表示我在这儿呢你到底在看哪里啊兄弟，醒醒。', 'ちょっと待って、「便器」がこっちを見ている気がする。ヒャッ！']) {
    const rows = wrapSpeech(text, 120, measure)
    assert.ok(rows.length > 1)
    for (const row of rows) assert.ok(measure(row) <= 130 && !/^[，。！？、」ッャっょ]|「$/.test(row), row)
    assert.equal(rows.join('').replace(/\s/g, ''), text.replace(/\s/g, ''))
  }
  assert.deepEqual(wrapSpeech('稳了！', 120, measure), ['稳了！'])
})
