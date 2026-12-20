// Guard dog for level.dog stages: a cartoon puppy that bolts in from the right edge, plants itself
// between the stickman and the bowl, barks, and runs out again. Pure drawing; the schedule lives in dog.js.
import { dogPosition, dogBarking } from './dog.js'
import { contact } from './paint.js'

export function drawDog(b, m, g, t) {
  const dog = g.level.dog
  if (!dog) return
  const pos = dogPosition(dog, g.time)
  if (pos < 0.01) return
  const dir = dogPosition(dog, g.time + 0.03) - pos
  const barking = dogBarking(dog, g.time)
  const running = Math.abs(dir) > 0.0004
  const { c, oval, fill, stroke, linear, radial } = b
  const { X, Y, u } = m
  const s = u * 0.0125
  const x = X(4.7 + (1 - pos) * 7.6),
    y = Y(0)
  const face = dir < -0.0004 ? 1 : -1 // faces left when coming in or standing, right when leaving
  const ink = '#2a1608'
  c.save()
  c.translate(x, y)
  c.scale(face * s, s)
  contact(b, 0, 0, 40, 6, 0.5)
  const cyc = running ? t * 24 : t * 2.2
  // Legs (far pair darker).
  for (const [lx, far, ph] of [
    [-20, true, 0],
    [18, true, Math.PI],
    [-14, false, Math.PI],
    [24, false, 0],
  ]) {
    const sw = running ? Math.sin(cyc + ph) : 0
    const lift = running ? Math.max(0, Math.cos(cyc + ph)) * 7 : 0
    stroke(`M${lx} -22 L${lx + sw * 10} ${-3 - lift}`, far ? '#6e421e' : '#a8672f', 7.5)
    oval(lx + sw * 10 + 2, -2 - lift, 5.2, 3, far ? '#5a3417' : '#f0d3a2', 0, ink, 1.2)
  }
  // Tail wagging.
  const wag = Math.sin(t * (barking ? 26 : 12)) * 9
  stroke(`M-30 -34 Q-44 ${-46 + wag * 0.4} ${-42 + wag} ${-62}`, '#a8672f', 6.5)
  // Body.
  oval(0, -31, 31, 15.5, radial(-8, -40, 2, 0, -31, 34, '#e4a35f', '#c98a4b', '#8a5527'), 0, ink, 1.8)
  oval(2, -22, 20, 7, '#f0d3a2')
  // Collar and tag.
  stroke('M22 -42 Q28 -33 24 -24', '#d02a2e', 4.5)
  oval(26, -25, 2.6, 2.6, '#ffd447', 0, ink, 0.9)
  // Head: tilts up with every bark.
  const tilt = barking ? Math.sin(t * 20) * 0.1 - 0.12 : running ? Math.sin(cyc) * 0.04 : 0
  c.save()
  c.translate(30, -46)
  c.rotate(tilt)
  // Floppy ear flapping while running.
  const flap = running ? Math.sin(cyc * 0.9) * 0.25 : 0.05
  c.save()
  c.rotate(flap)
  fill('M-6 -10 Q-18 -6 -16 12 Q-8 14 -2 4 Z', linear(-16, -10, -2, 12, '#7a4a21', '#52300f'), ink, 1.4)
  c.restore()
  oval(0, 0, 15, 14, radial(-4, -6, 1, 0, 0, 16, '#e8aa66', '#c98a4b', '#9b6030'), 0, ink, 1.8)
  oval(14, 4, 11, 8.5, '#f6dfb8', 0, ink, 1.6)
  oval(23, 0, 3.6, 3, ink)
  oval(8, -5, 3, 3.4, '#fff', 0, ink, 1.1)
  oval(8.8, -5, 1.5, 1.8, ink)
  stroke('M3 -12 L12 -9', ink, 2)
  if (barking) {
    fill('M7 8 L25 6 L23 19 Q14 20 8 14 Z', '#8b1f2a', ink, 1.4)
    fill('M12 14 Q16 20 21 13 Z', '#ff7a8a')
    fill('M9 8 L11 12 L13 8 Z M17 7 L19 11 L21 7 Z', '#fff')
  } else {
    stroke('M10 10 Q16 14 24 9', ink, 2)
  }
  c.restore()
  c.restore()
  if (barking) {
    // "WOOF!" burst above the dog, pulsing with the bark.
    const k = 1 + Math.max(0, Math.sin(t * 20)) * 0.18
    c.save()
    c.translate(x + face * -10 * s, y - 88 * s)
    c.scale(k, k)
    c.font = `900 ${Math.round(Math.max(13, u * 0.2))}px "Be Vietnam Pro", sans-serif`
    c.textAlign = 'center'
    c.lineWidth = 4
    c.strokeStyle = '#2a1608'
    c.fillStyle = '#ffe34a'
    c.strokeText('WOOF!', 0, 0)
    c.fillText('WOOF!', 0, 0)
    c.restore()
  }
}
