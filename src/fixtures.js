// Arcade fixtures that stand where the toilet would, and how a drop behaves when it lands on one.
// Pure data and functions, no DOM.
//
// Profiles are cut through the middle, in arcade world units: x from the middle of the mouth (positive
// away from the player), y above the floor. `inner` runs from the front lip round the inside to the back
// lip, `outer` from the front lip round the outside to the back lip, and `mouth` is the opening between
// the two lips. `pool` is a water surface inside, `sump` where the film collects.

// roughness: surface Ra in micrometres. contact: water contact angle, degrees. restitution: how much
// of a drop's motion the bulk gives back. absorb: share of the volume a porous surface takes up.
// resonance: how hollow it sounds (for sound later). friction: how strongly it holds the film back.
// skid: share of a shallow hit that keeps sliding as a drop. film: already running with water.
export const MATERIALS = {
  porcelain: { roughness: 0.1, contact: 35, restitution: 0.55, absorb: 0, resonance: 0.55, friction: 0.25 },
  steel: { roughness: 0.05, contact: 75, restitution: 0.8, absorb: 0, resonance: 0.8, friction: 0.2 },
  glass: { roughness: 0.01, contact: 20, restitution: 0.6, absorb: 0, resonance: 0.6, friction: 0.15, film: true },
  brass: { roughness: 0.4, contact: 70, restitution: 0.68, absorb: 0, resonance: 0.95, friction: 0.25 },
  ice: { roughness: 1, contact: 12, restitution: 0.6, absorb: 0, resonance: 0.2, friction: 0.03, skid: 0.5 },
  rubber: { roughness: 3, contact: 105, restitution: 0.78, absorb: 0, resonance: 0.15, friction: 0.7 },
  straw: { roughness: 200, contact: 100, restitution: 0.05, absorb: 0.9, resonance: 0, friction: 1 },
  stone: { roughness: 80, contact: 50, restitution: 0.45, absorb: 0.12, resonance: 0.3, friction: 0.6 },
  bark: { roughness: 150, contact: 80, restitution: 0.2, absorb: 0.55, resonance: 0.4, friction: 0.85 },
  iron: { roughness: 12, contact: 80, restitution: 0.62, absorb: 0, resonance: 0.9, friction: 0.35 },
  water: { roughness: 0, contact: 0, restitution: 0.55, absorb: 0, resonance: 0.3, friction: 0, film: true },
  urinal: { roughness: 0.04, contact: 80, restitution: 0.9, absorb: 0, resonance: 0.72, friction: 0.15 },
}

// Which of those the existing toilets are made of (only the look of their splash uses it).
const TOILET_SURFACES = {
  stone: 'stone', roman: 'stone', medieval: 'stone', outhouse: 'bark', gold: 'brass', hover: 'steel', portal: 'steel',
  eggshell: 'stone', bonepit: 'bark', limestone: 'stone', brick: 'stone', kawaya: 'bark', bamboo: 'bark', lacquer: 'bark', glyph: 'stone',
}
export const toiletSurface = (id) => MATERIALS[TOILET_SURFACES[id] || 'porcelain']

// Water at body temperature is close enough to plain water. The jet is 3.5 mm thick, and a jet breaks
// into drops about 1.89 jet diameters across (Rayleigh).
export const RHO = 1000 // kg/m^3
export const SIGMA = 0.06 // N/m
export const MU = 1e-3 // Pa s
export const JET_D = 0.0035 // m
export const DROP_D = 1.89 * JET_D
export const REAL_PER_UNIT = 0.4 // arcade speed to the real 2-4 m/s range
export const K_SPLASH = 57.7 // Mundo et al. 1995: a drop on a dry smooth wall splashes above this
export const CRITICAL_DEG = 30 // below this angle to the surface a jet's drops hardly splash
const RAD = Math.PI / 180
const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi))
const smooth = (t) => {
  const s = clamp(t, 0, 1)
  return s * s * (3 - 2 * s)
}

