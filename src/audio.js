// Short filtered noise bursts supply the splash, ambient weather, billiards bounce,
// flush chime, separate from the score chimes, plus mobile haptic vibration feedback.
import { MOTIFS } from './moods.js'
import { hauntAt, actOf } from './haunt.js'
import { isHaunted } from './hazards.js'
import { VoiceBank, loadAudioPrefs, saveAudioPrefs } from './voices.js'

const DUCK_ENV = 0.501 // -6 dB
const DUCK_SFX = 0.708 // -3 dB

// The horror stages' recorded sound (tools/horror_sound.py), fetched only when one begins.
export const HORROR_FILES = { bed: 'sound/horror-bed.mp3', near: 'sound/ghost-near.mp3', lunge: 'sound/ghost-lunge.mp3' }
// The acts' own, one file each, fetched when a stage is dealt one that needs it.
export const SCARE_FILES = Object.fromEntries(
  ['scratch', 'crack', 'box', 'laugh', 'breath', 'creak', 'knock', 'heart', 'whisper', 'scream'].map((name) => [name, 'sound/scare-' + name + '.mp3']),
)
export const ACT_SOUNDS = {
  crawler: ['scratch', 'crack', 'scream'], doll: ['box', 'laugh', 'scream'], tall: ['breath', 'whisper'], hands: ['crack', 'breath'],
  rocker: ['creak'], dummies: ['crack', 'whisper', 'scream'], door: ['knock', 'creak'], shadow: ['whisper'], eyes: ['whisper', 'heart'],
  other: ['heart'], words: ['whisper'],
}
// Which part of which act starts what.
export const CUES = {
  'crawler.swing': 'scratch', 'crawler.ceil': 'crack', 'doll.sit': 'box', 'doll.gone': 'laugh', 'tall.near': 'breath', 'tall.over': 'whisper',
  'hands.hands': 'crack', 'hands.arm': 'breath', 'dummies.one': 'crack', 'dummies.two': 'crack', 'dummies.three': 'crack',
  'dummies.four': 'crack', 'dummies.five': 'whisper', 'door.knock': 'knock', 'door.open': 'creak', 'shadow.turn': 'whisper',
  'eyes.one': 'whisper', 'eyes.many': 'heart', 'other.turn': 'heart', 'words.say': 'whisper',
}
// Parts heard in silence: the bed stops for them.
const SILENT_PARTS = ['hush', 'face', 'smile']
// The part of the bed's buffer that loops, s: one whole period, clear of the decoder's edges.
export const BED_LOOP = [0.5, 56.5]
const BED_IN = 2 // s of fade when the bed starts
const BED_OUT = 0.4
const DUCKED = 1.4 // s the bed stays silent from the start of the scream

