// Boss stages: a life-size office men's room. The stickman pees into a urinal on the right while the
// boss uses its twin on the left, behind his back. Only what lands in the drain hole counts.
// Lengths here are metres; x is measured from the middle of the drain hole (positive toward the wall
// the urinal stands against), y from the floor.

const curve = (x0, y0, cx, cy, x1, y1, n = 6) =>
  Array.from({ length: n }, (_, i) => {
    const t = (i + 1) / n,
      s = 1 - t
    return [s * s * x0 + 2 * s * t * cx + t * t * x1, s * s * y0 + 2 * s * t * cy + t * t * y1]
  })

// Each urinal is cut through the middle: `under` runs from the wall round the outside to the front lip,
// `inner` is where the basin floor starts, the hole is at height `drainY`, and `back` climbs from the
// hole up the inside of the back and over the hood into the wall. Those lines are both what is drawn and
// what the stream strikes. `far` is the far side of the basin seen through the opening (drawn only).
export const URINALS = [
  {
    id: 'floor', // tall, standing on the floor, narrow mouth
    wall: 0.17, lip: 0.17, drainY: 0.11,
    under: [[0.17, 0], [-0.11, 0], [-0.15, 0.04], [-0.17, 0.12], [-0.17, 0.17]],
    inner: [-0.145, 0.17],
    back: [[0.09, 0.14], [0.11, 0.3], [0.11, 0.86], ...curve(0.11, 0.86, 0.1, 1.02, 0, 1.05), [0, 1.1], ...curve(0, 1.1, 0.04, 1.22, 0.17, 1.22)],
    farFrom: [0, 1.05],
    far: curve(0, 1.05, -0.04, 0.6, -0.145, 0.17),
  },
  {
    id: 'egg', // rounded wall-hung bowl
    wall: 0.2, lip: 0.6, drainY: 0.53,
    under: [[0.2, 0.38], ...curve(0.2, 0.38, -0.17, 0.33, -0.2, 0.6, 10)],
    inner: [-0.172, 0.605],
    back: [[0.1, 0.56], ...curve(0.1, 0.56, 0.16, 0.66, 0.15, 0.86), ...curve(0.15, 0.86, 0.13, 1.1, -0.02, 1.11, 8), [-0.02, 1.15], ...curve(-0.02, 1.15, 0.16, 1.21, 0.2, 0.98)],
    farFrom: [-0.02, 1.11],
    far: curve(-0.02, 1.11, -0.2, 0.92, -0.172, 0.605, 10),
  },
  {
    id: 'slim', // narrow and elongated
    wall: 0.15, lip: 0.5, drainY: 0.43,
    under: [[0.15, 0.27], [0.02, 0.3], ...curve(0.02, 0.3, -0.13, 0.36, -0.15, 0.5)],
    inner: [-0.127, 0.5],
    back: [[0.08, 0.46], [0.09, 0.6], [0.09, 1.1], ...curve(0.09, 1.1, 0.08, 1.24, -0.02, 1.24), [-0.02, 1.28], ...curve(-0.02, 1.28, 0.06, 1.38, 0.15, 1.3)],
    farFrom: [-0.02, 1.24],
    far: curve(-0.02, 1.24, -0.1, 0.95, -0.127, 0.5, 10),
  },
  {
    id: 'box', // square shoulders, exposed chrome flush pipe
    wall: 0.2, lip: 0.62, drainY: 0.55,
    under: [[0.2, 0.44], [-0.2, 0.44], [-0.22, 0.46], [-0.22, 0.62]],
    inner: [-0.19, 0.62],
    back: [[0.14, 0.57], [0.14, 1.07], [-0.04, 1.07], [-0.04, 1.16], [0.2, 1.16]],
    farFrom: [-0.04, 1.07],
    far: [[-0.1, 1.04], [-0.18, 0.68], [-0.19, 0.62]],
  },
  {
    id: 'ball', // half a ball on the wall, low back
    wall: 0.2, lip: 0.66, drainY: 0.56,
    under: [[0.2, 0.43], ...curve(0.2, 0.43, -0.19, 0.42, -0.2, 0.66, 10)],
    inner: [-0.172, 0.665],
    back: [[0.11, 0.6], ...curve(0.11, 0.6, 0.17, 0.68, 0.17, 0.86), [0.2, 0.89]],
    farFrom: [0.17, 0.86],
    far: curve(0.17, 0.86, -0.12, 0.92, -0.172, 0.665, 10),
  },
  {
    id: 'river', // a river stone hollowed into an egg, polished black inside
    wall: 0.21, lip: 0.63, drainY: 0.54,
    under: [[0.21, 0.36], [0.07, 0.37], [-0.09, 0.42], [-0.19, 0.5], [-0.228, 0.57], [-0.22, 0.63]],
    inner: [-0.19, 0.636],
    back: [[0.11, 0.58], [0.155, 0.7], [0.155, 0.93], [0.11, 1.07], [0.01, 1.12], [0, 1.17], [0.08, 1.24], [0.16, 1.25], [0.21, 1.19]],
    farFrom: [0.01, 1.12],
    far: curve(0.01, 1.12, -0.19, 0.98, -0.19, 0.636, 10),
  },
  {
    id: 'latrine', // a wooden seat board with one round hole, in a stone niche
    wall: 0.23, lip: 0.45, drainY: 0.45,
    under: [[-0.23, 0], [-0.23, 0.405], [-0.26, 0.405], [-0.26, 0.45]],
    inner: [-0.24, 0.45],
    back: [[0.23, 0.45]],
    far: [],
  },
]
export const urinalOf = (id) => URINALS.find((u) => u.id === id) || URINALS[0]

