// The replay on show, and the clip made from it. Both are the same 9:16 picture: the turn drawn again
// by the stage, a camera, one line of text and the logo. Nothing of the page gets in: no controls, no
// names, no account.
import { Replay } from './replay.js'
import { MOMENTS } from './moments.js'
import { draw, film, openStudio, closeStudio } from './stage.js'
import { originOf, targetX } from './physics.js'
import { rt } from './replay-i18n.js'
import { FONT } from './fonts.js'
import { badgeOf, paintFace } from './badges.js'
import { wrapSpeech } from './wrap.js'
import { logo } from './icons.js'
import { remux } from './remux.js'

export const CLIP = { width: 720, height: 1280, fps: 30 }
const BITS = 4_000_000 // a minute stays near 30 MB
const KEEP = 1 // s filmed before a recording stopped early is worth keeping

// What this browser can really write, best first: H.264 opens everywhere. A bare "video/mp4" may hold
// anything, so it is only tried last.
export function clipFormat(sound, supported = (type) => MediaRecorder.isTypeSupported(type)) {
  const wanted = sound
    ? ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,opus', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4']
    : ['video/mp4;codecs=avc1.42E01F', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4']
  return wanted.find((type) => supported(type)) || ''
}
// The name follows the bytes: never an .mp4 that is not one.
export function clipName(kind, type) {
  const base = type.split(';')[0]
  return 'pipishot-' + kind.toLowerCase() + { 'video/mp4': '.mp4', 'video/webm': '.webm', 'image/png': '.png' }[base]
}

const mark = new Image()
mark.src = logo

function lettering(c, text, x, y, size, color) {
  c.font = '900 ' + size + 'px ' + FONT
  c.lineWidth = size * 0.24
  c.strokeStyle = '#0b0f16'
  c.strokeText(text, x, y)
  c.fillStyle = color
  c.fillText(text, x, y)
}

// The punchline appears with the moment, so what led to it is seen first.
export function paintWords(c, replay, facts, lang, always = false, badge = null) {
  const { width, height } = CLIP
  c.save()
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  if (always || replay.offset >= 0) {
    const text = rt(lang, replay.moment.kind)
    let size = 76,
      rows
    for (; ; size -= 4) {
      c.font = '900 ' + size + 'px ' + FONT
      rows = wrapSpeech(text, width - 90, (s) => c.measureText(s).width)
      if ((rows.length <= 2 && rows.every((row) => c.measureText(row).width <= width - 90)) || size <= 40) break
    }
    rows.forEach((row, i) => lettering(c, row, width / 2, 120 + i * size * 1.14, size, '#ffd91f'))
    const under = 120 + rows.length * size * 1.14 + 6
    lettering(c, facts, width / 2, under, 36, '#ffffff')
    if (badge) paintBadge(c, badge, lang, under + 34)
  }
  if (mark.complete && mark.naturalWidth) {
    const w = 190,
      h = (w * mark.naturalHeight) / mark.naturalWidth
    c.globalAlpha = 0.92
    c.drawImage(mark, (width - w) / 2, height - h - 36, w, h)
  }
  c.restore()
}

// The turn's title on a plate, with the face that goes with it.
function paintBadge(c, id, lang, top) {
  const text = rt(lang, 'b_' + id)
  let size = 42
  for (; size > 24; size -= 2) {
    c.font = '900 ' + size + 'px ' + FONT
    if (c.measureText(text).width <= CLIP.width - 250) break
  }
  const wide = c.measureText(text).width + 128,
    left = (CLIP.width - wide) / 2
  c.beginPath()
  c.roundRect(left, top, wide, 84, 42)
  c.fillStyle = '#0b0f16e6'
  c.fill()
  c.lineWidth = 4
  c.strokeStyle = '#ffd91f'
  c.stroke()
  paintFace(c, id, left + 14, top + 3, 76)
  c.textAlign = 'left'
  c.fillStyle = '#ffffff'
  c.fillText(text, left + 100, top + 44)
  c.textAlign = 'center'
}

