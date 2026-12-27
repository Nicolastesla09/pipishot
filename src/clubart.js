// Visual effects for Bar/Club stages (rooms 79-81): sweeping neon spotlights, animated PG-13 club
// dancers behind the stickman/urinal, beat floor glow, and floating musical notes.
import { originOf, standY } from './physics.js'
import { levelFixture } from './fixtures.js'
import { picture } from './scenes.js'
import { DANCER_FRAMES } from './club.js'
import { FONT } from './fonts.js'

const ROOM_LIGHTS = {
  79: ['#ff3ea5', '#2ee6ff', '#a855f7', '#ffd166'],
  80: ['#ff4d8d', '#f5b82e', '#b366ff', '#22d3ee'],
  81: ['#38f2ff', '#ff5cc8', '#818cf8', '#fde047'],
}

// Compute background dancefloor slots clear of the stickman and urinal/toilet.
function dancerSlots(m, g, p, tx, count) {
  const sx = m.X(originOf(g.level, g.time).x)
  const tall = Math.max(60, (-(p.head[1] - 36 * p.headScale) * m.u) / 100)
  const foot = m.Y(standY(g.level)) - 0.14 * tall
  const h = tall * 0.78
  const fixture = levelFixture(g.level)
  const targetLeft = fixture ? m.X(tx + fixture.sprite.x0 * g.level.scale) : m.X(tx - 0.65 * g.level.scale)
  const left = sx + 0.34 * tall
  const right = Math.min(m.w - 0.16 * tall, targetLeft - 0.32 * tall)
  const slots = []
  if (right - left >= 0.4 * tall) {
    const gap = Math.min(h * 0.46, (right - left) / Math.max(1, count))
    const total = gap * (count - 1)
    const start = (left + right - total) * 0.5
    for (let i = 0; i < count; i++) slots.push({ x: start + i * gap, foot: foot - (i % 2) * h * 0.06, h: h * (i % 2 ? 0.94 : 1) })
  } else {
    // Fallback if screen is very narrow: place dancers along the upper/mid backdrop behind him.
    for (let i = 0; i < count; i++) {
      const fx = m.w * (0.2 + (0.62 * i) / Math.max(1, count - 1))
      slots.push({ x: fx, foot: foot - h * 0.1, h: h * 0.85 })
    }
  }
  return slots
}

function drawSilhouette(c, x, foot, h, color, phase, idx) {
  const bob = Math.abs(Math.sin(phase)) * h * 0.035
  const sway = Math.sin(phase * 0.5 + idx) * h * 0.04
  c.save()
  c.translate(x, foot - bob)
  c.fillStyle = color
  c.globalAlpha = 0.72
  // Head
  c.beginPath()
  c.arc(sway * 0.6, -h * 0.84, h * 0.075, 0, Math.PI * 2)
  c.fill()
  // Chic dress/clubwear silhouette
  c.beginPath()
  c.moveTo(sway * 0.4 - h * 0.08, -h * 0.72)
  c.lineTo(sway * 0.4 + h * 0.08, -h * 0.72)
  c.lineTo(h * 0.11, -h * 0.28)
  c.lineTo(-h * 0.11, -h * 0.28)
  c.closePath()
  c.fill()
  // Legs
  c.fillRect(-h * 0.065, -h * 0.28, h * 0.04, h * 0.28)
  c.fillRect(h * 0.025, -h * 0.28, h * 0.04, h * 0.28)
  // Raised dancing arms
  const armY = -h * (0.78 + 0.14 * Math.sin(phase + idx * 1.4))
  c.strokeStyle = color
  c.lineWidth = Math.max(2, h * 0.038)
  c.lineCap = 'round'
  c.beginPath()
  c.moveTo(sway * 0.4 - h * 0.07, -h * 0.68)
  c.lineTo(-h * 0.16, armY)
  c.moveTo(sway * 0.4 + h * 0.07, -h * 0.68)
  c.lineTo(h * 0.16, -h * (0.78 - 0.12 * Math.sin(phase + idx * 1.4)))
  c.stroke()
  c.restore()
}

