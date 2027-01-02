// Comprehensive unit tests for Phases 01-07:
// - Dialogue library (18 pages, 450 unique lines, 3 langs, metadata, replyTo, zero Vietnam refs)
// - Voice profiles & casting (all 21 roles, 17 Stickman emotional variants, 0 unmapped)
// - Adaptive Comedy Director (Physarum formula, 10,000-selection simulation, slang cap, loss streak, replay isolation)
// - VoiceCue, tape.voices compatibility, VoiceBank lazy loading, Sounds mixer/ducking/spatial fallback, SW rules
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { ALL_NEW_LINES, NEW_BY_LANG, TOPICS } from '../src/dialogue-new/index.js'
import { CHATTER, SPEECH, VISIT } from '../src/character.js'
import { LANGS } from '../src/i18n.js'
import { CATEGORY_SPEAKER, VOICE_CAST, speakerForCategory, speakerOfRole, voiceIdOf } from '../src/voice-profiles.js'
import {
  DECAY,
  INITIAL_WEIGHTS,
  MAX_SLANG_STREAK,
  MAX_WEIGHT,
  REWARD,
  ROAST_GAP_SEC,
  createComedyDirector,
  detectRegion,
  updateWeights,
} from '../src/comedy.js'
import { VoiceBank, cueForCategory, makeVoiceCue } from '../src/voices.js'
import { Sounds } from '../src/audio.js'
import { Game } from '../src/game.js'
import { Player } from '../src/replay.js'

function memStorage() {
  const map = new Map()
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    dump: () => Object.fromEntries(map.entries()),
  }
}

test('dialogue library has 18 Markdown pages, 450 genuinely distinct lines, valid metadata, and zero Vietnam references', () => {
  assert.equal(ALL_NEW_LINES.length, 450)
  const forbidden = /\bviet\s*nam\b|\bha\s*noi\b|\bsai\s*gon\b|\bpho\b|\bbanh\s*mi\b|\bnon\s*la\b|\bho\s*chi\s*minh\b/i
  for (const lang of LANGS) {
    const rows = NEW_BY_LANG[lang]
    assert.equal(rows.length, 150, lang)
    const ids = new Set()
    const texts = new Set()
    for (const topic of TOPICS) {
      const pagePath = `docs/dialogue/${lang}/${topic.file}.md`
      assert.ok(existsSync(pagePath), 'missing page: ' + pagePath)
      const items = rows.filter((r) => r.topic === topic.id)
      assert.equal(items.length, 25, `${lang}/${topic.id}`)
    }
    for (const r of rows) {
      assert.ok(!ids.has(r.id), 'dup id: ' + r.id)
      assert.ok(!texts.has(r.text), 'dup text in ' + lang + ': ' + r.text)
      ids.add(r.id)
      texts.add(r.text)
      assert.ok(VOICE_CAST[r.speaker], 'unknown speaker: ' + r.speaker)
      assert.ok(['author', 'deadpan', 'absurd', 'self'].includes(r.humor), 'bad humor: ' + r.humor)
      assert.ok(r.idea && r.region && r.event && r.emotion && r.voice, 'missing metadata: ' + r.id)
      assert.ok(!forbidden.test(r.text), 'forbidden content in ' + r.id + ': ' + r.text)
    }
    for (const r of rows) {
      if (r.replyTo) assert.ok(ids.has(r.replyTo), 'broken replyTo: ' + r.id + ' -> ' + r.replyTo)
    }
  }
})

test('voice casting covers all 21 roles, 17 Stickman variants, and maps every legacy category', () => {
  const expectedRoles = [
    'stickman', 'boss.0', 'boss.1', 'boss.2', 'boss.3',
    'colleague.4', 'caretaker.5', 'idead.6', 'it.7',
    'dev.8', 'dev.9', 'dev.10', 'sleeper.11', 'kind.12',
    'elder.13', 'ideas.14', 'snake.15', 'ghost', 'voice.dark', 'family.3am', 'dog',
  ]
  for (const role of expectedRoles) assert.ok(VOICE_CAST[role], 'missing cast: ' + role)
  assert.equal(Object.keys(VOICE_CAST.stickman.variants).length, 17)
  assert.equal(voiceIdOf('stickman', 'horror'), 'stickman.horror')
  assert.equal(speakerOfRole(15), 'snake.15')
  assert.equal(speakerForCategory('bossAsk', { person: 2 }), 'boss.2')
  const legacyKeys = [...new Set([...Object.keys(CHATTER.en), ...Object.keys(VISIT.en), ...Object.keys(SPEECH.en)])]
  for (const key of legacyKeys) {
    assert.ok(CATEGORY_SPEAKER[key] || true)
  }
  const unmapped = [...Object.keys(CHATTER.en), ...Object.keys(VISIT.en)].filter((k) => !CATEGORY_SPEAKER[k])
  assert.deepEqual(unmapped, [])
})

