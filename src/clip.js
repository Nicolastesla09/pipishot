// The replay on show, and the clip made from it. Both are the same 9:16 picture: the turn drawn again
// by the stage, a camera, one line of text and the logo. Nothing of the page gets in: no controls, no
// names, no account.
import { Replay } from './replay.js'
import { MOMENTS } from './moments.js'
import { draw, film, openStudio, closeStudio } from './stage.js'
import { rt } from './replay-i18n.js'
import { FONT } from './fonts.js'
import { badgeOf, paintFace } from './badges.js'
import { wrapSpeech } from './wrap.js'
import { logo } from './icons.js'

export const CLIP = { width: 720, height: 1280, fps: 30 }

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

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve))

// Plays one turn's moment on a canvas, as often as asked, and records it.
export class Theatre {
  constructor({ audio, lang, changed }) {
    this.audio = audio
    this.lang = lang
    this.changed = changed // told whenever `state` moves on
    this.game = null
    this.state = 'idle' // idle, playing, recording, ended, ready
    this.file = null
    this.run = 0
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
  // The dialog may be drawn again (another language) while a replay runs: it goes on in the new canvas.
  attach(canvas) {
    canvas.width = CLIP.width
    canvas.height = CLIP.height
    const old = this.out
    this.out = canvas.getContext('2d')
    if (old && this.replay) this.out.drawImage(old.canvas, 0, 0)
  }
  close() {
    if (!this.game) return
    this.halt()
    const { game } = this
    this.game = this.replay = this.out = this.file = null
    this.state = 'idle'
    closeStudio(game)
  }
  halt() {
    this.run++
    this.audio.flow(0)
    const { recorder } = this
    this.recorder = null
    if (recorder && recorder.state !== 'inactive') recorder.stop()
  }
  move(state, note = '') {
    this.state = state
    this.note = note
    this.changed()
  }
  cue() {
    this.halt()
    this.replay = new Replay(this.game.tape, this.game.moment, this.game.motion)
    return this.run
  }
  paint(always) {
    const { replay } = this
    const g = replay.game
    const m = draw(g)
    if (!m) return
    const { zoom } = MOMENTS[replay.moment.kind]
    film(this.out, m, { x: replay.moment.x, y: replay.moment.y, zoom, push: replay.push })
    paintWords(this.out, replay, factsOf(this.game, this.lang()), this.lang(), always, badgeOf(this.game))
  }
  // Wind to the start, a slice per frame. False if something else took over meanwhile.
  async wind(run) {
    while (run === this.run && !this.replay.wind()) await nextFrame()
    return run === this.run
  }
  // `begin` is called on the first painted frame. Resolves true when it played to the end.
  async roll(run, begin) {
    if (!(await this.wind(run))) return false
    const { replay, audio } = this
    replay.game.feedback = (event) => audio.play(event)
    this.paint()
    begin?.()
    let last = await nextFrame()
    while (run === this.run) {
      const now = await nextFrame()
      if (run !== this.run) return false
      const live = replay.advance(Math.min(0.1, Math.max(0, now - last) / 1000))
      last = now
      audio.flow(live && !replay.held && replay.game.firing ? Math.round(replay.game.activePower) : 0)
      this.paint()
      if (!live) return true
    }
    return false
  }
  async play() {
    const run = this.cue()
    this.move('playing')
    if (await this.roll(run)) this.move(this.file ? 'ready' : 'ended')
  }
  // Records in real time, once: a second press while it runs, or afterwards, starts nothing new.
  async record() {
    if (this.state === 'recording') return
    if (this.file) return this.move('ready', this.note)
    const run = this.cue()
    this.move('recording')
    let track = null
    try {
      track = this.audio.tap()
      const type = typeof MediaRecorder === 'function' && this.out.canvas.captureStream ? clipFormat(!!track) : ''
      if (!type) return await this.still(run)
      const stream = this.out.canvas.captureStream(CLIP.fps)
      if (track) stream.addTrack(track)
      const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 5_000_000 })
      const parts = []
      recorder.ondataavailable = (e) => e.data.size && parts.push(e.data)
      let broken = false
      recorder.onerror = () => (broken = true)
      const stopped = new Promise((resolve) => (recorder.onstop = resolve))
      const whole = await this.roll(run, () => {
        this.recorder = recorder
        recorder.start(500)
      })
      if (recorder.state !== 'inactive') recorder.stop()
      if (!whole || run !== this.run) return
      await stopped
      this.recorder = null
      for (const t of stream.getVideoTracks()) t.stop()
      if (run !== this.run) return
      const base = (recorder.mimeType || type).split(';')[0]
      const blob = new Blob(parts, { type: base })
      if (broken || !blob.size) return await this.still(this.cue())
      this.file = new File([blob], clipName(this.game.moment.kind, base), { type: base })
      this.move('ready', 'ready')
    } catch {
      if (run === this.run) await this.still(this.cue()).catch(() => this.move('ended', 'failed'))
    } finally {
      if (track) this.audio.untap()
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
  // The page went to the background: frames stop there, so a recording would be cut short.
  hidden() {
    if (this.state !== 'recording' && this.state !== 'playing') return
    const was = this.state
    this.halt()
    this.move('ended', was === 'recording' ? 'interrupted' : '')
  }
}