export function drawClubBack(b, m, g, p, tx, t) {
  const club = g.level.club
  if (!club) return
  const { c } = b
  const { w, h, ground } = m
  const colors = ROOM_LIGHTS[g.level.room] || ROOM_LIGHTS[79]
  const beatHz = (club.bpm || 124) / 60
  const moving = g.motion
  const beat = moving ? t * beatHz : 0.2
  const pulse = 0.5 + 0.5 * Math.cos(beat * Math.PI * 2)

  c.save()
  // Sweeping neon spotlight beams from ceiling
  const seam = ground - 0.6 * m.u
  for (let i = 0; i < 4; i++) {
    const col = colors[i % colors.length]
    const anchorX = w * (0.14 + i * 0.24)
    const sweep = moving ? Math.sin(t * (0.7 + i * 0.18) + i * 1.7) * w * 0.22 : (i - 1.5) * w * 0.08
    const footX = anchorX + sweep
    const beamW = Math.max(48, w * 0.16)
    const grad = c.createLinearGradient(anchorX, 0, footX, seam + m.u * 0.6)
    grad.addColorStop(0, col + (pulse > 0.6 ? '34' : '22'))
    grad.addColorStop(0.65, col + '18')
    grad.addColorStop(1, col + '00')
    c.fillStyle = grad
    c.beginPath()
    c.moveTo(anchorX - 10, 0)
    c.lineTo(anchorX + 10, 0)
    c.lineTo(footX + beamW * 0.75, seam + m.u * 0.55)
    c.lineTo(footX - beamW * 0.75, seam + m.u * 0.55)
    c.closePath()
    c.fill()
  }

  // Subtle pulsing LED glow along floor seam
  const strip = c.createLinearGradient(0, seam - 8, 0, ground)
  const glowCol = colors[Math.floor(beat * 0.5) % colors.length]
  strip.addColorStop(0, glowCol + (moving ? (pulse > 0.55 ? '30' : '1a') : '1c'))
  strip.addColorStop(1, glowCol + '00')
  c.fillStyle = strip
  c.fillRect(0, seam - 8, w, ground - seam + 8)

  // Animated PG-13 club dancers behind the stickman/urinal
  const slots = dancerSlots(m, g, p, tx, club.dancers.length)
  club.dancers.forEach((id, idx) => {
    const slot = slots[idx]
    if (!slot) return
    const img = picture('dancer-' + id)
    const phase = beat * Math.PI * 2 + idx * 1.35
    const bob = moving ? Math.abs(Math.sin(phase)) * slot.h * 0.025 : 0
    const sway = moving ? Math.sin(phase * 0.5) * slot.h * 0.02 : 0
    const col = colors[(idx + 1) % colors.length]
    // Soft neon floor halo under each dancer
    const halo = c.createRadialGradient(slot.x, slot.foot + 2, 2, slot.x, slot.foot + 2, slot.h * 0.28)
    halo.addColorStop(0, col + '55')
    halo.addColorStop(1, col + '00')
    c.fillStyle = halo
    c.fillRect(slot.x - slot.h * 0.3, slot.foot - 6, slot.h * 0.6, 16)

    if (img && img.naturalWidth) {
      const fw = img.naturalWidth / DANCER_FRAMES
      const fh = img.naturalHeight
      const frame = moving ? Math.floor((beat * 2 + idx * 1.7) % DANCER_FRAMES) : idx % DANCER_FRAMES
      const drawW = (slot.h * fw) / fh
      const flip = idx % 2 === 1 ? -1 : 1
      c.save()
      c.translate(slot.x + sway, slot.foot - bob)
      c.scale(flip, 1)
      c.globalAlpha = 0.9
      c.drawImage(img, frame * fw, 0, fw, fh, -drawW / 2, -slot.h, drawW, slot.h)
      c.restore()
    } else {
      drawSilhouette(c, slot.x, slot.foot, slot.h, col, phase, idx)
    }
  })

  // Faint dizzy vignette pulse when motion is enabled
  if (moving && pulse > 0.68) {
    const edge = c.createRadialGradient(w * 0.5, h * 0.45, Math.min(w, h) * 0.32, w * 0.5, h * 0.45, Math.max(w, h) * 0.72)
    edge.addColorStop(0, 'rgba(0,0,0,0)')
    edge.addColorStop(1, glowCol + '1a')
    c.fillStyle = edge
    c.fillRect(0, 0, w, h)
  }
  c.restore()
}

export function drawClubFront(b, m, g, t) {
  const club = g.level.club
  if (!club || !g.motion) return
  const { c } = b
  const { w, ground } = m
  const colors = ROOM_LIGHTS[g.level.room] || ROOM_LIGHTS[79]
  const beatHz = (club.bpm || 124) / 60
  const baseTop = Math.max(88, ground - m.u * 2.5)
  c.save()
  c.font = `900 ${Math.round(Math.max(15, Math.min(24, m.u * 0.22)))}px ${FONT}`
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  // Floating musical notes on left & right margins only (never over aim/urinal/HUD)
  for (let i = 0; i < 4; i++) {
    const side = i % 2 === 0 ? 0.08 : 0.92
    const drift = ((t * beatHz * 0.32 + i * 0.37) % 1)
    const x = w * side + Math.sin(t * 2.1 + i * 1.9) * 10
    const y = baseTop + (1 - drift) * 90 - 20
    const alpha = Math.sin(drift * Math.PI) * 0.78
    if (alpha <= 0.05) continue
    c.globalAlpha = alpha
    c.strokeStyle = '#090b12cc'
    c.lineWidth = 3
    const note = i % 2 ? '♫' : '♪'
    c.strokeText(note, x, y)
    c.fillStyle = colors[i % colors.length]
    c.fillText(note, x, y)
  }
  c.restore()
}
