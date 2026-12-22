// Regenerates the layout tables in src/reality.js:  node tools/tune-reality.mjs
// For each stage it takes the median hit window (angle degrees x Power %) of the arcade stages that
// seeds 1-9 serve there, then searches the part of the bowl that counts to give a life-size layout
// the same window.
import { readFileSync, writeFileSync } from 'node:fs'
import { levelAt, TOTAL_LEVELS } from '../src/levels.js'
import { ORIGIN, REAL_M } from '../src/physics.js'
import { realityLevel, REALITY_FIRST, REALITY_BOSSES, REALITY_RESTROOMS, REALITY_OPENING } from '../src/reality.js'
import { hitWindow } from '../tests/window.js'

const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1]
const arcade = (index) => median([1, 2, 3, 4, 5, 6, 7, 8, 9].map((seed) => hitWindow(levelAt(index, seed, 'en', 2))))

function tune(index, target, distance, air) {
  const base = levelAt(index, 1, 'en', 2)
  const at = (d, drain) => hitWindow(realityLevel(base, index, REAL_M, ORIGIN.x, [d, drain, air]))
  for (let d = distance; d >= 0.7 - 1e-9; d -= 0.1) {
    let lo = 0.05,
      hi = REALITY_OPENING
    if (at(d, hi) < target * 0.85) continue
    for (let n = 0; n < 7; n++) {
      const mid = (lo + hi) / 2
      if (at(d, mid) < target) lo = mid
      else hi = mid
    }
    const layout = [Math.round(d * 100) / 100, Math.round(hi * 1000) / 1000, air]
    const got = at(layout[0], layout[1])
    if (Math.abs(got / target - 1) < 0.2) return { layout, got }
  }
  throw new Error('no layout for stage ' + index + ' target ' + target)
}

const rows = []
for (let index = REALITY_FIRST; index < TOTAL_LEVELS; index++) {
  if (REALITY_BOSSES.includes(index) || REALITY_RESTROOMS.includes(index)) continue
  const ramp = (index - REALITY_FIRST) / (TOTAL_LEVELS - REALITY_FIRST)
  const distance = Math.round((1.8 + 0.3 * ramp + [0, 0.15, -0.15][index % 3]) * 10) / 10
  const air = [0, 0.4, 0, -0.4, 0.6, 0, -0.6][index % 7]
  const target = arcade(index)
  const { layout, got } = tune(index, target, Math.min(1.9, distance), air)
  console.log(index, target, got, layout.join(' '))
  rows.push(`  ${index}: [${layout.join(', ')}],`)
}
const late = median([44, 47, 50, 53, 56, 59, 62, 65, 68].map(arcade))
const endless = [[1.7, 0], [1.8, 0.4], [1.9, -0.4], [1.85, 0], [1.75, 0.6]].map(([d, air]) => {
  const { layout, got } = tune(44, late, d, air)
  console.log('endless', late, got, layout.join(' '))
  return `  [${layout.join(', ')}],`
})
const file = new URL('../src/reality.js', import.meta.url)
writeFileSync(file, readFileSync(file, 'utf8')
  .replace(/(const CAMPAIGN_LAYOUTS = \{\n)[\s\S]*?(\n\}\n)/, (_, a, b) => a + rows.join('\n') + b)
  .replace(/(const ENDLESS_LAYOUTS = \[\n)[\s\S]*?(\n\]\n)/, (_, a, b) => a + endless.join('\n') + b))