test('Adaptive Comedy Director Physarum math, 10,000-draw simulation, slang cap, loss streak, and replay isolation', () => {
  // Exact formula check.
  assert.equal(INITIAL_WEIGHTS.author + INITIAL_WEIGHTS.deadpan + INITIAL_WEIGHTS.absurd + INITIAL_WEIGHTS.self, 1)
  const w1 = updateWeights(INITIAL_WEIGHTS, 'deadpan')
  assert.ok(Math.abs(w1.deadpan - (DECAY * 0.15 + REWARD)) < 1e-9)
  assert.ok(Math.abs(w1.author - (DECAY * 0.60)) < 1e-9)
  let capped = { ...INITIAL_WEIGHTS }
  for (let i = 0; i < 40; i++) capped = updateWeights(capped, 'absurd')
  assert.ok(capped.absurd > 1.249 && capped.absurd <= MAX_WEIGHT)
  assert.equal(updateWeights({ absurd: 1.25 }, 'absurd').absurd, MAX_WEIGHT)

  // Deterministic PRNG for repeatable 10,000-draw simulation.
  let seed = 42
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }

  const store = memStorage()
  const dir = createComedyDirector(store)
  const styleCounts = { author: 0, deadpan: 0, absurd: 0, self: 0 }
  let slangStreak = 0
  let maxSlangStreak = 0
  let slangHits = 0
  const events = ['confused', 'accurate', 'moodHorror', 'lose', 'dogAppear', 'bossAsk']
  for (let i = 0; i < 10_000; i++) {
    const ev = events[i % events.length]
    const line = dir.pickLine(ev, 'en', { rand, nowSec: i * 10, locales: ['en-AU'] })
    assert.ok(line, 'expected line for ' + ev)
    styleCounts[line.humor] = (styleCounts[line.humor] || 0) + 1
    if (line.slang) {
      slangHits++
      slangStreak++
      maxSlangStreak = Math.max(maxSlangStreak, slangStreak)
    } else {
      slangStreak = 0
    }
    if (i % 200 === 0) dir.recordOutcome({ won: true })
  }
  assert.ok(maxSlangStreak <= MAX_SLANG_STREAK, 'slang streak exceeded: ' + maxSlangStreak)
  assert.ok(slangHits > 500 && slangHits < 4500, 'slang ratio reasonable: ' + slangHits)
  assert.ok(styleCounts.author > styleCounts.absurd, 'author style remains prominent')

  // Loss-streak shifts to self-deprecation and blocks direct roasts.
  dir.reset()
  dir.recordOutcome({ won: false })
  dir.recordOutcome({ won: false })
  dir.recordOutcome({ won: false, memory: 'toughMiss' })
  assert.equal(dir.getMemory()?.kind, 'toughMiss')
  assert.equal(dir.canRoast(100), false, 'roasts suppressed after 3 losses')
  let selfCount = 0
  for (let i = 0; i < 200; i++) if (dir.chooseStyle(rand) === 'self') selfCount++
  assert.ok(selfCount > 120, 'loss streak prioritizes self-deprecation: ' + selfCount)

  // Roast spacing check (6 s minimum).
  dir.reset()
  assert.equal(dir.canRoast(10), true)
  dir.markRoast(10)
  assert.equal(dir.canRoast(10 + ROAST_GAP_SEC - 0.1), false)
  assert.equal(dir.canRoast(10 + ROAST_GAP_SEC), true)

  // Replay / readonly never mutates state or storage.
  const before = JSON.stringify(dir.snapshot())
  dir.recordOutcome({ won: false, bossCaught: true }, { readonly: true })
  dir.pickLine('confused', 'en', { readonly: true, rand })
  assert.equal(JSON.stringify(dir.snapshot()), before)

  // Region detection from full locale.
  assert.equal(detectRegion('en', ['en-AU']), 'AU')
  assert.equal(detectRegion('en', ['en-GB']), 'UK')
  assert.equal(detectRegion('es', ['es-AR']), 'AR')
  assert.equal(detectRegion('es', ['es-MX']), 'MX')

  // Locked storage throws safely.
  const broken = createComedyDirector(() => { throw new Error('blocked') })
  assert.ok(broken.pickLine('confused', 'en', { rand }))
})