// The dimensionless numbers of a hit at (vx, vy), world units/s, on a surface with normal (nx, ny).
export function impactNumbers(vx, vy, nx, ny) {
  const speed = Math.hypot(vx, vy)
  const sin = speed ? Math.min(1, Math.abs(vx * nx + vy * ny) / speed) : 0
  const theta = Math.asin(sin) // from the surface
  const u = clamp(speed * REAL_PER_UNIT, 0.3, 4.5),
    un = u * sin
  const we = (RHO * un * un * DROP_D) / SIGMA,
    re = (RHO * un * DROP_D) / MU
  return { speed, theta, we, re, k: Math.sqrt(we) * re ** 0.25 }
}

const roughShare = (mat) => mat.roughness / (mat.roughness + 20)
export const criticalAngle = (mat) => (CRITICAL_DEG - 14 * roughShare(mat)) * RAD
const threshold = (mat) => K_SPLASH / (1 + 1.2 * roughShare(mat))

// The share of the liquid (after any soaking in) that splashes back off the surface.
export function splashShare(hit, mat, wet = mat.film) {
  const crit = criticalAngle(mat)
  const angular = smooth((1.5 * (hit.theta - crit)) / (Math.PI / 2 - crit))
  const energy = 1 - Math.exp(-Math.max(0, hit.k - threshold(mat)) / 130)
  let s = (0.2 + 0.65 * mat.restitution) * angular * energy * (0.9 + (0.2 * mat.contact) / 180)
  // A film or a pool: a taller crown when hit steeply, a cushion when hit at a slant.
  if (wet) s *= 0.6 + 0.65 * smooth((hit.theta / RAD - 30) / 45)
  return Math.min(0.75, s)
}

// What becomes of one parcel: `absorbed` soaks in, `film` stays on the wall, and `drops` fly off. The
// three add up to 1. (nx, ny) is the surface normal on the side the drop came from. `rand` spreads
// the drops and `max` caps their number.
export function impact(vx, vy, nx, ny, mat, rand, wet = mat.film, max = 4) {
  const n = impactNumbers(vx, vy, nx, ny)
  const absorbed = mat.absorb
  const rest = 1 - absorbed
  const splash = rest * splashShare(n, mat, wet)
  const skid = mat.skid ? (rest - splash) * mat.skid * (1 - Math.sin(n.theta)) : 0
  const drops = []
  let tx = -ny,
    ty = nx
  if (vx * tx + vy * ty < 0) {
    tx = -tx
    ty = -ty
  }
  const out = (dir, beta, speed, share) => {
    const c = Math.cos(beta) * dir,
      s = Math.sin(beta)
    drops.push({ vx: (tx * c + nx * s) * speed, vy: (ty * c + ny * s) * speed, share })
  }
  if (skid > 0.01 && max > 0) out(1, 6 * RAD, n.speed * 0.72, skid)
  let count = 0
  if (splash > 0.01 && max > drops.length) {
    const rough = roughShare(mat)
    count = rough > 0.6 ? 4 : clamp(1 + Math.floor((n.k - threshold(mat)) / 90), 1, 4)
    count = Math.min(count, max - drops.length)
    // Forward along the wall like a reflection, but flattened toward it; a square hit goes both ways.
    const forward = 0.5 + 0.5 * Math.cos(n.theta)
    for (let i = 0; i < count; i++) {
      const dir = (i + rand()) / count < forward ? 1 : -1
      const beta = clamp(0.65 * n.theta, 12 * RAD, 50 * RAD) * (0.6 + 0.8 * rand()) * (1 + 0.4 * rough)
      const speed = n.speed * (0.4 + 0.45 * mat.restitution) * (0.7 + 0.3 * rand()) * (dir > 0 ? 1 : 0.7)
      out(dir, beta, speed, splash / count)
    }
  }
  const flown = (count ? splash : 0) + (skid > 0.01 && max > 0 ? skid : 0)
  return { absorbed, film: 1 - absorbed - flown, drops, theta: n.theta, k: n.k }
}

