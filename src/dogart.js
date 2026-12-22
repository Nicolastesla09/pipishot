import { t as tr } from './i18n.js'
// Guard dog for level.dog stages: a lifelike, shaded German Shepherd watchdog that peeks from
// the right doorway right before sprinting in, plants itself between the stickman and the bowl,
// barks with sonic arcs, and bolts back out. Pure drawing; schedule lives in dog.js.
import { dogPosition, dogBarking } from './dog.js'
import { contact } from './paint.js'

export function drawDog(b, m, g, t) {
  const dog = g.level.dog
  if (!dog) return
  const pos = dogPosition(dog, g.time)
  const soon = pos < 0.04 && dogPosition(dog, g.time + 0.35) > 0
  const { c, oval, fill, stroke, linear, radial } = b
  const { X, Y, u, w } = m
  const s = u * 0.0132
  const ink = '#211308'

  // Doorway warning peek right before the dog rushes in.
  if (soon) {
    const px = w - 8
    const py = Y(0) - 42 * s
    c.save()
    c.translate(px, py)
    c.scale(s, s)
    // Open stall/door frame edge
    fill('M-6 -46 H14 V50 H-6 Z', '#3e2d20', '#1a110a', 1.6)
    // Pointed ear + dark snout peeking out
    fill('M-10 -12 L-22 -26 L-4 -20 Z', '#2b1f16', ink, 1.4)
    oval(-12, -2, 13, 10, '#c89252', 0, ink, 1.4)
    oval(-22, 1, 7, 5, '#302218', 0, ink, 1.2)
    oval(-28, -1, 3, 2.4, '#140e0a')
    oval(-14, -5, 2.3, 2.6, '#fff', 0, ink, 0.9)
    oval(-15, -5, 1.2, 1.4, '#111')
    // Alert badge
    const pulse = 1 + Math.sin(t * 20) * 0.14
    c.save()
    c.translate(-18, -36)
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

  const cyc = running ? t * 25 : t * 2.4
  const bob = running ? Math.abs(Math.sin(cyc)) * -5.5 : Math.sin(cyc) * 1.1

  // Articulated 2-joint legs (far pair shaded darker)
  for (const [lx, hipY, far, ph, isHind] of [
    [-21, -30, true, 0, true],
    [18, -32, true, Math.PI, false],
    [-16, -29, false, Math.PI, true],
    [22, -31, false, 0, false],
  ]) {
    const sw = running ? Math.sin(cyc + ph) : 0
    const lift = running ? Math.max(0, Math.cos(cyc + ph)) * 9 : 0
    const kneeX = lx + (isHind ? 4 : -2) + sw * 6
    const kneeY = hipY + 14 - lift * 0.4
    const pawX = lx + sw * 13 + (isHind ? -2 : 3)
    const pawY = -2 - lift
    const coat = far ? '#6e4520' : '#b87a3d'
    const sock = far ? '#82572e' : '#dfb074'
    stroke(`M${lx} ${hipY + bob} L${kneeX} ${kneeY + bob * 0.5}`, ink, 11.2)
    stroke(`M${lx} ${hipY + bob} L${kneeX} ${kneeY + bob * 0.5}`, coat, 8.2)
    stroke(`M${kneeX} ${kneeY + bob * 0.5} L${pawX} ${pawY}`, ink, 8.6)
    stroke(`M${kneeX} ${kneeY + bob * 0.5} L${pawX} ${pawY}`, sock, 6)
    oval(pawX + 2.5, pawY - 0.5, 6.2, 3.2, far ? '#5c391c' : '#e6be85', 0, ink, 1.3)
    if (!far) {
      stroke(`M${pawX + 5} ${pawY - 1.5} v3 M${pawX + 7} ${pawY - 1.2} v2.4`, ink, 0.9)
    }
  }

  // Bristled bushy German Shepherd tail
  const wag = Math.sin(t * (barking ? 26 : 11)) * 8
  const tailPath = `M-29 ${-37 + bob} Q-48 ${-42 + bob + wag * 0.4} -50 ${-24 + bob + wag} Q-43 ${-22 + bob} -34 ${-30 + bob} Z`
  fill(tailPath, linear(-50, -40, -29, -24, '#241a12', '#6b4423', '#c88c4b'), ink, 1.6)

  // Muscular torso with dark saddle blanket coat
  const body = `M-32 ${-34 + bob} Q-28 ${-49 + bob} -4 ${-47 + bob} Q16 ${-46 + bob} 29 ${-43 + bob} Q35 ${-30 + bob} 22 ${-20 + bob} Q0 ${-16 + bob} -24 ${-22 + bob} Q-35 ${-26 + bob} -32 ${-34 + bob} Z`
  fill(body, radial(-4, -42 + bob, 4, 2, -32 + bob, 36, '#e3aa62', '#bd7e3e', '#804f22'), ink, 1.9)
  // Dark saddle fur patch over back
  fill(
    `M-28 ${-36 + bob} Q-14 ${-48 + bob} 8 ${-46 + bob} Q18 ${-44 + bob} 12 ${-34 + bob} Q-4 ${-28 + bob} -24 ${-31 + bob} Z`,
    linear(-24, -48 + bob, 14, -30 + bob, '#1f1610', '#3d2a1b', '#5a3d24'),
  )
  // Fluffy chest ruff
  fill(
    `M16 ${-43 + bob} Q29 ${-40 + bob} 32 ${-31 + bob} Q28 ${-23 + bob} 18 ${-21 + bob} L14 ${-28 + bob} Z`,
    linear(16, -42 + bob, 32, -22 + bob, '#f2cc92', '#cc9150'),
  )

  // Heavy leather collar + metallic buckle + brass ID tag
  stroke(`M20 ${-45 + bob} Q28 ${-35 + bob} 22 ${-24 + bob}`, '#8a1b1f', 5.8)
  stroke(`M21 ${-43 + bob} Q26 ${-35 + bob} 22 ${-26 + bob}`, '#c42e34', 2.4)
  b.box(22, -35 + bob, 5, 5, 1, '#e6eef2', '#2b3238', 1)
  oval(27, -25 + bob, 3.2, 3.2, '#ffd84d', 0, '#5a3b04', 1)

  // Expressive shaded head
  const tilt = barking ? Math.sin(t * 22) * 0.1 - 0.1 : running ? Math.sin(cyc) * 0.045 : 0
  c.save()
  c.translate(31, -47 + bob)
  c.rotate(tilt)

  // Back upright pointed ear
  fill('M-8 -9 L-12 -30 L3 -13 Z', '#302116', ink, 1.5)
  fill('M-7 -12 L-10 -24 L-1 -14 Z', '#8f5d42')

  // Cranium & dark mask
  oval(0, 0, 15.5, 14, radial(-5, -7, 1, 0, 0, 17, '#e6ad67', '#be7f40', '#7a4a20'), 0, ink, 1.8)
  // Upright front ear
  fill('M-1 -10 L6 -31 L12 -11 Z', '#302116', ink, 1.5)
  fill('M2 -12 L6 -25 L9 -13 Z', '#a66e50')

  // Long dark shepherd muzzle
  fill('M9 -4 L27 0 Q30 4 27 8 L8 9 Z', linear(9, -4, 27, 8, '#3d2a1c', '#261a12'), ink, 1.6)
  // Glossy wet nose
  oval(27, 1.5, 4.2, 3.2, '#140f0c', 0, '#000', 1)
  oval(25.8, 0.4, 1.5, 0.9, 'rgba(255,255,255,0.65)')

  // Stern eye + furrowed brow
  oval(9, -4.5, 3.2, 3.4, '#fff', 0, ink, 1.1)
  oval(9.8, -4.5, 1.6, 1.8, '#2b1608')
  oval(10.3, -5.2, 0.6, 0.6, '#fff')
  stroke('M3 -11 L13 -7.5', ink, 2.5)

  // Jaw, teeth & tongue when barking
  if (barking) {
    const jaw = 3 + Math.max(0, Math.sin(t * 22)) * 4
    fill(`M8 7 L25 6 L22 ${15 + jaw} Q14 ${18 + jaw} 7 12 Z`, '#6e1620', ink, 1.5)
    // Pink tongue
    fill(`M12 ${11 + jaw * 0.4} Q18 ${18 + jaw} 23 ${13 + jaw * 0.7} Q18 ${12 + jaw * 0.2} 12 ${11 + jaw * 0.4} Z`, '#ff7a8a')
    // Sharp white fangs
    fill('M10 7 L12.5 12 L14.5 7 Z M20 6.5 L22 11.5 L24 6.5 Z', '#fff', '#4a3a30', 0.6)
    fill(`M18 ${14 + jaw * 0.8} L20 ${10 + jaw * 0.6} L21.5 ${14 + jaw * 0.8} Z`, '#fff')
  } else {
    stroke('M10 8.5 Q18 11 25 7.5', ink, 2.1)
  }
  c.restore()
  c.restore()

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
