// The woman of the horror stages (art/scenes/ghost-*.webp, tools/ghost.py). src/haunt.js says when and
// where; this only draws. Her pictures are fetched when such a stage is first drawn, and until one has
// arrived nothing of it is shown. A frame is a few drawImage calls: the tints are made once.
import { hauntAt, haunts } from './haunt.js'
import { picture } from './scenes.js'

export const GHOST_PICTURES = ['ghost-far', 'ghost-near', 'ghost-lunge', 'ghost-lunge2', 'ghost-lunge3']
const LENGTH = 0.95 // s, the lunge in src/haunt.js
const RUSH = 0.18,
  GONE = 0.68, // she is cut to black
  BACK = 0.75 // and the room comes back
const ORDER = [0, 1, 0, 2, 1, 2, 0, 1] // the jitter between her three faces

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const smooth = (v) => {
  const t = clamp(v, 0, 1)
  return t * t * (3 - 2 * t)
}
const made = new Map()
// A copy painted once: `paint` lays its tint, if any, over the picture's own shape.
function tinted(img, key, paint, size = 1) {
  let el = made.get(key)
  if (!el || el.from !== img) {
    el = document.createElement('canvas')
    el.width = Math.round(img.naturalWidth * size)
    el.height = Math.round(img.naturalHeight * size)
    el.from = img
    const g = el.getContext('2d')
    g.drawImage(img, 0, 0, el.width, el.height)
    if (!paint) {
      made.set(key, el)
      return el
    }
    paint(g, el.width, el.height)
    made.set(key, el)
  }
  return el
}
// Far off she stands half in the dark: the gloom takes her from the floor up.
const dim = (g, w, h) => {
  g.globalCompositeOperation = 'source-atop'
  const shade = g.createLinearGradient(0, 0, 0, h)
  shade.addColorStop(0, 'rgba(2,8,10,0.12)')
  shade.addColorStop(0.55, 'rgba(2,8,10,0.28)')
  shade.addColorStop(1, 'rgba(2,8,10,0.75)')
  g.fillStyle = shade
  g.fillRect(0, 0, w, h)
}
// A colour half of the picture: what is dark stays dark, and the shape is cut out again.
const flat = (colour) => (g, w, h) => {
  const whole = g.getImageData(0, 0, w, h)
  g.globalCompositeOperation = 'multiply'
  g.fillStyle = colour
  g.fillRect(0, 0, w, h)
  const out = g.getImageData(0, 0, w, h)
  for (let i = 3; i < out.data.length; i += 4) out.data[i] = whole.data[i]
  g.putImageData(out, 0, 0)
}

const farCopy = (img) => tinted(img, 'far', dim)
// The three faces and their red and blue halves (half size: they are only a fringe).
const COPIES = [['', null, 1], ['r', flat('rgb(255,20,30)'), 0.5], ['c', flat('rgb(20,200,255)'), 0.5]]
const faceCopy = (img, i, [tag, paint, size]) => tinted(img, 'face' + i + tag, paint, size)

// Everything she is drawn from is made before it is needed, one copy a frame, so that the scare itself
// only draws. A speck of it on the stage hands it to the graphics card too.
function warm(c, imgs, motion) {
  const jobs = [imgs[0] && ['far', () => farCopy(imgs[0]), imgs[0]]]
  if (motion)
    for (let i = 0; i < 3; i++)
      for (const copy of COPIES) jobs.push(imgs[2 + i] && ['face' + i + copy[0], () => faceCopy(imgs[2 + i], i, copy), imgs[2 + i]])
  const next = jobs.find((job) => job && made.get(job[0])?.from !== job[2])
  if (!next) return
  c.save()
  c.globalAlpha = 0.004
  c.drawImage(next[1](), 0, 0, 1, 1)
  c.restore()
}

// How tall he stands on screen, head and all.
export const heightOf = (p, u) => ((18 * p.headScale - p.head[1]) * u) / 100

