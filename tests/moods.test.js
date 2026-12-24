import test from 'node:test'
import assert from 'node:assert/strict'
import { MOOD_LINES, MOTIFS, SHADE_MAX, shadeAlpha, lampAlpha, gagAt, GAGS, gradeMood, drawMood, sadFall } from '../src/moods.js'
import { MOODS } from '../src/places.js'
import { CHATTER } from '../src/character.js'
import { LANGS } from '../src/i18n.js'
import { Game } from '../src/game.js'
import { Sounds } from '../src/audio.js'
import { levelAt, PLACES_ORDER, FULL_CAMPAIGN_ORDER } from '../src/levels.js'

test('every mood has its own lines in every language, short enough for a bubble', () => {
  assert.deepEqual(Object.keys(MOOD_LINES), MOODS)
  for (const lang of LANGS) {
    const all = []
    for (const key of Object.values(MOOD_LINES)) {
      const lines = CHATTER[lang][key]
      assert.ok(lines.length >= 24, `${lang}.${key}: ${lines.length}`)
      for (const line of lines) assert.ok([...line].length <= (['zh', 'ja'].includes(lang) ? 24 : 44), line)
      all.push(...lines)
    }
    assert.equal(new Set(all).size, all.length, lang + ' shares a line between moods')
  }
})

test('horror light and the sad lamp change under twice a second, never go black, hold still on request', () => {
  for (const alpha of [(t, motion) => shadeAlpha('horror', t, motion), lampAlpha]) {
    const starts = []
    let moving = false
    for (let i = 1; i < 60 * 240; i++) {
      const change = Math.abs(alpha(i / 60, true) - alpha((i - 1) / 60, true)) > 1e-6
      if (change && !moving) starts.push(i / 60)
      moving = change
    }
    assert.ok(starts.length > 20, 'it does change')
    for (let i = 2; i < starts.length; i++) assert.ok(starts[i] - starts[i - 2] > 1, 'three changes within a second at ' + starts[i])
    assert.equal(new Set(Array.from({ length: 300 }, (_, i) => alpha(i * 0.37, false))).size, 1)
  }
  for (let t = 0; t < 240; t += 0.05) assert.ok(shadeAlpha('horror', t) <= SHADE_MAX && SHADE_MAX <= 0.35)
  for (const mood of ['comic', 'calm', 'sad', undefined]) assert.equal(shadeAlpha(mood, 3), 0)
})

test('comic gags come now and then, one at a time, and take turns', () => {
  const kinds = new Set()
  let on = 0
  for (let t = 0; t < 130; t += 0.5) {
    const gag = gagAt(4, t)
    if (!gag) continue
    on++
    kinds.add(gag.kind)
    assert.ok(gag.k >= 0 && gag.k < 1)
  }
  assert.equal(kinds.size, GAGS.length)
  assert.ok(on > 40 && on < 160)
  assert.ok(['petals', 'rain'].includes(sadFall(2)) && sadFall(12) === 'rain')
})

test('stages without a mood are left exactly as they were', () => {
  const untouched = new Proxy({}, { get: (_, k) => assert.fail('canvas used: ' + String(k)), set: () => assert.fail('canvas set') })
  for (const mood of [undefined, '', 'calm']) gradeMood(untouched, 800, 600, mood, 3)
  drawMood(untouched, {}, { level: {} })
  for (let i = 0; i < 30; i++) assert.equal(levelAt(i, 5, 'en', FULL_CAMPAIGN_ORDER).mood, undefined)
})

// The same shot with and without a mood lands the same drops: only the words differ.
const shot = (mood) => {
  const g = new Game(3, true, null, { lang: 'en', rand: () => 0.5 })
  if (mood) g.level.mood = mood
  g.angle = 46
  g.power = 66
  g.tap(true)
  for (let i = 0; i < 240; i++) g.step()
  return [g.hits, g.spent, g.accuracy, g.drops.map((d) => [d.x, d.y])]
}
test('no mood changes the physics', () => {
  const plain = shot()
  for (const mood of MOODS) assert.deepEqual(shot(mood), plain, mood)
})

test('he remarks on the mood from his own pool, and not the same line twice over', () => {
  for (const mood of MOODS) {
    const said = []
    for (let stage = 0; stage < 8; stage++) {
      const g = new Game(0, true, null, { lang: 'es' })
      g.level.mood = mood
      let last = ''
      for (let i = 0; i < 120 * 45; i++) {
        g.step()
        if (g.speech.text !== last && CHATTER.es[MOOD_LINES[mood]].includes(g.speech.text)) said.push(g.speech.text)
        last = g.speech.text
      }
    }
    assert.ok(said.length >= 16, mood + ' ' + said.length)
    const pool = CHATTER.es[MOOD_LINES[mood]].length
    assert.equal(new Set(said.slice(0, pool)).size, Math.min(said.length, pool), mood)
  }
  assert.ok(levelAt(0, 11, 'en', PLACES_ORDER).mood)
})

test('motifs are quiet, and nothing sounds when muted', () => {
  for (const motif of Object.values(MOTIFS)) {
    assert.ok(motif.every >= 8)
    for (const [, , , volume] of motif.notes) assert.ok(volume <= 0.04)
  }
  const played = []
  let drones = 0
  const audio = new Sounds(true)
  audio.ctx = { state: 'running', currentTime: 0 }
  audio.output = { gain: { setTargetAtTime() {} } }
  audio.tone = (f) => played.push(f)
  audio.hum = () => (drones++, { gain: { gain: { setTargetAtTime() {} } }, oscs: [{ stop: () => drones-- }] })
  audio.mood('horror')
  assert.equal(drones, 1)
  audio.ctx.currentTime = 7
  audio.mood('horror')
  assert.ok(played.length > 0)
  audio.on = false
  audio.mood('horror')
  assert.equal(drones, 0)
  played.length = 0
  audio.ctx.currentTime = 100
  for (const mood of MOODS) audio.mood(mood)
  assert.equal(played.length, 0)
})