export class Sounds {
  constructor(enabled, haptics = true) {
    this.on = enabled
    this.haptics = haptics
    this.power = 0
    this.lastVibe = 0
    this.lastFlowVibe = 0
    this.ambient = null
    this.ambientWeatherType = 'calm'
    this.quake = null
    this.clips = {} // name -> { buffer, failed }
    this.bed = null
    this.bedAt = BED_LOOP[0] // where in its loop the bed goes on from
    this.shots = new Set()
    this.hauntKey = ''
    this.prefs = loadAudioPrefs()
    this.voiceBank = new VoiceBank()
    this.activeVoice = null // { source, gain, panner, cue, token }
    this.voiceToken = 0
    this.ducking = false
  }
  setVolumes(next = {}) {
    this.prefs = {
      voice: Number.isFinite(next.voice) ? Math.max(0, Math.min(1, next.voice)) : this.prefs.voice,
      env: Number.isFinite(next.env) ? Math.max(0, Math.min(1, next.env)) : this.prefs.env,
      sfx: Number.isFinite(next.sfx) ? Math.max(0, Math.min(1, next.sfx)) : this.prefs.sfx,
    }
    saveAudioPrefs(this.prefs)
    this.applyBusGains()
  }
  applyBusGains() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    if (this.voiceBus) this.voiceBus.gain.setTargetAtTime(this.prefs.voice, t, 0.03)
    if (this.envBus) this.envBus.gain.setTargetAtTime(this.prefs.env * (this.ducking ? DUCK_ENV : 1), t, this.ducking ? 0.04 : 0.18)
    if (this.sfxBus) this.sfxBus.gain.setTargetAtTime(this.prefs.sfx * (this.ducking ? DUCK_SFX : 1), t, this.ducking ? 0.04 : 0.18)
  }
  setDuck(on) {
    if (!!on === this.ducking) return
    this.ducking = !!on
    this.applyBusGains()
  }
  // Spatial panner node: HRTF PannerNode when supported, StereoPannerNode fallback.
  createSpatial(pos = { x: 0, y: 0, z: 0 }) {
    const c = this.ctx
    if (!c) return null
    const x = Math.max(-1, Math.min(1, pos?.x || 0))
    const y = Math.max(-1, Math.min(1, pos?.y || 0))
    const z = Math.max(-1, Math.min(1, pos?.z ?? 0))
    if (typeof c.createPanner === 'function') {
      const p = c.createPanner()
      p.panningModel = 'HRTF'
      p.distanceModel = 'inverse'
      p.refDistance = 1
      p.maxDistance = 8
      p.rolloffFactor = 1.2
      if (p.positionX) {
        p.positionX.value = x
        p.positionY.value = y
        p.positionZ.value = z
      } else if (p.setPosition) p.setPosition(x, y, z)
      return p
    }
    if (typeof c.createStereoPanner === 'function') {
      const sp = c.createStereoPanner()
      sp.pan.value = x
      return sp
    }
    return null
  }
  updateSpatial(node, pos) {
    if (!node || !this.ctx || !pos) return
    const t = this.ctx.currentTime
    const x = Math.max(-1, Math.min(1, pos.x || 0))
    const y = Math.max(-1, Math.min(1, pos.y || 0))
    const z = Math.max(-1, Math.min(1, pos.z ?? 0))
    if (node.positionX) {
      node.positionX.setTargetAtTime(x, t, 0.05)
      node.positionY.setTargetAtTime(y, t, 0.05)
      node.positionZ.setTargetAtTime(z, t, 0.05)
    } else if (node.pan) {
      node.pan.setTargetAtTime(x, t, 0.05)
    }
  }
  setVoicePosition(pos) {
    if (this.activeVoice?.panner) this.updateSpatial(this.activeVoice.panner, pos)
  }
  cancelVoices() {
    this.voiceToken++
    if (!this.activeVoice) return this.setDuck(false)
    const { source, gain } = this.activeVoice
    this.activeVoice = null
    try {
      gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02)
      source.stop(this.ctx.currentTime + 0.08)
    } catch {}
    this.setDuck(false)
  }
  // Single main voice channel: cancels any overlapping voice, ducks env (-6 dB) and sfx (-3 dB).
  async playVoiceCue(cue, { rate = 1 } = {}) {
    if (!cue || !this.on || !this.ctx || this.ctx.state !== 'running') return false
    const token = ++this.voiceToken
    if (this.activeVoice) {
      const prev = this.activeVoice
      this.activeVoice = null
      try {
        prev.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02)
        prev.source.stop(this.ctx.currentTime + 0.08)
      } catch {}
    }
    const buffer = await this.voiceBank.getBufferForCue(cue, this.ctx)
    if (!buffer || token !== this.voiceToken || !this.on || this.ctx.state !== 'running') {
      if (token === this.voiceToken) this.setDuck(false)
      return false
    }
    const c = this.ctx
    const source = c.createBufferSource()
    source.buffer = buffer
    // Keep natural speech speed even during slow motion replays (clamped gently).
    source.playbackRate.value = Math.max(0.85, Math.min(1.15, rate))
    const gain = c.createGain()
    gain.gain.value = 1
    const panner = this.createSpatial(cue.pos)
    source.connect(gain)
    if (panner) gain.connect(panner).connect(this.voiceBus || this.output)
    else gain.connect(this.voiceBus || this.output)
    const active = { source, gain, panner, cue, token }
    this.activeVoice = active
    this.setDuck(true)
    source.onended = () => {
      if (this.activeVoice === active) {
        this.activeVoice = null
        this.setDuck(false)
      }
    }
    source.start(c.currentTime)
    return true
  }
  // Fetch and decode a horror file, once. A failure is tried again when a horror stage next begins.
  load(name) {
    const old = this.clips[name]
    if (old && !old.failed) return
    const clip = (this.clips[name] = { buffer: null, failed: false })
    const ctx = this.ctx
    Promise.resolve()
      .then(() => fetch(HORROR_FILES[name] || SCARE_FILES[name]))
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status))
        return res.arrayBuffer()
      })
      .then((data) => new Promise((done, fail) => ctx.decodeAudioData(data, done, fail)?.catch?.(fail)))
      .then((buffer) => (clip.buffer = buffer))
      .catch(() => (clip.failed = true))
  }
  startBed(buffer) {
    const c = this.ctx,
      t = c.currentTime
    const source = c.createBufferSource(),
      duck = c.createGain(),
      fade = c.createGain()
    source.buffer = buffer
    source.loop = true
    source.loopStart = BED_LOOP[0]
    source.loopEnd = BED_LOOP[1]
    fade.gain.value = 0
    fade.gain.setValueAtTime(0, t)
    fade.gain.linearRampToValueAtTime(1, t + BED_IN)
    source.connect(duck).connect(fade).connect(this.output)
    source.start(t, this.bedAt)
    this.bed = { source, duck: duck.gain, fade: fade.gain, since: t, from: this.bedAt, held: false }
  }
  stopBed() {
    if (!this.bed) return
    const { source, fade, since, from } = this.bed,
      t = this.ctx.currentTime
    const [start, end] = BED_LOOP
    this.bedAt = start + ((from - start + t - since) % (end - start))
    this.bed = null
    try {
      const now = fade.value
      fade.cancelScheduledValues(t)
      fade.setValueAtTime(now, t)
      fade.linearRampToValueAtTime(0, t + BED_OUT)
      source.stop(t + BED_OUT + 0.05)
    } catch {}
  }
  // A one-off of hers, from the first sound in the file: whatever silence the decoder left is skipped.
  shot(name) {
    const buffer = this.clips[name]?.buffer
    if (!buffer || !this.on || !this.output || this.ctx?.state !== 'running') return
    const data = buffer.getChannelData(0)
    let first = 0
    while (first < data.length && Math.abs(data[first]) < 0.01) first++
    const c = this.ctx,
      source = c.createBufferSource(),
      gain = c.createGain()
    source.buffer = buffer
    source.connect(gain).connect(this.output)
    const shot = { source, gain: gain.gain }
    this.shots.add(shot)
    source.onended = () => this.shots.delete(shot)
    source.start(c.currentTime, Math.max(0, first / buffer.sampleRate - 0.002))
  }
  hush() {
    for (const { source, gain } of this.shots) {
      try {
        gain.setTargetAtTime(0, this.ctx.currentTime, 0.03)
        source.stop(this.ctx.currentTime + 0.15)
      } catch {}
    }
    this.shots.clear()
  }
  // All of a stage's own sound, called every frame: its mood, and her. None for a turn that is over or
  // for no turn at all.
  stage(game) {
    const live = game && !game.ended
    this.mood(live ? (isHaunted(game.level) ? 'horror' : game.level.mood) : '')
    const haunted = (ahead) => (live ? hauntAt(game.level, game.time + ahead, game.motion, game.cast) : null)
    // Once for each cast: a failure waits for the next one.
    if (live && this.moodName === 'horror' && game.cast && game.cast !== this.loaded) {
      this.loaded = game.cast
      for (const entry of game.cast) for (const name of ACT_SOUNDS[actOf(entry)] || []) this.load(name)
    }
    const h = haunted(0)
    this.haunt(h, haunted(0.09))
    this.still(h?.act === 'smile')
    this.creak(h?.act === 'rocker' && !!game.watch?.on)
    this.club(live && game.level.club && !this.stilled ? game.level.club.bpm || 124 : 0)
  }
  // Her chair, for as long as his stream runs.
  // Not one sound, while his smile is up.
  still(on) {
    if (!!on === !!this.stilled || !this.output) return
    this.stilled = !!on
    this.output.gain.setTargetAtTime(on || !this.on ? 0 : 0.76, this.ctx.currentTime, 0.004)
  }
  creak(on) {
    const buffer = this.clips.creak?.buffer
    if (!on || !buffer || !this.on || !this.output || this.ctx?.state !== 'running') {
      if (!this.chair) return
      try {
        this.chair.stop()
      } catch {}
      this.chair = null
      return
    }
    if (this.chair) return
    const source = (this.chair = this.ctx.createBufferSource())
    source.buffer = buffer
    source.loop = true
    // Clear of the silence the decoder leaves at the ends.
    source.loopStart = 0.06
    source.loopEnd = buffer.duration - 0.06
    source.connect(this.output)
    source.start(this.ctx.currentTime, 0.06)
  }
  // What she is doing (hauntAt in haunt.js), called every frame, and what she will be doing a moment
  // from now: the bed falls silent just before she lunges. Each sound starts once, however the frames
  // fall and even if the game is paused in the middle of it.
  haunt(h, soon) {
    const key = h ? (h.act || '') + h.phase + ':' + h.start : ''
    const lunge = h?.phase === 'lunge'
    const entered = key !== this.hauntKey
    this.hauntKey = key
    const bed = this.bed
    if (entered && lunge) {
      if (bed) {
        const t = this.ctx.currentTime
        bed.duck.cancelScheduledValues(t)
        bed.duck.setValueAtTime(bed.held ? 0 : 1, t)
        bed.duck.linearRampToValueAtTime(0, t + 0.008)
        bed.duck.setTargetAtTime(1, t + DUCKED, 0.5)
        bed.held = false
      }
      this.shot(h.act && h.act !== 'woman' ? 'scream' : 'lunge')
    } else if (entered && h) {
      if (h.phase === 'hush') this.hush()
      if (h.phase === 'near' && (!h.act || h.act === 'woman')) this.shot('near')
      else if (CUES[h.act + '.' + h.phase]) this.shot(CUES[h.act + '.' + h.phase])
    }
    if (!bed || lunge) return
    const hold = soon?.phase === 'lunge' || SILENT_PARTS.includes(h?.phase)
    if (hold === bed.held) return
    bed.held = hold
    bed.duck.setTargetAtTime(hold ? 0 : 1, this.ctx.currentTime, hold ? 0.008 : 0.2)
  }
  // Low rumble under an earthquake burst; `amount` 0..1, 0 stops it.
  rumble(amount) {
    const live = this.on && this.output && this.ctx?.state === 'running'
    if (!live || amount <= 0) {
      if (!this.quake) return
      try {
        this.quake.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08)
        this.quake.source.stop(this.ctx.currentTime + 0.4)
      } catch {}
      this.quake = null
      return
    }
    if (!this.quake) {
      this.quake = this.filtered(90, 0.9)
      this.quake.filter.type = 'lowpass'
      this.quake.gain.value = 0
      this.quake.source.loop = true
      this.quake.source.start()
    }
    this.quake.gain.setTargetAtTime(0.3 * amount, this.ctx.currentTime, 0.06)
  }
  // The stage's mood, called every frame; '' when there is none, or the game is not running.
  mood(name = '') {
    const live = this.on && this.output && this.ctx?.state === 'running'
    const wanted = live && MOTIFS[name] ? name : ''
    if (wanted !== this.moodName) {
      this.moodName = wanted
      this.stopDrone()
      this.stopBed()
      if (!wanted) return this.still(false), this.creak(false), this.hush(), this.stopClub()
      this.motifAt = this.ctx.currentTime + MOTIFS[wanted].first
      if (wanted === 'horror') for (const file in HORROR_FILES) this.load(file)
    }
    if (!wanted) return
    if (wanted === 'horror') {
      // The recorded bed stands in for the drone and creak, which stay for when it cannot be had.
      if (this.bed) return
      const buffer = this.clips.bed?.buffer
      if (buffer) {
        this.stopDrone()
        return this.startBed(buffer)
      }
      this.drone ||= this.hum([55, 82.6], 0.022)
    }
    if (this.ctx.currentTime < this.motifAt) return
    const motif = MOTIFS[wanted]
    this.motifAt = this.ctx.currentTime + motif.every
    for (const [freq, delay, dur, volume, type, end = freq] of motif.notes) this.tone(freq, dur, end, volume, delay, type)
  }
  // Synthesised 4-on-the-floor club/EDM loop synced to bpm; pure Web Audio, zero external files.
  club(bpm = 0) {
    const live = bpm > 0 && this.on && this.output && this.ctx?.state === 'running'
    if (!live) return this.stopClub()
    const stepLen = 60 / bpm / 2 // eighth-note pulse
    const now = this.ctx.currentTime
    if (this.clubBpm !== bpm) {
      this.clubBpm = bpm
      this.clubStep = 0
      this.clubAt = now
    }
    const bass = [55, 55, 65.41, 55, 49, 49, 41.2, 49] // A1 / C2 / G1 / E1 club progression
    const arp = [220, 261.63, 329.63, 261.63, 196, 246.94, 293.66, 246.94]
    while (this.clubAt < now + 0.14) {
      const s = this.clubStep % 8
      const delay = Math.max(0, this.clubAt - now)
      // Four-on-the-floor kick on even eighth notes (beats 1, 2, 3, 4)
      if (s % 2 === 0) this.tone(135, 0.14, 42, 0.044, delay, 'sine')
      // Crisp off-beat hi-hat
      if (s % 2 === 1 && this.noise) {
        try {
          const t = this.ctx.currentTime + delay
          const h = this.filtered(7500, 1.8)
          h.filter.type = 'highpass'
          h.gain.setValueAtTime(0.0001, t)
          h.gain.exponentialRampToValueAtTime(0.018, t + 0.004)
          h.gain.exponentialRampToValueAtTime(0.0001, t + 0.055)
          h.source.start(t, Math.random(), 0.065)
        } catch {}
      }
      // Subtle clap/snare on beats 2 & 4
      if ((s === 2 || s === 6) && this.noise) {
        try {
          const t = this.ctx.currentTime + delay
          const sn = this.filtered(1650, 0.9)
          sn.gain.setValueAtTime(0.0001, t)
          sn.gain.exponentialRampToValueAtTime(0.024, t + 0.005)
          sn.gain.exponentialRampToValueAtTime(0.0001, t + 0.08)
          sn.source.start(t, Math.random(), 0.09)
        } catch {}
      }
      // Bouncy minor bassline + soft neon synth arpeggio (kept <= 0.045 so SFX stay clear)
      this.tone(bass[s], stepLen * 0.85, bass[s] * 0.98, 0.032, delay, 'sawtooth')
      this.tone(arp[(this.clubStep + Math.floor(this.clubStep / 8)) % arp.length], stepLen * 0.72, arp[s], 0.014, delay, 'triangle')
      this.clubStep++
      this.clubAt += stepLen
    }
  }
  stopClub() {
    this.clubBpm = 0
    this.clubStep = 0
    this.clubAt = 0
  }
  stopDrone() {
    if (!this.drone) return
    this.drone.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1)
    for (const osc of this.drone.oscs) osc.stop(this.ctx.currentTime + 0.5)
    this.drone = null
  }
  // Two low sines left sounding, faded in.
  hum(freqs, volume) {
    const c = this.ctx,
      gain = c.createGain()
    gain.gain.value = 0
    gain.gain.setTargetAtTime(volume, c.currentTime, 1.2)
    gain.connect(this.output)
    const oscs = freqs.map((freq) => {
      const osc = c.createOscillator()
      osc.frequency.value = freq
      osc.connect(gain)
      osc.start()
      return osc
    })
    return { gain, oscs }
  }
  unlock() {
    if (!this.on) return
    try {
      if (!this.ctx) {
        const c = (this.ctx = new AudioContext())
        this.output = c.createGain()
        this.output.gain.value = 0.76
        // Mixing bus: voice / env / sfx -> output -> limiter (-1 dBTP) -> destination (+ tap for video clips).
        this.limiter = typeof c.createDynamicsCompressor === 'function' ? c.createDynamicsCompressor() : null
        if (this.limiter) {
          this.limiter.threshold.value = -1
          this.limiter.knee.value = 0
          this.limiter.ratio.value = 20
          this.limiter.attack.value = 0.003
          this.limiter.release.value = 0.15
          this.output.connect(this.limiter)
          this.limiter.connect(c.destination)
        } else {
          this.output.connect(c.destination)
        }
        this.voiceBus = c.createGain()
        this.envBus = c.createGain()
        this.sfxBus = c.createGain()
        this.voiceBus.connect(this.output)
        this.envBus.connect(this.output)
        this.sfxBus.connect(this.output)
        this.applyBusGains()
        // Listener anchored at player's viewpoint facing forward.
        const L = c.listener
        if (L?.positionX) {
          L.positionX.value = 0; L.positionY.value = 0; L.positionZ.value = 0
        }
        this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
        const data = this.noise.getChannelData(0)
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
    } catch {
      /* Audio is optional. */
    }
  }
  // The game's own sound as a track for a clip, or null when there is none to hear. Never a microphone.
  tap() {
    if (!this.on || !this.output || this.ctx?.state !== 'running') return null
    try {
      this.side ||= this.ctx.createMediaStreamDestination()
      ;(this.limiter || this.output).connect(this.side)
      return this.side.stream.getAudioTracks()[0] || null
    } catch {
      return null
    }
  }
  untap() {
    try {
      ;(this.limiter || this.output).disconnect(this.side)
    } catch {}
  }
  toggle() {
    this.on = !this.on
    this.unlock()
    if (!this.output) return
    this.output.gain.setTargetAtTime(this.on && !this.stilled ? 0.76 : 0, this.ctx.currentTime, 0.01)
    if (!this.on) {
      this.flow(0)
      this.ambientWeather('calm', 0)
      this.mood('')
      this.stopClub()
      this.cancelVoices()
    }
  }
  toggleHaptics() {
    this.haptics = !this.haptics
    if (this.haptics) this.vibrate([18], 0)
    return this.haptics
  }
  vibrate(pattern, minGap = 60) {
    if (!this.haptics) return
    try {
      if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
      if (minGap > 0 && now - this.lastVibe < minGap) return
      this.lastVibe = now
      navigator.vibrate(pattern)
    } catch {
      /* Haptics are optional. */
    }
  }
  filtered(center, q, bus = null) {
    const c = this.ctx,
      source = c.createBufferSource(),
      filter = c.createBiquadFilter(),
      gain = c.createGain()
    filter.type = 'bandpass'
    filter.Q.value = q
    filter.frequency.value = center
    source.buffer = this.noise
    source.connect(filter).connect(gain).connect(bus || this.sfxBus || this.output)
    return { source, filter, gain: gain.gain }
  }
  // Spatial procedural foley helpers (footsteps, dog panting, 3 AM snoring).
  footstep(pos = { x: 0.6, y: -0.6, z: 0.2 }) {
    if (!this.on || !this.ctx || this.ctx.state !== 'running' || !this.noise) return
    const t = this.ctx.currentTime
    const step = this.filtered(260 + Math.random() * 140, 1.4, this.sfxBus || this.output)
    const pan = this.createSpatial(pos)
    if (pan) {
      step.gain.value = 0
      step.source.disconnect()
      step.source.connect(step.filter).connect(pan)
      const g = this.ctx.createGain()
      pan.connect(g).connect(this.sfxBus || this.output)
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.08, t + 0.008)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09)
    } else {
      step.gain.setValueAtTime(0.0001, t)
      step.gain.exponentialRampToValueAtTime(0.08, t + 0.008)
      step.gain.exponentialRampToValueAtTime(0.0001, t + 0.09)
    }
    step.source.start(t, Math.random() * 1.5, 0.1)
  }
  snore(pos = { x: 0, y: 0.15, z: 1 }) {
    if (!this.on || !this.ctx || this.ctx.state !== 'running' || !this.noise) return
    const t = this.ctx.currentTime
    const s = this.filtered(150, 2.2, this.envBus || this.output)
    const pan = this.createSpatial(pos)
    if (pan) {
      s.source.disconnect()
      const g = this.ctx.createGain()
      s.source.connect(s.filter).connect(g).connect(pan).connect(this.envBus || this.output)
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.025, t + 0.35)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95)
    } else {
      s.gain.setValueAtTime(0.0001, t)
      s.gain.exponentialRampToValueAtTime(0.025, t + 0.35)
      s.gain.exponentialRampToValueAtTime(0.0001, t + 0.95)
    }
    s.source.start(t, 0, 1.0)
  }
  ambientWeather(weather = 'calm', windStrength = 0) {
    if (!this.output || !this.on || this.ctx?.state !== 'running') {
      if (this.ambient) {
        try {
          this.ambient.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08)
          this.ambient.source.stop(this.ctx.currentTime + 0.3)
        } catch {}
        this.ambient = null
        this.ambientWeatherType = 'calm'
      }
      return
    }
    const active = weather && weather !== 'calm'
    if (!active && Math.abs(windStrength) < 2) {
      if (this.ambient) {
        const t = this.ctx.currentTime
        this.ambient.gain.setTargetAtTime(0, t, 0.12)
        this.ambient.source.stop(t + 0.4)
        this.ambient = null
        this.ambientWeatherType = 'calm'
      }
      return
    }
    const t = this.ctx.currentTime
    const cfg = {
      wind: [520 + Math.min(480, Math.abs(windStrength) * 55), 2.4, 0.022],
      sandstorm: [900, 1.1, 0.032],
      cold: [640, 3.0, 0.02],
      heat: [340, 1.8, 0.016],
      fog: [260, 1.4, 0.014],
      // Rain hisses (high, wide band); snow is a hushed low whisper; a storm adds wind roar.
      rain: [1500, 0.8, 0.03],
      snow: [360, 3.2, 0.011],
      storm: [820 + Math.min(520, Math.abs(windStrength) * 48), 0.9, 0.046],
      lowgrav: [200, 4.4, 0.012],
      humid: [300, 1.5, 0.017],
      calm: [460, 2.2, 0.015],
    }[weather] || [460, 2.2, 0.015]
    if (!this.ambient) {
      this.ambient = this.filtered(cfg[0], cfg[1], this.envBus || this.output)
      this.ambient.gain.value = 0
      this.ambient.source.loop = true
      this.ambient.source.start()
    }
    this.ambientWeatherType = weather
    this.ambient.filter.frequency.setTargetAtTime(cfg[0], t, 0.18)
    this.ambient.filter.Q.setTargetAtTime(cfg[1], t, 0.18)
    this.ambient.gain.setTargetAtTime(cfg[2], t, 0.25)
  }
  flow(power) {
    if (!this.output) return
    if (!this.on) power = 0
    if (power > 0) {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
      if (!this.power) this.vibrate([12], 0)
      else if (now - this.lastFlowVibe > 165) {
        this.lastFlowVibe = now
        this.vibrate([5], 120)
      }
    }
    if (this.power === power) return
    this.power = power
    const t = this.ctx.currentTime
    if (!power) {
      if (!this.jet) return
      this.jet.gain.setTargetAtTime(0, t, 0.027)
      this.jet.source.stop(t + 0.22)
      this.jet = null
      return
    }
    if (!this.jet) {
      this.jet = this.filtered(2000, 1.5)
      this.jet.gain.value = 0
      this.jet.source.loop = true
      this.jet.source.start()
    }
    this.jet.filter.frequency.setTargetAtTime(1300 + power * 19, t, 0.05)
    this.jet.gain.setTargetAtTime(0.018 + 0.00038 * power, t, 0.036)
  }
  tone(freq, dur = 0.08, end = freq, volume = 0.04, delay = 0, type = 'sine') {
    if (!this.on || this.ctx?.state !== 'running') return
    const c = this.ctx,
      t = c.currentTime + delay
    const osc = c.createOscillator(),
      env = c.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t)
    osc.frequency.exponentialRampToValueAtTime(end, t + dur)
    env.gain.setValueAtTime(0.0001, t)
    env.gain.exponentialRampToValueAtTime(volume, t + 0.008)
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    osc.connect(env).connect(this.output)
    osc.start(t)
    osc.stop(t + dur)
  }
  surface(wet) {
    const c = this.ctx,
      t = c.currentTime
    const dur = 0.085 + Math.random() * 0.1
    const grain = this.filtered((wet ? 700 : 1600) + Math.random() * 1200, 0.91)
    grain.filter.frequency.exponentialRampToValueAtTime(wet ? 460 : 950, t + dur)
    grain.gain.setValueAtTime(0.0001, t)
    grain.gain.exponentialRampToValueAtTime(wet ? 0.15 : 0.1, t + 0.01)
    grain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    grain.source.start(t, Math.random() * 1.65, dur)
    if (wet)
      for (let i = 0; i < 3; i++) {
        const f = 315 + Math.random() * 680
        this.tone(
          f,
          0.043 + Math.random() * 0.052,
          f * 1.72,
          0.018 + Math.random() * 0.018,
          0.03 * i * Math.random(),
        )
      }
  }
  // Two soft knocks of the latch, then a short creak of the hinge.
  door() {
    this.tone(130, 0.07, 80, 0.07, 0, 'triangle')
    this.tone(110, 0.09, 70, 0.06, 0.11, 'triangle')
    this.tone(380, 0.32, 520, 0.018, 0.22, 'sawtooth')
  }
  flush() {
    if (!this.on || this.ctx?.state !== 'running') return
    const c = this.ctx,
      t = c.currentTime
    const dur = 0.42
    const s = this.filtered(380, 1.4)
    s.filter.frequency.exponentialRampToValueAtTime(1400, t + 0.14)
    s.filter.frequency.exponentialRampToValueAtTime(280, t + dur)
    s.gain.setValueAtTime(0.0001, t)
    s.gain.exponentialRampToValueAtTime(0.11, t + 0.06)
    s.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    s.source.start(t, 0, dur)
  }
  // Two little birds: quick rising whistles.
  chirp() {
    for (const [from, to, delay] of [[2100, 3300, 0], [2500, 3700, 0.11], [2200, 3000, 0.27], [2700, 3900, 0.36]])
      this.tone(from, 0.07, to, 0.035, delay, 'sine')
  }
  // Heads together: a few low syllables, hardly there.
  murmur() {
    for (let i = 0; i < 6; i++)
      this.tone(150 + 70 * Math.random(), 0.09, 120 + 60 * Math.random(), 0.012, i * 0.11, 'triangle')
  }
  // The snake: breath through the teeth, swelling and dying, with a flicker in it.
  hiss() {
    const t = this.ctx.currentTime
    const s = this.filtered(5200, 0.7)
    s.filter.frequency.exponentialRampToValueAtTime(7200, t + 0.9)
    s.gain.setValueAtTime(0.0001, t)
    s.gain.exponentialRampToValueAtTime(0.07, t + 0.12)
    s.gain.exponentialRampToValueAtTime(0.035, t + 0.55)
    s.gain.exponentialRampToValueAtTime(0.055, t + 0.7)
    s.gain.exponentialRampToValueAtTime(0.0001, t + 1.1)
    s.source.start(t, 0, 1.15)
  }
  play(event) {
    // Haptics run even when audio is muted so silent mobile users still feel feedback.
    if (event === 'splash') this.vibrate([8], 120)
    else if (event === 'miss') this.vibrate([14], 140)
    else if (event === 'bounce') this.vibrate([14, 22, 10], 80)
    else if (event === 'drink') this.vibrate([12, 25, 22], 0)
    else if (event === 'support') this.vibrate([10, 22, 16], 0)
    else if (event === 'head' || event === 'body' || event === 'leg') this.vibrate([32, 26, 32], 120)
    else if (event === 'star') this.vibrate([18, 25, 36], 0)
    else if (event === 'win') this.vibrate([28, 35, 28, 35, 75], 0)
    else if (event === 'lose') this.vibrate([65, 45, 115], 0)
    else if (event === 'click') this.vibrate([8], 0)
    else if (event === 'bark') this.vibrate([40, 30, 40], 300)
    else if (event === 'deny') this.vibrate([20], 300)
    else if (event === 'mop') this.vibrate([10], 0)
    else if (event === 'quake') this.vibrate([50, 40, 70, 40, 50], 500)

    if (!this.on || this.ctx?.state !== 'running') return
    if (event === 'splash' || event === 'miss') this.surface(event === 'splash')
    if (event === 'bounce') {
      // Crisp billiard cushion clack + watery ping
      const c = this.ctx,
        t = c.currentTime
      const click = this.filtered(2600, 3.2)
      click.gain.setValueAtTime(0.0001, t)
      click.gain.exponentialRampToValueAtTime(0.11, t + 0.004)
      click.gain.exponentialRampToValueAtTime(0.0001, t + 0.055)
      click.source.start(t, Math.random(), 0.06)
      this.tone(760, 0.08, 1180, 0.075, 0, 'triangle')
    }
    if (event === 'door') this.door()
    if (event === 'chirp') this.chirp()
    if (event === 'murmur') this.murmur()
    if (event === 'hiss') this.hiss()
    if (event === 'flush') this.flush()
    if (event === 'drink') {
      this.tone(560, 0.16, 1040, 0.075)
      this.tone(810, 0.19, 1320, 0.057, 0.13)
    }
    if (event === 'support') {
      this.tone(660, 0.12, 1320, 0.065)
      this.tone(990, 0.16, 1560, 0.05, 0.08)
    }
    if (event === 'leg') this.tone(250, 0.22, 890, 0.09, 0, 'triangle')
    if (event === 'body') this.tone(360, 0.18, 160, 0.09, 0, 'triangle')
    if (event === 'head') {
      this.tone(620, 0.15, 1300, 0.076)
      this.tone(990, 0.29, 250, 0.063, 0.12)
    }
    if (event === 'click') this.tone(490, 0.1, 680, 0.05)
    if (event === 'bark') {
      // Two quick "woof" growls: a falling saw plus a noise snap.
      for (const d of [0, 0.19]) {
        this.tone(420, 0.13, 190, 0.085, d, 'sawtooth')
        this.tone(210, 0.15, 120, 0.06, d, 'square')
      }
    }
    if (event === 'lid') this.tone(150, 0.09, 70, 0.08, 0, 'triangle')
    if (event === 'deny') this.tone(180, 0.16, 120, 0.07, 0, 'square')
    if (event === 'scrub' || event === 'wipe') {
      // Soapy scrub: a few rising hissy swishes.
      const c = this.ctx,
        t = c.currentTime
      const swish = (at, dur) => {
        const s = this.filtered(2200, 0.9)
        s.filter.frequency.exponentialRampToValueAtTime(900, t + at + dur)
        s.gain.setValueAtTime(0.0001, t + at)
        s.gain.exponentialRampToValueAtTime(0.07, t + at + 0.05)
        s.gain.exponentialRampToValueAtTime(0.0001, t + at + dur)
        s.source.start(t + at, Math.random() * 1.5, dur)
      }
      if (event === 'scrub') for (let i = 0; i < 2; i++) swish(i * 0.32, 0.20)
      else this.tone(880, 0.2, 1320, 0.05, 0, 'triangle')
    }
    if (event === 'star') {
      this.tone(987, 0.22, 987, 0.075)
      this.tone(1480, 0.26, 1480, 0.052, 0.08)
    }
    if (event === 'win') {
      this.flush()
      const tune = [523, 659, 784, 1046, 1318]
      tune.forEach((v, n) => this.tone(v, 0.34, v, 0.068, n * 0.095, 'triangle'))
      this.tone(1568, 0.45, 1568, 0.042, 0.46, 'sine')
    }
    if (event === 'lose') {
      const tune = [
        [370, 349],
        [311, 293],
        [261, 233],
        [220, 155],
      ]
      tune.forEach(([a, b], n) => this.tone(a, 0.29, b, 0.068, n * 0.19, 'triangle'))
    }
  }
}