// Far off and nearer: drawn before anything that stands in the room, so all of it is in front of her.
export function drawGhostBehind(c, m, g, p, top) {
  if (!haunts(g.level) || (g.cast && !g.cast.some((act) => act.startsWith('woman')))) return
  const imgs = GHOST_PICTURES.map(picture)
  let h = hauntAt(g.level, g.time, g.motion, g.cast)
  if (h?.act && h.act !== 'woman') h = null // another act: only get her pictures ready
  if (h?.phase === 'lunge') return
  warm(c, imgs, g.motion)
  if (!h) return
  const img = imgs[h.phase === 'far' ? 0 : 1]
  if (!img) return
  const { w, ground, u } = m
  const tall = heightOf(p, u)
  c.save()
  if (h.phase === 'far') {
    // She does not move at all. At the end, a blink of darkness and the place is empty.
    if (g.motion && h.k > 0.9) {
      if (h.k < 0.94) {
        c.fillStyle = 'rgba(0,3,5,0.5)'
        c.fillRect(-20, -20, w + 40, m.h + 40)
      }
    } else {
      const foot = ground - u * 0.42
      const height = Math.min(tall * 1.3, foot - top)
      const width = (height * img.naturalWidth) / img.naturalHeight
      c.globalAlpha = 0.92 * smooth(h.k / 0.4) * (g.motion ? 1 : smooth((1 - h.k) / 0.3))
      c.drawImage(farCopy(img), w * (0.5 + h.side * 0.07) - width / 2, foot - height, width, height)
    }
  } else {
    // Knees up, so the picture's foot is at her knees: much larger than he is, and nearer the middle.
    const foot = ground - u * 0.04
    const height = Math.min(tall * 2.1, foot - top)
    const width = (height * img.naturalWidth) / img.naturalHeight
    const sway = g.motion ? Math.sin(g.time * 1.3) * u * 0.006 : 0
    c.globalAlpha = 0.96 * smooth(h.k / (g.motion ? 0.12 : 0.3)) * smooth((1 - h.k) / (g.motion ? 0.08 : 0.3))
    c.drawImage(img, w * (0.5 + h.side * 0.07) - width / 2 + sway, foot - height, width, height)
  }
  c.restore()
}

// She comes at the screen. Returns true if something was laid over the room, so that the caller puts
// the toilet back in front of it. haunt.js never gives a lunge with reduced motion.
export function drawGhostLunge(c, m, g, top) {
  const h = hauntAt(g.level, g.time, g.motion, g.cast)
  if (h?.phase !== 'lunge' || (h.act && h.act !== 'woman')) return false
  const faces = [2, 3, 4].map((i) => picture(GHOST_PICTURES[i])).map((img, i) => img && { img, i }).filter(Boolean)
  if (!faces.length) return false
  const { w, ground } = m
  const s = h.k * LENGTH,
    wide = w > m.h // she is larger than the screen there, and the rest of it goes darker
  // One fall of the light, one cut to near black, one return.
  const dark = s < GONE ? (wide ? 0.88 : 0.72) * smooth(s / RUSH) : s < BACK ? 0.94 : 0.94 * (1 - smooth((s - BACK) / (LENGTH - BACK)))
  c.save()
  c.globalAlpha = dark
  c.fillStyle = '#000304'
  c.fillRect(-20, -20, w + 40, m.h + 40)
  if (s < GONE) {
    const beat = s < RUSH ? 0 : Math.floor((s - RUSH) / 0.065)
    const face = faces[ORDER[beat % ORDER.length] % faces.length]
    const { img } = face
    const [plain, red, blue] = COPIES.map((copy) => faceCopy(img, face.i, copy))
    const grown = s < RUSH ? 0.16 + 0.84 * (s / RUSH) ** 2.2 : 1 + (s - RUSH) * 0.16
    const full = wide ? m.h * 1.25 : Math.min(Math.max((ground - top) * 1.1, m.h * 0.78), (w * 1.55 * img.naturalHeight) / img.naturalWidth)
    const height = full * grown,
      width = (height * img.naturalWidth) / img.naturalHeight
    const jolt = s < RUSH ? 0 : Math.max(4, full * 0.014)
    const x = w / 2 + jolt * Math.sin(beat * 2.7),
      y = (wide ? m.h * 0.48 : Math.max(top + full * 0.46, top + (ground - top) * 0.52)) + jolt * Math.cos(beat * 4.1)
    c.translate(x, y)
    c.rotate(jolt ? 0.035 * Math.sin(beat * 5.3) : 0)
    c.globalAlpha = 1
    c.drawImage(plain, -width / 2, -height / 2, width, height)
    // The colours split apart.
    const split = Math.max(3, width * 0.018) * (beat % 3 === 1 ? 1.6 : 1)
    c.globalAlpha = 0.22
    c.drawImage(red, -width / 2 - split, -height / 2, width, height)
    c.drawImage(blue, -width / 2 + split, -height / 2, width, height)
  }
  c.restore()
  return true
}
