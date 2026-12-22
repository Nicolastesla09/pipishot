// The sheets rendered by tools/restroom.py: where each picture sits on its sheet, in pixels, and the
// window it shows, in metres: [x0, x1] across and [z0, z1] up, on the plane the stickman stands on.
// Across, 0 is the door for the room, the wall for a fixture and the feet for the boss.
export const PICTURES = {
  wall: { at: [0, 0, 1800, 747], x: [-3, 3], z: [0.17, 2.66] },
  pier: { at: [1804, 0, 480, 560], x: [-0.3, 2.1], z: [0, 2.8] },
  floor: { at: [0, 751, 2250, 225], x: [-7.5, 7.5], z: [-1.3, 0.2] },
  ceil: { at: [0, 980, 1650, 264], x: [-7.5, 7.5], z: [2.6, 5] },
  divider: { at: [1575, 0, 150, 320], x: [-0.75, 0], z: [0, 1.6] },
}
const FIXTURES = ['floor', 'egg', 'slim', 'box', 'ball', 'river', 'latrine']
export const urinalPicture = (id) => ({ at: [FIXTURES.indexOf(id) * 225, 0, 225, 609], x: [-0.75, 0], z: [-0.03, 2] })

// The boss: nine views of his turn (0 at his urinal, 8 toward the stickman), then seven of his stride.
export const VIEWS = 9
export const bossPicture = (turn, step) => {
  const i = step === null ? Math.round(turn * (VIEWS - 1)) : VIEWS + Math.round((step + 1) * 3)
  return { at: [(i % 8) * 252, Math.floor(i / 8) * 330, 252, 330], x: [-0.42, 0.42], z: [-0.02, 1.08] }
}
// His head turns on its own; it can speak in the last four views.
export const headPicture = (turn, talking) => {
  const view = Math.round(turn * (VIEWS - 1))
  const i = talking && view >= 5 ? view + 4 : view
  return { at: [i * 120, 0, 120, 141], x: [-0.2, 0.2], z: [0.9, 1.37] }
}

// The camera they were taken with: level, EYE metres up and DISTANCE metres in front of that plane.
const EYE = 1.5
const DISTANCE = 7.6
// How large something `depth` metres behind the plane looks, and how high its foot stands.
export const shrink = (depth) => DISTANCE / (DISTANCE + depth)
export const footOf = (depth) => EYE * (1 - shrink(depth))
export const seenAt = (z, depth) => EYE + (z - EYE) * shrink(depth)

export const sheet = (name) => document.querySelector('#wc-' + name)
export const ready = (...sheets) => sheets.every((img) => img.complete && img.naturalWidth)
// Draw a picture with its own origin at (x, y); kx and ky are pixels per metre, kx < 0 mirrors it.
export function place(c, img, { at, x: [x0, x1], z: [z0, z1] }, x, y, kx, ky) {
  c.save()
  c.translate(x, y)
  if (kx < 0) c.scale(-1, 1)
  const k = Math.abs(kx)
  c.drawImage(img, ...at, x0 * k, -z1 * ky, (x1 - x0) * k, (z1 - z0) * ky)
  c.restore()
}