// The solid lines the stream can strike for a drain hole of radius `half`: the gap between the two
// runs is the hole itself.
export function porcelain(id, half) {
  const u = urinalOf(id)
  return [
    [...u.under, u.inner, [-half, u.drainY]],
    [[half, u.drainY], ...u.back],
  ]
}

// Where the other things stand, in world units. The door is in the middle of the picture.
export const DOOR_FROM_STICKMAN = 1.75
export function scene(level, releaseX, metresPerUnit, scale = level.scale || 1) {
  const reach = (urinalOf(level.urinal).wall / metresPerUnit) * scale
  const door = releaseX - DOOR_FROM_STICKMAN,
    wallRight = level.x + reach,
    wallLeft = 2 * door - wallRight
  return { door, wallRight, wallLeft, bossDrain: wallLeft + reach }
}

// One urinal for each boss of a career, in this order; endless bosses go round them again.
// [distance from the stickman to the hole m, hole diameter m]: the first boss is the forgiving one.
export const BOSS_LAYOUTS = [
  [1.15, 0.1],
  [0.83, 0.09],
  [0.9, 0.082],
  [0.8, 0.076],
  [0.79, 0.07],
  [0.81, 0.065],
  [0.85, 0.06],
]
export const ENDLESS_HOLE = 0.06 // every boss after the seventh asks as much as the seventh
export function bossLayout(ordinal) {
  const n = ordinal % URINALS.length
  return ordinal < URINALS.length ? BOSS_LAYOUTS[n] : [BOSS_LAYOUTS[n][0], ENDLESS_HOLE]
}

// Turn a boss stage into its life-size version: same room, boss and star goals, none of the arcade
// obstacles. `urinal` is the id of the one he stands at, `layout` its [distance, hole].
export function urinalLevel(level, index, urinal, layout, seed, metresPerUnit, releaseX) {
  const [distance, drain] = layout
  return {
    reality: true,
    urinal,
    room: level.room,
    name: level.name,
    space: level.space,
    boss: { ...level.boss },
    ...(level.nerves && { nerves: level.nerves }),
    timeLimit: level.timeLimit,
    goals: level.goals,
    guide: Math.round(level.guide * 55) / 100,
    weather: 'calm',
    wind: 0,
    x: releaseX + distance / metresPerUnit,
    distance,
    drain,
    tremble: (Math.imul(index + 1, 7919) ^ (seed | 0)) >>> 0,
  }
}