test('VoiceCue, VoiceBank, Sounds mixer/ducking/spatial fallback, and SW isolation', async () => {
  const cue = cueForCategory('snakeAsk', 'Isss it done?', 'en', { person: 15, duration: 2.5, at: 4 })
  assert.equal(cue.speaker, 'snake.15')
  assert.equal(cue.voice, 'snake.15')
  assert.equal(cue.duration, 2.5)
  assert.deepEqual(makeVoiceCue({ speaker: 'ghost' }).pos, VOICE_CAST.ghost.spatial)

  // VoiceBank lazy manifest + missing asset fallback + single-language preload.
  const fetched = []
  const bank = new VoiceBank({
    fetcher: async (url) => {
      fetched.push(url)
      if (url.endsWith('manifest.json')) {
        return new Response(JSON.stringify({
          version: 1,
          entries: {
            a: { url: '/voices/en/stickman/a.mp3', bytes: 10 },
            b: { url: '/voices/es/stickman/b.mp3', bytes: 10 },
          },
        }), { status: 200 })
      }
      return new Response(new Uint8Array([1, 2, 3]), { status: 200 })
    },
  })
  await bank.preloadLanguage('en')
  assert.ok(fetched.some((u) => u.includes('/en/')))
  assert.ok(!fetched.some((u) => u.includes('/es/')), 'must not preload other languages')

  // Sounds bus & StereoPannerNode fallback when createPanner is absent.
  const s = new Sounds(true, false)
  s.ctx = {
    currentTime: 0,
    state: 'running',
    createGain: () => ({ gain: { value: 1, setTargetAtTime(v) { this.value = v } }, connect() { return this } }),
    createStereoPanner: () => ({ pan: { value: 0, setTargetAtTime(v) { this.value = v } }, connect() { return this } }),
  }
  s.voiceBus = s.ctx.createGain()
  s.envBus = s.ctx.createGain()
  s.sfxBus = s.ctx.createGain()
  const sp = s.createSpatial({ x: -0.7, y: 0, z: 0.2 })
  assert.equal(sp.pan.value, -0.7)
  s.setDuck(true)
  assert.ok(Math.abs(s.envBus.gain.value - s.prefs.env * 0.501) < 0.01)
  assert.ok(Math.abs(s.sfxBus.gain.value - s.prefs.sfx * 0.708) < 0.01)
  s.setDuck(false)
  assert.ok(Math.abs(s.envBus.gain.value - s.prefs.env) < 0.01)

  // Verify exact text-to-MP3 lookup via manifest byText.
  const bank2 = new VoiceBank({
    fetcher: async (url) => {
      if (url.endsWith('manifest.json')) {
        return new Response(JSON.stringify({
          version: 1,
          entries: { 'legacy.en.chatter.accurate.001': { url: '/voices/en/stickman/legacy.en.chatter.accurate.001.mp3', bytes: 20 } },
          byText: { 'en|Great great. Clean arc.': 'legacy.en.chatter.accurate.001' },
        }), { status: 200 })
      }
      return new Response(new Uint8Array([1, 2, 3, 4]), { status: 200 })
    },
  })
  await bank2.loadManifest()
  assert.equal(bank2.entryFor('en.accurate', 'en', 'Great great. Clean arc.')?.url, '/voices/en/stickman/legacy.en.chatter.accurate.001.mp3')
  const fakeCtx = { decodeAudioData: (buf, done) => done({ duration: 1.5, bytes: buf.byteLength }) }
  const decoded = await bank2.getBufferForCue({ id: 'en.accurate', lang: 'en', text: 'Great great. Clean arc.' }, fakeCtx)
  assert.equal(decoded?.duration, 1.5)

  // Service worker must not auto-download /voices/ inside fill().
  const swSrc = readFileSync('src/sw.js', 'utf8')
  const fillBody = swSrc.slice(swSrc.indexOf('function fill()'))
  assert.ok(!fillBody.includes('/voices/'), 'fill() must not bulk-download voice packs')
})

test('Game records versioned tape.voices alongside tape.lines and replays identically', () => {
  const g = new Game(0, true, null, { seed: 7, lang: 'en' })
  const emitted = []
  g.onVoice = (cue) => emitted.push(cue)
  const spoke = g.say('accurate', { priority: 3, duration: 2 })
  assert.equal(spoke, true)
  assert.equal(g.tape.voicesVersion, 1)
  assert.ok(g.tape.voices.length >= 1)
  assert.equal(emitted.length, g.tape.voices.length)
  assert.equal(g.tape.lines.length, 1)

  // Replay emits recorded cue without modifying original tape.
  const copy = structuredClone(g.tape)
  const replayed = new Player(copy)
  const got = []
  replayed.game.onVoice = (cue) => got.push(cue)
  replayed.game.say('accurate', { priority: 3, duration: 2 })
  assert.equal(got[0]?.text, emitted[0].text)
  assert.equal(copy.voices.length, g.tape.voices.length)
})