// ---------------------------------------------------------------------------------------------
const LIST = [
  {
    id: 'cornucopia', // porcelain horn of plenty: the stream meets it at a slant almost everywhere
    material: 'porcelain',
    inner: [[-0.46, 0.9], [-0.25, 0.71], [-0.02, 0.56], [0.17, 0.52], [0.31, 0.57], [0.4, 0.71], [0.43, 0.9], [0.4, 1.06], [0.3, 1.17]],
    outer: [[-0.46, 0.9], [-0.51, 0.82], [-0.29, 0.59], [-0.03, 0.42], [0.03, 0.22], [-0.06, 0.09], [-0.15, 0], [0.4, 0], [0.33, 0.1], [0.31, 0.36], [0.46, 0.47], [0.54, 0.69], [0.54, 0.96], [0.49, 1.14], [0.38, 1.24], [0.3, 1.17]],
    sump: [0.17, 0.52],
  },
  {
    id: 'nautilus', // porcelain shell: the stream is led round and in
    material: 'porcelain',
    inner: [[-0.41, 0.8], [-0.25, 0.64], [0, 0.52], [0.26, 0.5], [0.45, 0.59], [0.55, 0.77], [0.54, 0.97], [0.43, 1.12], [0.26, 1.17], [0.17, 1.11]],
    outer: [[-0.41, 0.8], [-0.48, 0.75], [-0.35, 0.51], [-0.08, 0.34], [0.03, 0.12], [-0.1, 0], [0.44, 0], [0.32, 0.12], [0.32, 0.34], [0.57, 0.45], [0.71, 0.66], [0.72, 0.94], [0.6, 1.17], [0.37, 1.3], [0.17, 1.25], [0.17, 1.11]],
    sump: [0.13, 0.51],
  },
  {
    id: 'trough', // long shallow stainless steel with a flat back
    material: 'steel',
    inner: [[-0.49, 0.72], [-0.44, 0.65], [0.3, 0.65], [0.33, 1.01]],
    outer: [[-0.49, 0.72], [-0.54, 0.71], [-0.47, 0.59], [-0.37, 0.59], [-0.37, 0], [-0.3, 0], [-0.3, 0.59], [0.22, 0.59], [0.22, 0], [0.29, 0], [0.29, 0.59], [0.4, 0.6], [0.41, 1.03], [0.33, 1.01]],
    sump: [0.02, 0.66],
  },
  {
    id: 'waterfall', // a glass wall with water running down it into a gutter
    material: 'glass',
    inner: [[-0.35, 0.82], [-0.3, 0.62], [0.2, 0.59], [0.25, 0.71], [0.25, 1.25]],
    outer: [[-0.35, 0.82], [-0.4, 0.8], [-0.35, 0.51], [-0.26, 0.47], [-0.26, 0], [0.43, 0], [0.43, 0.47], [0.36, 0.55], [0.33, 1.28], [0.25, 1.25]],
    sump: [-0.07, 0.59],
  },
  {
    id: 'gramophone', // a big brass horn lying open toward him: the cone turns rebounds inward
    material: 'brass',
    inner: [[-0.29, 0.66], [-0.07, 0.66], [0.17, 0.62], [0.34, 0.64], [0.41, 0.74], [0.38, 0.9], [0.27, 1.07], [0.11, 1.26], [-0.03, 1.46]],
    outer: [[-0.29, 0.66], [-0.34, 0.6], [-0.07, 0.6], [0.11, 0.52], [0.08, 0.4], [-0.05, 0.37], [-0.05, 0], [0.56, 0], [0.56, 0.37], [0.35, 0.4], [0.34, 0.55], [0.48, 0.66], [0.47, 0.92], [0.32, 1.12], [0.16, 1.33], [0.01, 1.52], [-0.03, 1.46]],
    sump: [0.24, 0.62],
  },
  {
    id: 'ice', // a basin carved in a block of ice: drops skid along and may shoot out over the lip
    material: 'ice',
    inner: [[-0.42, 0.68], [-0.35, 0.55], [-0.13, 0.57], [0.13, 0.57], [0.31, 0.66], [0.38, 0.81], [0.38, 0.97]],
    outer: [[-0.42, 0.68], [-0.54, 0.66], [-0.58, 0.45], [-0.55, 0], [0.59, 0], [0.63, 0.5], [0.54, 1.01], [0.38, 0.97]],
    sump: [0, 0.57],
  },
  {
    id: 'tyre', // an old tyre lying on an oil drum: the rubber throws the drops about inside the ring
    material: 'rubber',
    inner: [[-0.43, 0.94], [-0.33, 0.93], [-0.26, 0.86], [-0.28, 0.77], [-0.37, 0.72], [-0.36, 0.42], [0.36, 0.42], [0.37, 0.72], [0.28, 0.77], [0.26, 0.86], [0.33, 0.93], [0.43, 0.94]],
    outer: [[-0.43, 0.94], [-0.55, 0.9], [-0.6, 0.81], [-0.55, 0.72], [-0.43, 0.68], [-0.42, 0], [0.42, 0], [0.43, 0.68], [0.55, 0.72], [0.6, 0.81], [0.55, 0.9], [0.43, 0.94]],
    sump: [0, 0.42],
  },
  {
    id: 'haybale', // a nest hollowed in a straw bale: soaks everything up, but it is narrow
    material: 'straw',
    inner: [[-0.25, 0.84], [-0.2, 0.62], [-0.06, 0.55], [0.11, 0.57], [0.21, 0.69], [0.24, 0.98]],
    outer: [[-0.25, 0.84], [-0.47, 0.82], [-0.5, 0.44], [-0.46, 0], [0.48, 0], [0.52, 0.55], [0.47, 1.02], [0.24, 0.98]],
    sump: [0.02, 0.56],
  },
  {
    id: 'gargoyle', // the open mouth of a rough stone head: it breaks the stream into fine spray
    material: 'stone',
    inner: [[-0.31, 0.75], [-0.14, 0.66], [0.1, 0.64], [0.32, 0.69], [0.43, 0.88], [0.36, 1.09], [0.15, 1.22], [-0.07, 1.3]],
    outer: [[-0.31, 0.75], [-0.36, 0.67], [-0.1, 0.52], [0.02, 0.36], [-0.03, 0], [0.67, 0], [0.61, 0.5], [0.68, 1.02], [0.62, 1.39], [0.39, 1.55], [0.08, 1.51], [-0.09, 1.39], [-0.07, 1.3]],
    sump: [0.1, 0.64],
  },
  {
    id: 'well', // a low, wide ring of stones over deep water
    material: 'stone',
    inner: [[-0.46, 0.54], [-0.37, 0.53], [-0.35, 0.05], [0.38, 0.05], [0.41, 0.55], [0.5, 0.56]],
    outer: [[-0.46, 0.54], [-0.54, 0.5], [-0.53, 0], [0.57, 0], [0.59, 0.52], [0.5, 0.56]],
    pool: 0.23,
    sump: [0, 0.23],
  },
  {
    id: 'treetrunk', // a hollow trunk with a tall narrow slot in the bark
    material: 'bark',
    inner: [[-0.18, 0.57], [-0.07, 0.52], [0.14, 0.5], [0.29, 0.61], [0.31, 1.02], [0.29, 1.35], [0.11, 1.46], [-0.12, 1.32]],
    outer: [[-0.18, 0.57], [-0.23, 0.48], [-0.22, 0.28], [-0.33, 0], [0.56, 0], [0.43, 0.32], [0.43, 1.16], [0.46, 1.7], [0.26, 1.63], [0.11, 1.82], [-0.03, 1.6], [-0.17, 1.6], [-0.17, 1.35], [-0.12, 1.32]],
    sump: [0.11, 0.51],
  },
  {
    id: 'cauldron', // a round-bellied iron pot with liquid in it: a steep hit throws a crown
    material: 'iron',
    inner: [[-0.42, 0.82], [-0.5, 0.69], [-0.51, 0.55], [-0.42, 0.37], [-0.22, 0.27], [0.23, 0.27], [0.44, 0.37], [0.54, 0.55], [0.52, 0.7], [0.44, 0.83]],
    outer: [[-0.42, 0.82], [-0.5, 0.83], [-0.56, 0.71], [-0.58, 0.53], [-0.48, 0.29], [-0.33, 0.18], [-0.41, 0], [-0.29, 0], [-0.2, 0.15], [0.21, 0.15], [0.31, 0], [0.43, 0], [0.35, 0.18], [0.5, 0.29], [0.61, 0.53], [0.59, 0.72], [0.52, 0.84], [0.44, 0.83]],
    pool: 0.62,
    sump: [0, 0.62],
  },
  {
    id: 'eggurinal', // wall-hung rounded porcelain egg urinal: tight curved walls & narrow mouth
    urinal: true,
    material: 'urinal',
    inner: [[-0.25, 0.7], [-0.14, 0.67], [0.0, 0.66], [0.06, 0.74], [0.07, 0.94], [0.02, 1.07], [-0.08, 1.13]],
    outer: [[-0.25, 0.7], [-0.3, 0.65], [-0.27, 0.5], [-0.07, 0.39], [-0.04, 0], [0.22, 0], [0.21, 0.4], [0.25, 0.58], [0.25, 0.92], [0.18, 1.16], [0.04, 1.23], [-0.06, 1.21], [-0.08, 1.13]],
    sump: [0.0, 0.66],
  },
  {
    id: 'tallurinal', // tall narrow floor-standing porcelain stall urinal
    urinal: true,
    material: 'urinal',
    inner: [[-0.25, 0.58], [-0.14, 0.54], [0.0, 0.54], [0.08, 0.63], [0.09, 0.88], [0.05, 1.02], [-0.06, 1.07]],
    outer: [[-0.25, 0.58], [-0.31, 0.53], [-0.3, 0.2], [-0.27, 0], [0.26, 0], [0.26, 0.58], [0.24, 1.06], [0.14, 1.2], [-0.02, 1.19], [-0.06, 1.07]],
    sump: [0.0, 0.54],
  },
  {
    id: 'hoodurinal', // sleek charcoal & chrome overhanging-hood club urinal
    urinal: true,
    material: 'urinal',
    inner: [[-0.24, 0.72], [-0.13, 0.72], [0.0, 0.72], [0.06, 0.8], [0.07, 0.96], [0.01, 1.09], [-0.11, 1.14]],
    outer: [[-0.24, 0.72], [-0.29, 0.67], [-0.25, 0.56], [-0.07, 0.48], [-0.05, 0], [0.2, 0], [0.19, 0.47], [0.25, 0.64], [0.25, 0.94], [0.17, 1.17], [0.03, 1.23], [-0.08, 1.22], [-0.11, 1.14]],
    sump: [0.0, 0.72],
  },
]

