// What was worth seeing in a turn. The game reports candidates as they happen; one is kept.
// `rank` decides between them and an earlier one wins a tie. `zoom` is how far the camera moves in.
export const MOMENTS = {
  house: { rank: 100, zoom: 1.12 }, // 3 AM: the door flies open
  oneDrop: { rank: 95, zoom: 1.3 }, // exactly one unit short of the goal
  friendly: { rank: 80, weight: 3, zoom: 1.4 }, // onto himself, better still off the walls
  review: { rank: 72, zoom: 1.1 }, // the boss turned round and the stream was cut
  soaked: { rank: 76, zoom: 1.15 }, // the toilet squirted back
  slip: { rank: 74, zoom: 1.2 }, // over in his own puddle
  gush: { rank: 70, zoom: 1.2 }, // held it too long
  light: { rank: 65, zoom: 1.12 }, // 3 AM: the hallway light came on
  professor: { rank: 50, weight: 8, zoom: 1.12 }, // off the cushions and in
  ninja: { rank: 40, zoom: 1.2 }, // 3 AM: done, and nobody knows
  clean: { rank: 30, zoom: 1.25 }, // the drop that cleared it
  short: { rank: 10, zoom: 1.2 }, // the last drop of a lost turn
}

// `step` counts Game.step() calls; `at` is a point in the room, or nothing for the whole scene.
export function momentOf(kind, step, at, weight = 0) {
  const { rank, weight: per = 0 } = MOMENTS[kind]
  return { kind, step, x: at?.x, y: at?.y, rank: rank + per * weight, bounces: weight }
}
export const better = (a, b) => (a && a.rank >= b.rank ? a : b)
