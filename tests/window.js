// The forgiveness of a stage: how much of the (angle degrees x Power %) plane lands in the water with
// a full bladder, from a standing start.
import { predict } from '../src/physics.js'

export function hitWindow(level, stamina = 100) {
  let cells = 0
  for (let angle = 0; angle <= 90; angle += 2)
    for (let power = 11; power <= 100; power += 3) if (predict(level, 0, angle, power, stamina).type === 'water') cells++
  return cells * 6
}
