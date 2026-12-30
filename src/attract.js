// The title screen's backdrop: a game of its own that plays itself in a bright room. It has no
// sound, says nothing, and nothing it does is saved, ranked or counted.
import { Duel, KEYS } from './duel.js'
import { DuelView } from './duelart.js'
import { Game } from './game.js'
import { draw, openAttractStage, closeAttractStage } from './stage.js'
import { STEP } from './physics.js'

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const STEADY_SPENT = 80 // full pressure at the end of the first 40% of the tank
let demo = null, raf = 0, last = 0, lag = 0

// A short, silent two-player demo on the actual tile, on the title's existing clock.
// Leave the poster up between loops and never render off the title screen.
let preview
function showCrossing(now) {
  const tile = document.querySelector('.gate-versus')
  if (!tile) return
  const back = document.createElement('canvas')
  const scene = document.createElement('canvas')
  for (const layer of [back, scene]) {
    layer.setAttribute('aria-hidden', 'true')
    tile.append(layer)
  }
  const view = new DuelView(scene, back)
  let round, next = now + 2200, frame = next
  preview = time => {
    if (time < next || time < frame || !scene.isConnected) return
    frame = time + 1000 / 15
    if (!round) {
      round = new Duel()
      view.reset()
      tile.classList.add('show-crossing')
    }
    view.resize()
    // Cap catch-up work after a tab has been hidden.
    const until = Math.min(round.time + 0.12, (time - next) / 1000)
    while (round.time < until) {
      round.press(0, KEYS.fire)
      round.press(1, KEYS.fire | (round.time > 1.3 && round.time < 1.58 ? KEYS.up : 0))
      round.step()
      view.note(round.events, round.time)
    }
    view.draw(round, { dt: 1 / 15 })
    if (round.time >= 3) {
      tile.classList.remove('show-crossing')
      next = time + 6500
      round = null
    }
  }
}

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
  preview?.(now)
}

function syncMotion() {
  if (!demo) return
  cancelAnimationFrame(raf)
  raf = 0
  if (preview) {
    document.querySelector('.gate-versus')?.classList.remove('show-crossing')
    document.querySelectorAll('.gate-versus canvas').forEach(el => el.remove())
    preview = null
  }
  demo.motion = !reducedMotion.matches
  if (!demo.motion) {
    draw(demo)
    return
  }
  lag = 0
  last = performance.now()
  showCrossing(last)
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
  preview = null
  closeAttractStage()
  return true
}
