// Voiding physiology: what drives the stream and how fast and how much comes out.
// Units are SI except pressure, which urodynamics quotes in cmH2O (1 cmH2O = 98.0665 Pa).
//
// Sources (textbook / standards ranges, adult male):
//  - Abrams P. "Urodynamics", 3rd ed. (2006), ch. 3: detrusor pressure at maximum flow (PdetQmax)
//    roughly 20-55 cmH2O in normal voiding; abdominal straining adds to it.
//  - Schafer W et al. "Good urodynamic practices: uroflowmetry, filling cystometry, and
//    pressure-flow studies", ICS, Neurourol Urodyn 21:261 (2002): Pves = Pdet + Pabd.
//  - Haylen BT et al. "Maximum and average urine flow rates in normal male and female
//    populations", Br J Urol 64:30 (1989): men average Qmax about 20-25 mL/s (voids > 200 mL).
//  - Guyton & Hall, "Textbook of Medical Physiology", micturition: capacity about 300-500 mL.
// The references are cited from general knowledge of these texts, not re-checked against them.
// No source is claimed for exit speed itself: the 1-4 m/s range is the design assumption of the
// game, and it is what Bernoulli gives for the pressures above through a meatus of a few mm^2.

export const CMH2O = 98.0665 // Pa
export const RHO = 1000 // kg/m^3, urine is within 3 % of water
export const CD = 0.85 // discharge coefficient of the urethral meatus
export const AREA_MM2 = 8 // effective jet cross section
export const DP_MIN = 8 // cmH2O
export const DP_MAX = 150 // cmH2O, about a maximal Valsalva strain
export const V_MAX = 5 // m/s, hard cap: nothing in the game may exceed it
export const CAPACITY_ML = 400

const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi))

// Detrusor pressure from the bladder "stamina" curve (0..104, physics.bladderPressure()):
// about 52 cmH2O full, 46-50 over most of the void, falling to 5 as it empties.
export const detrusorPressure = (stamina) => 5 + 0.45 * clamp(stamina, 0, 104)
// Voluntary straining from the Power slider: 0-70 cmH2O.
export const strainPressure = (power) => 0.7 * clamp(power, 0, 100)
// Total driving pressure. `mult` is the product of physique, drink and climate factors.
export const drivingPressure = (stamina, power, mult = 1) =>
  clamp((detrusorPressure(stamina) + strainPressure(power)) * mult, DP_MIN, DP_MAX)
// Bernoulli through the meatus: v = Cd * sqrt(2 dP / rho).
export const exitVelocity = (cmH2O) =>
  Math.min(V_MAX, CD * Math.sqrt((2 * clamp(cmH2O, DP_MIN, DP_MAX) * CMH2O) / RHO))
// Volume flux Q = v * A. 1 m/s through 1 mm^2 is 1 mL/s.
export const flowMlPerS = (v) => v * AREA_MM2
// Physique changes pressure by at most a few percent (character bulk 0.86..1.42).
export const physiqueFactor = (bulk = 1) => 1 + 0.1 * (bulk - 1)

// HUD bands (m/s): weak < 1.5, normal to 3.0, strong to 4.0, maximum straining above.
export const bandOf = (v) => (v < 1.5 ? 'weak' : v < 3 ? 'normal' : v <= 4 ? 'strong' : 'max')
const STOPS = [
  [1.0, [110, 190, 255]], // weak: cool blue
  [1.75, [104, 220, 140]], // normal: green
  [2.75, [104, 220, 140]],
  [3.25, [255, 190, 60]], // strong: amber
  [3.85, [255, 190, 60]],
  [4.2, [255, 98, 82]], // maximal straining: red
]
export function speedColor(v) {
  let i = STOPS.findIndex(([s]) => v <= s)
  if (i === 0) return `rgb(${STOPS[0][1].join(', ')})`
  if (i < 0) return `rgb(${STOPS.at(-1)[1].join(', ')})`
  const [a, ca] = STOPS[i - 1],
    [b, cb] = STOPS[i]
  const k = (v - a) / (b - a)
  return `rgb(${ca.map((c, n) => Math.round(c + (cb[n] - c) * k)).join(', ')})`
}
