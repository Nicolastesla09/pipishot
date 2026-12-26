// The rendered people: one sheet of poses per man (art/scenes/man-<person>.webp, fetched like the rooms)
// and its atlas, which is small enough to ship in the page. A frame is cut tight, with (ax, ay) the point
// of the floor under him; `ppm` is its scale, so the men keep their real heights.
import man0 from '../art/scenes/man-0.json' with { type: 'json' }
import man1 from '../art/scenes/man-1.json' with { type: 'json' }
import man2 from '../art/scenes/man-2.json' with { type: 'json' }
import man3 from '../art/scenes/man-3.json' with { type: 'json' }
import man4 from '../art/scenes/man-4.json' with { type: 'json' }
import man5 from '../art/scenes/man-5.json' with { type: 'json' }
import man6 from '../art/scenes/man-6.json' with { type: 'json' }
import man7 from '../art/scenes/man-7.json' with { type: 'json' }
import man8 from '../art/scenes/man-8.json' with { type: 'json' }
import man9 from '../art/scenes/man-9.json' with { type: 'json' }
import man10 from '../art/scenes/man-10.json' with { type: 'json' }
import man11 from '../art/scenes/man-11.json' with { type: 'json' }
import man12 from '../art/scenes/man-12.json' with { type: 'json' }
import man13 from '../art/scenes/man-13.json' with { type: 'json' }
import man14 from '../art/scenes/man-14.json' with { type: 'json' }
import man15 from '../art/scenes/man-15.json' with { type: 'json' }

const sheetOf = (atlas) => ({ ...atlas, frames: new Map(atlas.frames.map((f) => [f.name, f])) })
// 0-7 are the men the stage order deals; 8-10 are for group scenes; 11-14 joined later (the sleep leader, the
// kind manager, the older colleague and the ideas man); 15 is the snake boss.
export const PEOPLE = new Map([man0, man1, man2, man3, man4, man5, man6, man7, man8, man9, man10, man11, man12, man13, man14, man15].map((atlas) => [atlas.person, sheetOf(atlas)]))
export const personName = (person) => (PEOPLE.has(person) ? 'man-' + person : null)

// The top of his head and the end of his nose, in metres above and ahead of the point under him.
export function personSize(atlas, img) {
  const rest = atlas.frames.get('talk-rest'),
    profile = atlas.frames.get('turn-0') // facing right
  return { top: rest.ay / atlas.ppm, nose: ((img ? headReach(img, profile) : profile.w) - profile.ax) / atlas.ppm }
}
// How far right his head reaches in a frame: the whole frame also holds his belly, hands and props.
const reaches = new WeakMap()
function headReach(img, f) {
  if (!reaches.has(img)) {
    const cv = document.createElement('canvas')
    cv.width = f.w
    cv.height = Math.round(f.h * 0.16)
    const c = cv.getContext('2d', { willReadFrequently: true })
    c.drawImage(img, f.x, f.y, cv.width, cv.height, 0, 0, cv.width, cv.height)
    const { data } = c.getImageData(0, 0, cv.width, cv.height)
    let right = 0
    for (let i = 3; i < data.length; i += 4) if (data[i] > 60) right = Math.max(right, ((i - 3) / 4) % cv.width)
    reaches.set(img, right + 1)
  }
  return reaches.get(img)
}

// The walk is driven by the ground covered (metres), so his feet do not slide.
export function walkFrame(atlas, metres) {
  const { frames, stride } = atlas.walk
  const k = metres / stride
  return 'walk-' + String(Math.floor((k - Math.floor(k)) * frames) % frames).padStart(2, '0')
}
export const PASSING = 'walk-04' // feet together: the still frame of a walk with motion off
export const TURN_TIME = 0.32
// Turning on the spot: k 0..1 from facing right to facing left.
export const turnFrame = (k) => 'turn-' + Math.round(Math.max(0, Math.min(1, k)) * 4)
// At the urinal, by how far his head has come round.
export const urinalFrame = (look) => (look < 0.25 ? 'urinal-wall' : look < 0.75 ? 'urinal-half' : 'urinal-look')

const MOUTHS_PER_SECOND = 14
// The mouth follows the words being said, `since` seconds after they began.
export function mouthFrame(text, since) {
  const ch = text[Math.floor(Math.max(0, since) * MOUTHS_PER_SECOND) % text.length] || ' '
  if (/[\s.,!?;:…，。！？]/.test(ch)) return 'talk-rest'
  if (/[aáàâäã]/i.test(ch)) return 'talk-ah'
  if (/[oóòôöuúùûü]/i.test(ch)) return 'talk-oh'
  if (ch.charCodeAt(0) > 0x2e7f) return ['talk-ah', 'talk-small', 'talk-oh', 'talk-small'][ch.charCodeAt(0) % 4]
  return 'talk-small'
}
export const blinking = (time, person) => (time + person * 1.3) % 3.7 < 0.12

// The sheet in the room's light, like the urinals. Made once per sheet and tone.
const tinted = new WeakMap()
function toned(img, tone) {
  if (!tone) return img
  let byTone = tinted.get(img)
  if (!byTone) tinted.set(img, (byTone = new Map()))
  let cv = byTone.get(tone)
  if (!cv) {
    cv = document.createElement('canvas')
    cv.width = img.naturalWidth
    cv.height = img.naturalHeight
    const c = cv.getContext('2d')
    c.drawImage(img, 0, 0)
    c.globalCompositeOperation = 'source-atop'
    c.fillStyle = tone
    c.fillRect(0, 0, cv.width, cv.height)
    byTone.set(tone, cv)
  }
  return cv
}

export const FADE = 0.06 // s
const poses = new WeakMap() // game -> Map(slot -> { group, last, from, at })
// Frames of one group (a walk, a turn, a talking face) cut straight to each other.
const groupOf = (name) => (name.startsWith('urinal') ? name : name.split('-')[0])
function frame(c, img, atlas, { name, mirror }, x, y, k, sy) {
  const f = atlas.frames.get(name)
  const s = k / atlas.ppm
  c.save()
  c.translate(x, y)
  c.scale(mirror ? -s : s, s * sy)
  c.drawImage(img, f.x, f.y, f.w, f.h, -f.ax, -f.ay, f.w, f.h)
  c.restore()
}
// Draw one man with the point under him at (x, y), k pixels per metre. `slot` tells the figures of a
// stage apart, so that a change of pose can ease over.
export function drawPerson(c, g, slot, { atlas, img }, name, x, y, k, { mirror = false, tone = null, sy = 1 } = {}) {
  if (!atlas.frames.has(name)) name = 'talk-rest'
  let slots = poses.get(g)
  if (!slots) poses.set(g, (slots = new Map()))
  const now = { name, mirror, atlas }
  let pose = slots.get(slot)
  if (!pose) slots.set(slot, (pose = { last: now, from: null, at: 0 }))
  else if (pose.last.atlas !== atlas) pose.from = null
  else if (groupOf(pose.last.name) !== groupOf(name) || pose.last.mirror !== mirror) {
    pose.from = pose.last
    pose.at = g.time
  }
  pose.last = now
  const art = toned(img, tone)
  const t = g.motion && pose.from ? (g.time - pose.at) / FADE : 1
  if (t >= 0 && t < 1) {
    frame(c, art, atlas, pose.from, x, y, k, sy)
    c.save()
    c.globalAlpha *= t
    frame(c, art, atlas, now, x, y, k, sy)
    c.restore()
  } else frame(c, art, atlas, now, x, y, k, sy)
}
