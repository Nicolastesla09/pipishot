import test from 'node:test'
import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { Sounds, HORROR_FILES, SCARE_FILES, BED_LOOP } from '../src/audio.js'

// A context that only notes what was asked of it. `log` holds every source started and stopped.
function fake() {
  const log = []
  const param = () => {
    const p = { value: 1, calls: [] }
    for (const name of ['setTargetAtTime', 'setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime', 'cancelScheduledValues'])
      p[name] = (...a) => p.calls.push([name, ...a])
    return p
  }
  const node = (extra) => ({ connect: (to) => to, ...extra })
  const ctx = {
    state: 'running',
    currentTime: 0,
    createGain: () => node({ gain: param() }),
    createBufferSource: () => {
      const s = node({ start: (at, offset) => log.push({ s, at, offset }), stop: (at) => (s.stopped = at) })
      return s
    },
    createOscillator: () => node({ frequency: param(), start() {}, stop() {} }),
  }
  const audio = new Sounds(true)
  audio.ctx = ctx
  audio.output = node({ gain: param() })
  const buffer = (name, lead = 0) => ({ name, sampleRate: 1000, getChannelData: () => Float32Array.from({ length: 100 }, (_, i) => (i < lead ? 0 : 0.5)) })
  const ready = () => {
    audio.clips = { bed: { buffer: buffer('bed') }, near: { buffer: buffer('near') }, lunge: { buffer: buffer('lunge', 40) } }
  }
  const started = (name) => log.filter((e) => e.s.buffer?.name === name)
  return { audio, ctx, log, ready, started }
}
const near = { phase: 'near', start: 9 }
const lunge = { phase: 'lunge', start: 13.6 }
const settle = () => new Promise((done) => setTimeout(done, 5))

test('the bed fades in, loops inside the buffer, fades out and goes on where it was', () => {
  const { audio, ctx, ready, started } = fake()
  ready()
  audio.mood('horror')
  audio.mood('horror')
  assert.equal(started('bed').length, 1)
  const [{ s, offset }] = started('bed')
  assert.deepEqual([s.loop, s.loopStart, s.loopEnd, offset], [true, ...BED_LOOP, BED_LOOP[0]])
  assert.equal(audio.drone ?? null, null)
  ctx.currentTime = 70
  audio.mood('')
  assert.ok(Math.abs(s.stopped - 70.45) < 1e-9)
  audio.mood('horror')
  assert.equal(started('bed')[1].offset, BED_LOOP[0] + 14) // 70 s into a 56 s loop
})

test('each of her sounds starts once, and the bed is silent just before the scream', () => {
  const { audio, ctx, ready, started } = fake()
  ready()
  audio.mood('horror')
  audio.haunt(null, null)
  for (let i = 0; i < 5; i++) audio.haunt(near, near)
  // Paused in the middle and resumed: no frames while paused, the same phase after.
  audio.mood('')
  audio.mood('horror')
  audio.haunt(near, near)
  assert.equal(started('near').length, 1)
  audio.haunt(null, lunge)
  assert.deepEqual(audio.bed.duck.calls.at(-1).slice(0, 2), ['setTargetAtTime', 0])
  assert.equal(started('lunge').length, 0)
  ctx.currentTime = 20
  audio.haunt(lunge, lunge)
  audio.haunt(lunge, null)
  assert.equal(started('lunge').length, 1)
  const [shot] = started('lunge')
  assert.equal(shot.at, 20)
  assert.ok(Math.abs(shot.offset - 0.038) < 1e-9, 'the silence at the front of the file is skipped')
  assert.deepEqual(audio.bed.duck.calls.at(-1), ['setTargetAtTime', 1, 21.4, 0.5])
  // A retry of the stage plays it all again; frames that skip straight to the lunge still scream.
  audio.haunt(null, null)
  audio.haunt(lunge, lunge)
  assert.equal(started('lunge').length, 2)
})

test('muted: nothing sounds, and unmuting mid-phase does not start it late', () => {
  const { audio, ready, log } = fake()
  ready()
  audio.on = false
  audio.mood('horror')
  audio.haunt(lunge, lunge)
  audio.on = true
  audio.haunt(lunge, lunge)
  assert.equal(log.length, 0)
})

test('files are fetched only for a horror stage, once; a failure keeps the drone and motif', async (t) => {
  const asked = []
  let ok = false
  t.mock.method(globalThis, 'fetch', async (url) => (asked.push(url), { ok, status: 404, arrayBuffer: async () => new ArrayBuffer(8) }))
  const { audio, ctx } = fake()
  ctx.decodeAudioData = (data, done) => done({ sampleRate: 1000, getChannelData: () => new Float32Array(1) })
  const tones = []
  audio.tone = (f) => tones.push(f)
  audio.mood('sad')
  await settle()
  assert.equal(asked.length, 0)
  audio.mood('horror')
  await settle()
  audio.mood('horror')
  assert.deepEqual(asked, Object.values(HORROR_FILES))
  assert.ok(audio.drone && !audio.bed)
  ctx.currentTime = 7
  audio.mood('horror')
  assert.ok(tones.length, 'the creak')
  // Back online: the next horror stage gets the bed, and later ones ask for nothing.
  ok = true
  audio.mood('')
  audio.mood('horror')
  await settle()
  audio.mood('horror')
  assert.ok(audio.bed && !audio.drone)
  audio.mood('')
  audio.mood('horror')
  await settle()
  assert.equal(asked.length, 6)
})

test('the files fit', () => {
  const size = Object.values(HORROR_FILES).reduce((sum, path) => sum + statSync(new URL('../art/' + path, import.meta.url)).size, 0)
  assert.ok(size < 700 * 1024, String(size))
})

test('an act\'s sounds are fetched for its cast, once, and the chair creaks only with the stream', async (t) => {
  const asked = []
  t.mock.method(globalThis, 'fetch', async (url) => (asked.push(url), { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }))
  const { audio, ctx, log } = fake()
  ctx.decodeAudioData = (data, done) => done({ name: 'x', duration: 2, sampleRate: 1000, getChannelData: () => new Float32Array(1) })
  const game = { level: { mood: 'horror', x: 6.4, room: 7 }, cast: ['@', 'rocker'], time: 4, motion: true, ended: false, watch: { on: false } }
  audio.stage(game)
  audio.stage(game)
  await settle()
  assert.deepEqual(asked, [...Object.values(HORROR_FILES), SCARE_FILES.creak])
  audio.stage(game)
  const loops = () => log.filter((e) => e.offset === 0.06)
  assert.equal(loops().length, 0)
  game.watch.on = true
  audio.stage(game)
  audio.stage(game)
  assert.equal(loops().length, 1)
  assert.equal(loops()[0].s.loop, true)
  game.watch.on = false
  audio.stage(game)
  assert.ok('stopped' in loops()[0].s)
})
