import { t as tr } from './i18n.js'
// Guard dog for level.dog stages: a German Shepherd who peeks in from the right just before he gallops
// in, plants himself between the stickman and the bowl, barks, and bolts back out. His frames are
// rendered by tools/critters.py. Pure drawing; the schedule lives in dog.js.
import { dogPosition, dogBarking } from './dog.js'
import { contact } from './paint.js'
import { sheet, ready, place } from './restroomart.js'

// Eight frames of the gallop, then standing, and barking with his mouth half and wide open.
const STAND = 8
const frame = (i) => ({ at: [(i % 4) * 447, Math.floor(i / 4) * 307, 447, 307], x: [-0.86, 0.86], z: [-0.08, 1.1] })

export function drawDog(b, m, g, t) {
  const dog = g.level.dog
  if (!dog) return
  const pos = dogPosition(dog, g.time)
  const soon = pos < 0.04 && dogPosition(dog, g.time + 0.35) > 0
  const { c, oval } = b
  const { X, Y, u, w } = m
  const s = u * 0.0132
  const k = u * 1.1 // pixels per metre of dog
  const img = sheet('dog')
  if (!ready(img)) return

  // His head round the edge of the picture right before he rushes in.
  if (soon) {
    place(c, img, frame(STAND), w + 0.3 * k, Y(0), -k, k)
    c.save()
    c.translate(w - 8, Y(0) - 60 * s)
    c.scale(s, s)
    // Alert badge
    const pulse = 1 + Math.sin(t * 20) * 0.14
    c.save()
    c.translate(-18, -30)
    c.scale(pulse, pulse)
    oval(0, 0, 9, 9, '#ffcf34', 0, '#5a3204', 1.8)
    c.font = '900 13px "Be Vietnam Pro", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "Noto Sans SC", sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#241504'
    c.fillText('!', 0, 0.5)
    c.restore()
    c.restore()
    return
  }

  if (pos < 0.01) return
  const dir = dogPosition(dog, g.time + 0.03) - pos
  const barking = dogBarking(dog, g.time)
  const running = Math.abs(dir) > 0.0004
  const x = X(4.7 + (1 - pos) * 7.6),
    y = Y(0)
  const face = dir < -0.0004 ? 1 : -1 // faces left when coming in or standing, right when leaving

  c.save()
  c.translate(x, y)
  c.scale(face * s, s)
  contact(b, 0, 0, 46, 7, 0.52)

  // Sprinting dust puffs kicked up behind paws
  if (running && g.motion) {
    c.fillStyle = 'rgba(235, 224, 204, 0.48)'
    for (let i = 0; i < 4; i++) {
      const k = (t * 6 + i * 0.27) % 1
      const dx = -24 - k * 28
      const dy = -4 - k * 11
      const r = 3.5 + k * 6.5
      c.globalAlpha = 0.55 * (1 - k)
      c.beginPath()
      c.arc(dx, dy, r, 0, Math.PI * 2)
      c.fill()
    }
    c.globalAlpha = 1
  }

  c.restore()
  // Four strides a second; standing, he breathes; barking, his jaws snap.
  const view = running
    ? Math.floor(t * 32) % 8
    : barking
      ? STAND + 1 + (Math.sin(t * 22) > 0 ? 1 : 0)
      : STAND
  const breath = running ? 1 : 1 + Math.sin(t * (barking ? 22 : 2.4)) * 0.006
  place(c, img, frame(view), x, y, face * k, k * breath)

  if (barking) {
    // Animated sonic bark arcs & bold "WOOF!" burst
    const pulse = (t * 5) % 1
    c.save()
    c.translate(x + face * 64 * s, y - 48 * s)
    c.scale(face, 1)
    c.strokeStyle = '#ffe66d'
    for (let i = 0; i < 2; i++) {
      const k = (pulse + i * 0.5) % 1
      c.globalAlpha = 0.85 * (1 - k)
      c.lineWidth = 2.6
      c.beginPath()
      c.arc(0, 0, (12 + k * 28) * s, -0.58, 0.58)
      c.stroke()
    }
    c.restore()

    const k = 1 + Math.max(0, Math.sin(t * 20)) * 0.16
    c.save()
    c.translate(x + face * -6 * s, y - 94 * s)
    c.scale(k, k)
    c.font = `900 ${Math.round(Math.max(13, u * 0.2))}px "Be Vietnam Pro", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "Noto Sans SC", sans-serif`
    c.textAlign = 'center'
    c.lineWidth = 4.5
    c.strokeStyle = '#241308'
    c.fillStyle = '#ffe34a'
    c.strokeText(tr(g.lang, 'woof'), 0, 0)
    c.fillText(tr(g.lang, 'woof'), 0, 0)
    c.restore()
  }
}