// Where a horizontal line at height y crosses the inside of a profile: [leftmost, rightmost] x.
function across(line, y) {
  let lo = Infinity,
    hi = -Infinity
  for (let i = 1; i < line.length; i++) {
    const [x1, y1] = line[i - 1],
      [x2, y2] = line[i]
    if ((y - y1) * (y - y2) > 0 || y1 === y2) continue
    const x = x1 + ((x2 - x1) * (y - y1)) / (y2 - y1)
    lo = Math.min(lo, x)
    hi = Math.max(hi, x)
  }
  return [lo, hi]
}

export const FIXTURES = LIST.map((f) => {
  const all = [...f.inner, ...f.outer]
  const xs = all.map((p) => p[0]),
    ys = all.map((p) => p[1])
  const mouth = [f.inner[0], f.inner.at(-1)]
  const minX = Math.min(...xs),
    maxX = Math.max(...xs),
    top = Math.max(...ys)
  let pool = null
  if (f.pool != null) {
    const [a, b] = across(f.inner, f.pool)
    pool = [[a, f.pool], [b, f.pool]]
  }
  return {
    ...f,
    mouth,
    pool,
    minX,
    maxX,
    top,
    // Where the target is: the middle of the mouth.
    aim: [(mouth[0][0] + mouth[1][0]) / 2, (mouth[0][1] + mouth[1][1]) / 2],
    // The box a rendered picture of it covers.
    sprite: { x0: minX - 0.04, y0: 0, x1: maxX + 0.04, y1: top + 0.04 },
  }
})
const BY_ID = new Map(FIXTURES.map((f) => [f.id, f]))
export const fixtureOf = (id) => BY_ID.get(id) || null
// ---------------------------------------------------------------------------------------------
// The film left on a wall runs along the profile to the lowest point (drawn only).
const arcCache = new WeakMap()
export function arcsOf(line) {
  let arcs = arcCache.get(line)
  if (!arcs) {
    arcs = [0]
    for (let i = 1; i < line.length; i++)
      arcs.push(arcs[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]))
    arcCache.set(line, arcs)
  }
  return arcs
}
export function arcNear(line, point) {
  let best = 0
  for (let i = 1; i < line.length; i++)
    if (Math.hypot(line[i][0] - point[0], line[i][1] - point[1]) < Math.hypot(line[best][0] - point[0], line[best][1] - point[1]))
      best = i
  return arcsOf(line)[best]
}
export function pointAt(line, a, out = [0, 0]) {
  const arcs = arcsOf(line)
  let i = 1
  while (i < line.length - 1 && arcs[i] < a) i++
  const span = arcs[i] - arcs[i - 1] || 1,
    k = clamp((a - arcs[i - 1]) / span, 0, 1)
  out[0] = line[i - 1][0] + (line[i][0] - line[i - 1][0]) * k
  out[1] = line[i - 1][1] + (line[i][1] - line[i - 1][1]) * k
  return out
}
export const MAX_FILMS = 24
// Liquid that landed on segment `seg` (at fraction u) of `line`; it creeps toward arc `target`.
export function addFilm(films, line, seg, u, target, volume, mat) {
  const arcs = arcsOf(line),
    a = arcs[seg - 1] + (arcs[seg] - arcs[seg - 1]) * u
  const near = films.find((f) => f.line === line && Math.abs(f.a - a) < 0.07)
  if (near) {
    near.volume = Math.min(12, near.volume + volume)
    near.age = 0
    return
  }
  if (films.length >= MAX_FILMS) films.shift()
  films.push({ line, a, from: a, target, volume, age: 0, friction: mat.friction })
}
const scratch = [0, 0],
  ahead = [0, 0]
export function stepFilms(films, dt) {
  let n = 0
  for (const f of films) {
    f.age += dt
    const way = Math.sign(f.target - f.a)
    if (way) {
      // Gravity along the wall against the grip of the surface.
      const [, y0] = pointAt(f.line, f.a, scratch)
      const [, y1] = pointAt(f.line, f.a + way * 0.04, ahead)
      const fall = clamp((y0 - y1) / 0.04, 0.12, 1)
      const speed = (fall * 0.45) / (0.25 + f.friction)
      f.a = way > 0 ? Math.min(f.target, f.a + speed * dt) : Math.max(f.target, f.a - speed * dt)
    }
    if (f.age < 1.4) films[n++] = f
  }
  films.length = n
}

// The fixture a stage stands on, if any. Life-size stages keep their own targets.
export const levelFixture = (level) => (level?.fixture && !level.reality ? fixtureOf(level.fixture) : null)
