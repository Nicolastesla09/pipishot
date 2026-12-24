// Instant replay. Nothing is filmed: a turn is a tape of inputs by step (see Game.note), and playing
// the tape into a new Game gives the same turn again, down to the drop. That copy belongs to the
// replay alone: it pays nothing, saves nothing and reaches no server.
import { Game } from './game.js'
import { STEP } from './physics.js'

export const BEFORE = 1.5 // game seconds shown before the moment
export const AFTER = 1.15 // ... and after it
const SLOW_FROM = -0.5 // slow motion, in game seconds from the moment
const SLOW_TO = 0.5
export const SLOW = 0.35
const HOLD = 0.5 // the last frame stays this long, in real seconds

// A tape as it stands, cut loose from the game still writing it.
export const copyTape = (tape) => structuredClone(tape)

// A game that plays a tape, one step at a time.
export class Player {
  constructor(tape) {
    this.tape = tape
    this.at = 0
    this.game = new Game(tape.index, tape.motion, tape.toilet, { ...structuredClone(tape.setup), tape })
    // The dials and the screen as they were before the first step, so it can be drawn at once.
    while (/^[av]$/.test(tape.inputs[this.at]?.[1]) && !tape.inputs[this.at][0]) this.apply(tape.inputs[this.at++])
  }
  step() {
    const g = this.game
    const { inputs } = this.tape
    while (this.at < inputs.length && inputs[this.at][0] <= g.steps) this.apply(inputs[this.at++])
    g.step()
  }
  apply([, code, a, b]) {
    const g = this.game
    if (code === 'a') {
      g.angle = a
      g.power = b
    } else if (code === 't') g.tap(!!a)
    else if (code === 'x') g.interruptStream()
    else if (code === 'd') g.drink()
    else if (code === 'k') g.serve(a)
    else if (code === 's') g.useSupport()
    else if (code === 'm') g.mopPress()
    else if (code === 'e') g.endMop()
    else if (code === 'l') g.setLang(a)
    else if (code === 'v') {
      g.aspect = a
      g.level.scale = b
    }
  }
}

// One showing of the moment: find the place on the tape, then play it at camera speed.
export class Replay {
  constructor(tape, moment, motion = true) {
    this.player = new Player(tape)
    this.moment = moment
    this.motion = motion // off: no slow motion and no camera move
    this.from = Math.max(0, moment.step - Math.round(BEFORE / STEP))
    this.to = moment.step + Math.round(AFTER / STEP)
    this.clock = 0
    this.held = 0
    this.shown = 0 // real seconds on show
  }
  get game() {
    return this.player.game
  }
  get ready() {
    return this.game.steps >= this.from || this.game.ended
  }
  // Wind towards the start for up to `ms`, so that a long turn never blocks the page.
  wind(ms = 12) {
    const until = performance.now() + ms
    while (!this.ready) {
      for (let i = 0; i < 24 && !this.ready; i++) this.player.step()
      if (performance.now() >= until) break
    }
    return this.ready
  }
  // Game seconds from the moment itself.
  get offset() {
    return (this.game.steps - this.moment.step) * STEP
  }
  get speed() {
    return this.motion && this.offset >= SLOW_FROM && this.offset < SLOW_TO ? SLOW : 1
  }
  get done() {
    return this.held >= HOLD
  }
  // `dt` real seconds. The turn may end before the shot does: the last frame is held.
  advance(dt) {
    this.shown += dt
    this.clock += dt * this.speed
    while (this.clock >= STEP && this.game.steps < this.to && !this.game.ended) {
      this.player.step()
      this.clock -= STEP
    }
    if (this.game.steps >= this.to || this.game.ended) {
      this.clock = 0
      this.held += dt
    }
    return !this.done
  }
  // How far the camera has moved in, 0..1: in for the moment, and back out for what comes of it, so
  // that everyone, and all that is said, is in the picture at the end.
  get push() {
    if (!this.motion) return 0
    const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k))
    return Math.min(ease((this.offset + 0.7) / 0.5), ease((0.6 - this.offset) / 0.4))
  }
}
