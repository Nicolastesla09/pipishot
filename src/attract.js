// The title screen's backdrop: a game of its own that plays itself in a bright room. It has no
// sound, says nothing, and nothing it does is saved, ranked or counted.
import { Game } from './game.js'
import { draw, openAttractStage, closeAttractStage } from './stage.js'
import { STEP } from './physics.js'

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const STEADY_SPENT = 80 // full pressure at the end of the first 40% of the tank
let demo = null, raf = 0, last = 0, lag = 0

function step() {
  // Keep feeding the same stream. Its parcels, splashes and room animation can run
  // continuously without emptying the tank or jumping back to an earlier frame.
  demo.spent = STEADY_SPENT
  demo.step()
}

function tick(now) {
  raf = requestAnimationFrame(tick)
  lag += Math.min(0.1, (now - last) / 1000)
  last = now
  while (lag >= STEP) {
    step()
    lag -= STEP
  }
  draw(demo)
}

function syncMotion() {
  if (!demo) return
  cancelAnimationFrame(raf)
  raf = 0
  demo.motion = !reducedMotion.matches
  if (!demo.motion) {
    draw(demo)
    return
  }
  lag = 0
  last = performance.now()
  raf = requestAnimationFrame(tick)
}
reducedMotion.addEventListener('change', syncMotion)

export function startAttract(lang) {
  stopAttract()
  demo = new Game(0, !reducedMotion.matches, 'classic', { starter: 0, luck: 1, lang })
  demo.demo = true
  demo.say = () => false
  demo.level.x = 8.1
  demo.level.goals = [] // the title never ends the shot by awarding a star
  demo.angle = demo.tilt = 53
  demo.power = 58
  demo.spent = STEADY_SPENT
  demo.tap(true)
  // Start once the first parcels have reached the bowl, including in reduced motion.
  for (let i = 0; i < Math.ceil(1.6 / STEP); i++) step()
  openAttractStage(demo)
  syncMotion()
}

// True if it was running, so the caller knows to put his own stage back.
export function stopAttract() {
  if (!demo) return false
  cancelAnimationFrame(raf)
  raf = 0
  demo = null
  closeAttractStage()
  return true
}
