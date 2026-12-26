// Instant replay. Nothing is filmed: a turn is a tape of inputs by step (see Game.note), and playing
// the tape into a new Game gives the same turn again, down to the drop. That copy belongs to the
// replay alone: it pays nothing, saves nothing and reaches no server.
import { Game } from './game.js'
import { STEP } from './physics.js'
import { hauntAt } from './haunt.js'
import { quakeState, lidState, ghostAlpha } from './hazards.js'
import { bidetState, staggerState, urge } from './specials.js'
import { dogPosition } from './dog.js'

export const BEFORE = 1.5 // game seconds shown before the moment
export const AFTER = 1.15 // ... and after it
const SLOW_FROM = -0.5 // slow motion, in game seconds from the moment
const SLOW_TO = 0.5
export const SLOW = 0.35
const HOLD = 0.5 // the last frame stays this long, in real seconds
// The whole turn, as it is filmed.
export const WHOLE_HOLD = 1.2 // long enough to read the punchline
export const LIMIT = 60 // real seconds; of a longer turn the end is shown
export const FAST = 3 // waiting, with nothing going on
const PAST = 90 // game seconds after the last input by which any turn is over

// Whether anything is going on that is worth its own time.
export function busy(g) {
  const { level, time } = g
  if (g.firing || g.drops.length || g.spray.length || g.cleared || g.mop || g.talking || g.shotBlock) return true
  if (g.reaction > 0 || g.drinkAnim > 0 || g.silent?.outcome || g.silent?.met) return true
  if (hauntAt(level, time, g.motion, g.cast)) return true
  const boss = g.bossState
  if (boss && (boss.looking || boss.warning || (boss.phase && boss.phase !== 'away'))) return true
  const pest = g.pestState
  if (pest && (pest.warning || pest.phase !== 'clear')) return true
  if (level.dog && dogPosition(level.dog, time) > 0) return true
  if (level.quake && quakeState(level, time).phase !== 'calm') return true
  const lid = level.lid && lidState(level, time)
  if (lid && (lid.warn || lid.shut > 0)) return true
  if (level.ghost && ghostAlpha(level.ghost, time) > 0) return true
  if (level.bidet && bidetState(level, time).phase !== 'calm') return true
  if (level.stagger && staggerState(level, time).phase !== 'calm') return true
  if (level.shake && urge(level) > 1) return true
  return !!level.events?.some((e) => time >= e.from && time < e.from + 1.5)
}

// 0 while she comes at the screen, and a short way back to 1 on either side of it.
function clearOfHer({ level, time, motion, cast }) {
  const RAMP = 6
  for (let i = 0; i < RAMP; i++)
    for (const t of [time - i * 0.06, time + i * 0.06]) if (hauntAt(level, t, motion, cast)?.phase === 'lunge') return i / RAMP
  return 1
}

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
    else if (code === 'c') g.recast(a, b)
    else if (code === 'v') {
      g.aspect = a
      g.level.scale = b
    }
  }
}

// One showing: find the place on the tape, then play it at camera speed. Either the moment alone, or the
// whole turn from its first step to its end, the waiting run faster.
export class Replay {
  constructor(tape, moment, motion = true, whole = false) {
    this.player = new Player(tape)
    this.moment = moment
    this.motion = motion // off: no slow motion and no camera move
    this.whole = whole
    this.hold = whole ? WHOLE_HOLD : HOLD
    this.from = whole ? 0 : Math.max(0, moment.step - Math.round(BEFORE / STEP))
    this.to = whole ? Infinity : moment.step + Math.round(AFTER / STEP)
    this.clock = 0
    this.held = 0
    this.shown = 0 // real seconds on show
    if (!whole) return
    // A first run through the tape, to learn where it ends and how long each step will take to show.
    this.scout = new Player(tape)
    this.costs = []
    this.last = (tape.inputs.at(-1)?.[0] || 0) + Math.round(PAST / STEP)
  }
  get game() {
    return this.player.game
  }
  get ready() {
    return !this.scout && (this.game.steps >= this.from || this.game.ended)
  }
  // Wind towards the start for up to `ms`, so that a long turn never blocks the page.
  wind(ms = 12) {
    const until = performance.now() + ms
    while (this.scout) {
      for (let i = 0; i < 240 && this.scout; i++) {
        const g = this.scout.game
        if (g.ended || g.steps >= this.last) this.plan()
        else {
          this.costs.push(STEP / this.speedOf(g))
          this.scout.step()
        }
      }
      if (performance.now() >= until) return this.ready
    }
    while (!this.ready) {
      for (let i = 0; i < 24 && !this.ready; i++) this.player.step()
      if (performance.now() >= until) break
    }
    return this.ready
  }
  // As much of the end as fits; `seconds` is how long that will run.
  plan() {
    const { costs } = this
    let left = LIMIT - this.hold,
      from = costs.length
    while (from && left >= costs[from - 1]) left -= costs[--from]
    this.from = from
    this.to = costs.length
    this.seconds = LIMIT - left
    this.scout = this.costs = null
  }
  // Game seconds from the moment itself.
  get offset() {
    return (this.game.steps - this.moment.step) * STEP
  }
  speedOf(g) {
    const offset = (g.steps - this.moment.step) * STEP
    if (this.motion && offset >= SLOW_FROM && offset < SLOW_TO) return SLOW
    return this.whole && !busy(g) ? FAST : 1
  }
  get speed() {
    return this.speedOf(this.game)
  }
  get done() {
    return this.held >= this.hold
  }
  // `dt` real seconds. The turn may end before the shot does: the last frame is held.
  advance(dt) {
    this.shown += dt
    this.clock += dt
    const over = () => this.game.steps >= this.to || this.game.ended
    while (!over()) {
      const cost = STEP / this.speed
      if (this.clock < cost) break
      this.player.step()
      this.clock -= cost
    }
    if (over()) {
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
    const k = Math.min(ease((this.offset + 0.7) / 0.5), ease((0.6 - this.offset) / 0.4))
    return k && k * clearOfHer(this.game)
  }
}