// True figures of the turn, for the line under the punchline.
export function factsOf(game, lang) {
  const bits = []
  if (game.silent) bits.push(rt(lang, 'factNoise', { n: Math.round(game.silent.peak) }))
  if (game.moment?.bounces > 0) bits.push(rt(lang, 'factBounce', { n: game.moment.bounces }))
  bits.push(rt(lang, 'factAcc', { acc: game.accuracy }))
  return bits.join(' · ')
}

// Plays one turn's moment on a canvas, as often as asked, and records the turn.
export class Theatre {
  constructor({ audio, lang, changed }) {
    this.audio = audio
    this.lang = lang
    this.changed = changed // told whenever `state` moves on
    this.game = null
    this.state = 'idle' // idle, playing, recording, ended, ready
    this.file = null
    this.run = 0
    this.canvas = null
    this.since = 0 // when the recorder started
  }
  get open() {
    return !!this.game
  }
  show(game, canvas) {
    if (this.game !== game) {
      this.file = null
      this.note = ''
      this.state = 'idle'
      this.game = game
      openStudio(game)
    }
    this.attach(canvas)
  }
  // One canvas for as long as the theatre is open, put wherever the dialog is drawn: a recording goes
  // on filming it however often that happens.
  attach(slot) {
    this.canvas ||= Object.assign(document.createElement('canvas'), { id: slot.id, width: CLIP.width, height: CLIP.height })
    if (slot !== this.canvas) {
      for (const name of ['role', 'aria-label']) this.canvas.setAttribute(name, slot.getAttribute(name))
      slot.replaceWith(this.canvas)
    }
    this.out = this.canvas.getContext('2d')
  }
  close() {
    if (!this.game) return
    this.halt()
    const { game } = this
    this.game = this.replay = this.out = this.canvas = this.file = null
    this.state = 'idle'
    closeStudio(game)
  }
  halt() {
    this.run++
    this.audio.flow(0)
    this.audio.stage(null)
    this.audio.cancelVoices?.()
    const { recorder } = this
    this.recorder = null
    this.since = 0
    if (recorder && recorder.state !== 'inactive') recorder.stop()
    this.wake?.()
  }
  get filmed() {
    return this.since ? (performance.now() - this.since) / 1000 : 0
  }
  // Ends a recording where it stands and keeps it, if there is enough of it to keep.
  keep(why) {
    if (this.state !== 'recording' || !this.recorder || this.filmed < KEEP) return false
    // Already over, and only being put right: it is left to finish.
    if (this.recorder.state === 'inactive') return true
    this.cut = why
    this.recorder.stop()
    this.wake?.()
    return true
  }
  stop() {
    if (this.keep('ready')) return
    this.halt()
    this.move('ended')
  }
  move(state, note = '') {
    this.state = state
    this.note = note
    this.changed()
  }
  cue(whole = false) {
    this.halt()
    this.cut = ''
    this.replay = new Replay(this.game.tape, this.game.moment, this.game.motion, whole)
    return this.run
  }
  paint(always) {
    const { replay } = this
    const g = replay.game
    const m = draw(g)
    if (!m) return
    const { zoom } = MOMENTS[replay.moment.kind]
    const pair = [originOf(g.level, g.time).x - 0.75, targetX(g.level, g.time) + 1.15 * (g.level.scale || 1)]
    film(this.out, m, { x: replay.moment.x, y: replay.moment.y, zoom, push: replay.push, pair })
    paintWords(this.out, replay, factsOf(this.game, this.lang()), this.lang(), always || replay.held > 0, badgeOf(this.game))
  }
  // The next frame, or sooner if a recording is ended: a hidden page gets no frames.
  frame() {
    return new Promise((resolve) => {
      this.wake = resolve
      requestAnimationFrame(resolve)
    })
  }
  // Wind to the start, a slice per frame. False if something else took over meanwhile.
  async wind(run) {
    while (run === this.run && !this.replay.wind()) await this.frame()
    return run === this.run
  }
  // `begin` is called on the first painted frame. Resolves true when it played to the end, or when the
  // recording of it was ended and is to be kept.
  async roll(run, begin) {
    if (!(await this.wind(run))) return false
    const { replay, audio } = this
    replay.game.feedback = (event) => audio.play(event)
    // Keep natural speech speed even during slow-motion replay moments.
    replay.game.onVoice = (cue) => audio.playVoiceCue?.(cue, { rate: 1 })
    this.paint()
    begin?.()
    let last = await this.frame()
    while (run === this.run) {
      const now = await this.frame()
      if (run !== this.run) return false
      if (this.cut) break
      // A slow phone being filmed catches up rather than making the clip longer.
      const live = replay.advance(Math.min(begin ? 0.25 : 0.1, Math.max(0, now - last) / 1000))
      last = now
      audio.flow(live && !replay.held && replay.game.firing ? Math.round(replay.game.activePower) : 0)
      audio.stage(replay.game)
      this.paint()
      if (begin) this.canvas.parentNode?.style.setProperty('--done', Math.min(1, replay.shown / replay.seconds))
      if (!live) break
    }
    if (run !== this.run) return false
    audio.flow(0)
    audio.stage(null)
    return true
  }
  async play() {
    const run = this.cue()
    this.move('playing')
    if (await this.roll(run)) this.move(this.file ? 'ready' : 'ended')
  }
  // Records the whole turn in real time, once: a second press while it runs, or afterwards, starts
  // nothing new.
  async record() {
    if (this.state === 'recording') return
    if (this.file) return this.move('ready', this.note)
    const run = this.cue(true)
    this.move('recording')
    let track = null,
      awake = null
    try {
      track = this.audio.tap()
      const type = typeof MediaRecorder === 'function' && this.canvas.captureStream ? clipFormat(!!track) : ''
      if (!type) return await this.still(this.cue())
      const stream = this.canvas.captureStream(CLIP.fps)
      if (track) stream.addTrack(track)
      const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: BITS })
      const parts = []
      recorder.ondataavailable = (e) => e.data.size && parts.push(e.data)
      let broken = false
      recorder.onerror = () => (broken = true)
      const stopped = new Promise((resolve) => (recorder.onstop = resolve))
      awake = navigator.wakeLock?.request('screen').catch(() => null)
      // No time slice: the whole file comes at the end, and is put right before it is handed on.
      const whole = await this.roll(run, () => {
        this.recorder = recorder
        this.since = performance.now()
        recorder.start()
      })
      if (recorder.state !== 'inactive') recorder.stop()
      if (!whole || run !== this.run) return
      await stopped
      for (const t of stream.getVideoTracks()) t.stop()
      if (run !== this.run) return
      const base = (recorder.mimeType || type).split(';')[0]
      let blob = new Blob(parts, { type: base })
      if (broken || !blob.size) return await this.still(this.cue())
      try {
        blob = new Blob([remux(await blob.arrayBuffer())], { type: base })
      } catch {}
      if (run !== this.run) return
      this.recorder = null
      this.since = 0
      this.file = new File([blob], clipName(this.game.moment.kind, base), { type: base })
      this.move('ready', this.cut || 'ready')
    } catch {
      if (run === this.run) await this.still(this.cue()).catch(() => this.move('ended', 'failed'))
    } finally {
      if (track) this.audio.untap()
      awake?.then((lock) => lock?.release().catch(() => {}))
    }
  }
  // No video here: the moment itself as a picture.
  async still(run) {
    if (!(await this.wind(run))) return
    const { replay } = this
    const until = replay.moment.step + 42
    while (replay.game.steps < until && !replay.game.ended) replay.player.step()
    this.paint(true)
    const blob = await new Promise((resolve) => this.out.canvas.toBlob(resolve, 'image/png'))
    if (run !== this.run) return
    if (!blob) return this.move('ended', 'failed')
    this.file = new File([blob], clipName(replay.moment.kind, 'image/png'), { type: 'image/png' })
    this.move('ready', 'readyStill')
  }
  // The page went to the background: frames stop there, so a recording ends with what it has.
  hidden() {
    if (this.state !== 'recording' && this.state !== 'playing') return
    if (this.keep('cut')) return
    const was = this.state
    this.halt()
    this.move('ended', was === 'recording' ? 'interrupted' : '')
  }
}
