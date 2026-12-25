// The title screen's backdrop: a game of its own that plays itself in a bright room. It has no
// sound, says nothing, and nothing it does is saved, ranked or counted.
import { Game } from './game.js'
import { draw } from './stage.js'
import { STEP, TANK } from './physics.js'

let demo = null, raf = 0, last = 0, lag = 0, idle = 0

function begin(lang, motion) {
  demo = new Game(0, motion, 'classic', { starter: 0, seed: 1, lang })
  demo.demo = true
  demo.say = () => false
  demo.tap(true) // the stage's own aim lands in the bowl whatever the screen's shape
}

function tick(now, lang) {
  raf = requestAnimationFrame((next) => tick(next, lang))
  lag += Math.min(0.1, (now - last) / 1000)
  last = now
  while (lag >= STEP) {
    demo.step()
    lag -= STEP
    if (!demo.firing) idle += STEP
  }
  if (demo.ended || demo.spent >= TANK || idle > 1) {
    idle = 0
    begin(lang, true)
  }
  draw(demo)
}

export function startAttract(lang) {
  stopAttract()
  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches
  begin(lang, motion)
  draw(demo)
  if (!motion) {
    // A still: the stream already in the air.
    for (let i = 0; i < 1.6 / STEP; i++) demo.step()
    draw(demo)
    return
  }
  lag = idle = 0
  last = performance.now()
  raf = requestAnimationFrame((now) => tick(now, lang))
}

// True if it was running, so the caller knows to put his own stage back.
export function stopAttract() {
  cancelAnimationFrame(raf)
  raf = 0
  const was = !!demo
  demo = null
  return was
}
