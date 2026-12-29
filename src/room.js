import { brushes, contact, stops } from './paint.js'
export { contact }
import { windAt } from './physics.js'
import { prng } from './paint.js'
import { drawNewRoom } from './rooms2.js'
import { filmGrain } from './materials.js'
import { picture, pictureRoom } from './scenes.js'
import { glow, shade, block } from './materials.js'
import { isOfficePlace } from './office.js'
import { paintOffice } from './office-view.js'
import { arenaWidth } from './camera.js'

// Some rooms are pictures (2160 x 1200: the back wall above row 900, the floor below), loaded on
// demand (pictureRoom in src/scenes.js). Until one arrives, or without the files, a painted room stands
// in: for 43 and up one of the same mood, for the others their own.
const STAND_INS = { 43: 11, 44: 21, 45: 33, 46: 22, 47: 27, 48: 35, 49: 40, 50: 32, 51: 17, 52: 12, 53: 25, 54: 23,
  55: 15, 56: 14, 57: 32, 58: 22, 59: 4, 60: 23, 61: 40, 62: 22, 63: 41, 64: 40, 65: 41, 66: 15, 67: 4, 68: 23,
  69: 26, 70: 25, 71: 20, 72: 25, 73: 12, 74: 20, 75: 12, 76: 26, 77: 25, 78: 20, 79: 17, 80: 9, 81: 11,
  82: 4, 83: 22, 84: 24, 85: 11, 86: 15, 87: 7, 88: 9, 89: 28, 90: 32, 91: 36, 92: 12, 93: 18, 94: 34 }
function paintPicture(c, img, w, h, seam, desert) {
  // The wall keeps its proportions and covers the screen above the seam; the floor fills the rest.
  const k = Math.max(w / 2160, (desert ? 0.65 : 1) * seam / 900)
  const wide = 2160 * k,
    left = (w - wide) / 2
  // Extend only the empty sky on tall screens so both saguaros stay in shot.
  const sky = seam - 820 * k
  if (desert && sky > 0) {
    c.drawImage(img, 0, 0, 2160, 80, left, 0, wide, sky + 1)
    c.drawImage(img, 0, 80, 2160, 820, left, sky, wide, 820 * k + 1)
  } else c.drawImage(img, 0, 0, 2160, 900, left, seam - 900 * k, wide, 900 * k + 1)
  c.drawImage(img, 0, 900, 2160, 300, left, seam, wide, h - seam)
}

// Painted over the aquarium picture: lantern jellyfish and an old green diving helmet on the sill.
function aquarium(b, w, seam) {
  const { c } = b
  const u = Math.max(120, Math.min(seam, w * 0.55))
  c.lineCap = 'round'
  for (const [x, y, r, col, lit] of [[w * 0.66, seam * 0.3, u * 0.1, '#8c4cff', '#c8a4ff'], [w * 0.5, seam * 0.47, u * 0.055, '#ff3f8e', '#ff9ac4'], [w * 0.8, seam * 0.5, u * 0.04, '#1cc8c0', '#a4fff0']]) {
    glow(b, x, y, r * 3, col, 0.3)
    c.strokeStyle = col
    c.lineWidth = Math.max(1, r * 0.09)
    c.beginPath()
    for (let k = -3; k <= 3; k++) {
      c.moveTo(x + k * r * 0.24, y)
      c.bezierCurveTo(x + k * r * 0.5, y + r * 0.8, x - k * r * 0.05, y + r * 1.3, x + k * r * 0.34, y + r * (2.1 - Math.abs(k) * 0.2))
    }
    c.stroke()
    c.beginPath()
    c.moveTo(x - r, y)
    c.bezierCurveTo(x - r, y - r * 1.35, x + r, y - r * 1.35, x + r, y)
    c.quadraticCurveTo(x, y - r * 0.28, x - r, y)
    c.fillStyle = b.radial(x - r * 0.3, y - r * 0.7, 0, x, y - r * 0.3, r * 1.25, lit, col, col + 'b0')
    c.fill()
  }
  const x = w * 0.4,
    r = u * 0.12,
    y = seam - r * 0.95
  const brass = b.linear(x - r, y - r, x + r, y + r, '#a4f0dc', '#2c9484', '#0c3c38')
  shade(b, x + r * 0.3, seam, r * 1.5, r * 0.3, 0.55)
  block(b, x - r * 0.95, y + r * 0.55, r * 1.9, r * 0.42, '#1c6c64', { r: r * 0.12, shadow: 0 })
  b.oval(x, y, r * 0.82, r * 0.8, brass)
  b.oval(x + r * 0.08, y, r * 0.44, r * 0.42, '#0c3c38')
  b.oval(x + r * 0.08, y, r * 0.34, r * 0.32, b.radial(x - r * 0.1, y - r * 0.14, 0, x, y, r * 0.45, '#bff4ff', '#1c7c9c', '#06283c'))
  for (const k of [-0.7, 0.7]) b.oval(x + r * k, y - r * 0.05, r * 0.15, r * 0.19, '#1c6c64', 0, '#c8e8e8', 2)
  b.oval(x, y - r * 0.82, r * 0.2, r * 0.09, '#2c9484')
}

// Each background has its own wall-floor junction.
// Use the same vanishing line at every window size.
export function paintRoom(c, img, w, h, floor, scale, room) {
  const width = arenaWidth(w, h)
  if (w - width < 1) return paintPlate(c, img, w, h, floor, scale, room)

  // Keep the same composition as a 16:9 window. Extend only the static set,
  // before the actors, UI, weather and lighting effects are composited.
  const excess = (w - width) / 2
  c.save()
  c.translate(excess, 0)
  c.beginPath()
  c.rect(0, 0, width, h)
  c.clip()
  paintPlate(c, img, width, h, floor, scale, room)
  c.restore()

  // Read the central plate in backing pixels, even on fractional-DPR displays.
  // A shallow strip of the scenery recedes into shadow on either side.
  const { canvas } = c
  const pixel = canvas.width / w
  const span = Math.min(width * 0.18, excess)
  const sample = Math.max(1, Math.round(span * pixel))
  const inset = Math.ceil(excess * pixel)
  // Defocus the peripheral scenery without a live CSS blur or a full-size extra layer.
  const strip = document.createElement('canvas')
  strip.width = Math.max(1, Math.ceil(sample / 8))
  strip.height = Math.max(1, Math.ceil(canvas.height / 8))
  const edge = strip.getContext('2d')
  edge.imageSmoothingQuality = 'high'
  for (const right of [false, true]) {
    c.save()
    c.translate(right ? w - excess : excess, 0)
    if (!right) c.scale(-1, 1)
    const source = right ? canvas.width - inset - sample : inset
    edge.drawImage(canvas, source, 0, sample, canvas.height, 0, 0, strip.width, strip.height)
    for (let x = 0, flip = right; x < excess; x += span, flip = !flip) {
      c.save()
      c.translate(x + (flip ? span : 0), 0)
      if (flip) c.scale(-1, 1)
      c.drawImage(strip, -0.5, 0, span + 1, h)
      c.restore()
    }
    c.fillStyle = stops(c.createLinearGradient(-width * 0.055, 0, excess, 0), ['#060a1200', '#060a1266', '#060a12bd'])
    c.fillRect(-width * 0.055, 0, excess + width * 0.055, h)
    c.restore()
  }
}

function paintPlate(c, img, w, h, floor, scale, room) {
  const b = brushes(c)
  b.c.fillStyle = '#245f5c'
  b.c.fillRect(0, 0, w, h)
  const seam = Math.round(floor - scale * 0.6)
  const scene = pictureRoom(room) ? picture('room-' + room) : null
  if (scene && isOfficePlace(room)) paintOffice(b, scene, w, h, floor, scale, room)
  else if (scene) paintPicture(c, scene, w, h, seam, room === 82)
  else if (room >= 4) drawNewRoom(c, w, h, seam, floor, STAND_INS[room] ?? room)
  else {
    if (!img.naturalWidth) return
    const upright = !room && img.naturalHeight > img.naturalWidth
    // Source rows for each room in the atlas. Render the back wall and
    // the reflected floor separately to keep feet grounded on tall screens.
    const [top, boundary, bottom, focus] = [
      [0, upright ? 1045 : 679, img.naturalHeight, 0.22],
      [1, 349, 466, 0.75],
      [469, 784, 932, 0.07],
      [936, 1249, 1401, 0.91],
    ][room]
    const total = upright ? w : Math.max(w, seam * (room ? 2.68 : 1.48))
    const left = (w - total) * focus
    c.drawImage(img, 0, top, img.naturalWidth, boundary - top, left, 0, total, seam + 1)
    c.drawImage(img, 0, boundary, img.naturalWidth, bottom - boundary, left, seam, total, h - seam)
    if (room) {
      c.fillStyle = ['', '#0c043633', '#5219201f', '#0719341d'][room]
      c.fillRect(0, 0, w, h)
    }
    if (room === 3) aquarium(b, w, seam)
  }
  // HUD scrim and vignette. Photographic rooms keep their teal grade; code-painted rooms get a
  // neutral, lighter one so their own colour temperature survives.
  const painted = room < 4
  c.fillStyle = b.linear(
    0,
    0,
    0,
    h,
    ...(painted
      ? [[0, '#04181ac2'], [0.19, '#071c1f10'], [0.44, '#071c1f00'], [floor / h, '#031b2005'], [Math.max(floor / h, 0.82), '#051f2a59'], [1, '#031117ed']]
      : [[0, '#080b10b8'], [0.19, '#080b1010'], [0.44, '#080b1000'], [floor / h, '#080b1000'], [Math.max(floor / h, 0.82), '#080b104d'], [1, '#07090de0']]),
  )
  c.fillRect(0, 0, w, h)
  c.fillStyle = b.radial(
    w * 0.49,
    h * 0.48,
    w * 0.21,
    w * 0.5,
    h * 0.51,
    Math.max(w, h) * 0.65,
    painted ? '#00182000' : '#06080c00',
    painted ? '#00101f40' : '#06080c58',
  )
  c.fillRect(0, 0, w, h)
  // Very light film grain ties painted and code-painted rooms together.
  filmGrain(c, painted ? 0.016 : 0.022)
}

const FOLIAGE_ROOMS = new Set([0, 2, 5, 11, 15, 21, 22, 27, 30, 32, 40, 49, 55, 61, 63, 64, 65, 66])

export function sunlight(b, m, t, room, level, density = 1) {
  if (!t) return
  const { w, ground } = m
  const weather = level?.weather || 'calm'
  const wind = windAt(level, t)
  const dir = wind >= 0 ? 1 : -1

  // Room-specific ambient details
  if (room === 1) {
    const pane = ground - 0.63 * m.u
    b.c.beginPath()
    const tilt = wind * 1.4
    for (let i = 1; i < Math.round(90 * density); i++) {
      const x = w * ((i * 0.71245 + t * wind * 0.015) % 1 + 1) % w
      const y = pane * ((i * 0.357 + t * (0.14 + 0.09 * Math.sin(i))) % 1)
      b.c.moveTo(x, y)
      b.c.lineTo(x + tilt, y + 4 + 4 * (i % 3))
    }
    b.c.strokeStyle = '#bacbff69'
    b.c.lineWidth = 0.95
    b.c.stroke()
  } else if (room === 3) {
    for (let i = 0; i < Math.round(28 * density); i++) {
      const x = w * ((i * 0.3131) % 1) + Math.sin(t + i) * 5
      const y = (ground - 0.66 * m.u) * (1 - ((t * (0.052 + 0.023 * Math.cos(i)) + i * 0.235) % 1))
      const r = Math.max(0.8, m.u * (0.016 + 0.01 * Math.cos(i)))
      b.oval(x, y, r, r, '#cafcff22', 0, '#86ecff7a', 0.9)
      b.oval(x - r * 0.34, y - r * 0.41, r * 0.5, r * 0.25, '#ffffff90', -0.5)
    }
  } else if (room === 2) {
    // Drifting autumn leaves
    for (let i = 0; i < Math.round(16 * density); i++) {
      const x = (w * ((i * 0.371 + t * (0.04 + 0.015 * wind)) % 1 + 1)) % w
      const y = (ground * ((i * 0.213 + t * 0.075) % 1))
      b.oval(x, y, 4.5, 2.3, i % 2 ? '#ff7c3a88' : '#ffb83888', t * 2 + i)
    }
  } else if (room === 9) {
    // Floating billiard chalk dust
    b.c.fillStyle = '#e8fff244'
    b.c.beginPath()
    for (let i = 1; i < Math.round(24 * density); i++) {
      const x = w * (0.1 + ((i * 0.39) % 0.8)) + Math.sin(t * 0.6 + i) * 10
      const y = ground * (0.15 + ((i * 0.29) % 0.65)) + Math.cos(t * 0.5 + i) * 8
      b.c.moveTo(x + 1.3, y)
      b.c.arc(x, y, 1.3, 0, Math.PI * 2)
    }
    b.c.fill()
  } else if (weather === 'calm' && !level?.space && !level?.ghost) {
    b.c.fillStyle = '#fff3b868'
    b.c.beginPath()
    for (let i = 1; i < Math.round(32 * density); i++) {
      const phase = t * (0.44 + 0.11 * Math.sin(i)) + i * 582
      const x = w * (0.085 + ((0.39 * i * 1.71) % 0.47)) + Math.sin(phase) * 8
      const y = ground * (0.17 + ((i * 0.264) % 0.62)) + Math.sin(t * 0.35 + i) * 14
      const size = (0.57 + 0.57 * Math.cos(i * 0.65)) * (1.1 + 0.48 * Math.sin(phase))
      b.c.moveTo(x + size, y)
      b.c.arc(x, y, size, 0, Math.PI * 2)
    }
    b.c.fill()
  }

  // Active weather FX
  if (weather === 'sandstorm') {
    b.c.beginPath()
    const speed = Math.max(2.5, Math.abs(wind)) * 0.08
    for (let i = 0; i < Math.round(85 * density); i++) {
      const x = ((w * (i * 0.273) + t * w * speed * dir) % w + w) % w
      const y = ground * ((i * 0.193 + t * 0.04) % 1)
      const len = 14 + (i % 5) * 8
      b.c.moveTo(x, y)
      b.c.lineTo(x + dir * len, y + 3)
    }
    b.c.strokeStyle = '#ffcb7a58'
    b.c.lineWidth = 1.6
    b.c.stroke()
  } else if (weather === 'cold') {
    b.c.fillStyle = '#e8fbff95'
    b.c.beginPath()
    for (let i = 0; i < Math.round(55 * density); i++) {
      const x = ((w * ((i * 0.317) % 1) + Math.sin(t * 1.4 + i) * 18 + t * wind * 6) % w + w) % w
      const y = (ground * ((i * 0.231 + t * (0.08 + (i % 4) * 0.02)) % 1))
      const r = 1.4 + (i % 3) * 0.9
      b.c.moveTo(x + r, y)
      b.c.arc(x, y, r, 0, Math.PI * 2)
    }
    b.c.fill()
  } else if (weather === 'heat') {
    // Rising embers and warm shimmer lines
    b.c.fillStyle = '#ff9c3899'
    b.c.beginPath()
    for (let i = 0; i < Math.round(32 * density); i++) {
      const x = w * ((i * 0.293) % 1) + Math.sin(t * 2.2 + i) * 10
      const y = ground * (1 - ((i * 0.17 + t * (0.12 + (i % 3) * 0.05)) % 1))
      const r = 1.3 + (i % 3) * 0.7
      b.c.moveTo(x + r, y)
      b.c.arc(x, y, r, 0, Math.PI * 2)
    }
    b.c.fill()
    b.c.save()
    b.c.strokeStyle = '#ffd29a14'
    b.c.lineWidth = 2.5
    for (let i = 0; i < Math.round(7 * density); i++) {
      const y0 = ground * (0.28 + i * 0.095)
      b.c.beginPath()
      for (let x = 0; x <= w; x += 28) {
        const y = y0 + Math.sin(x * 0.02 + t * 4.5 + i) * 4
        if (!x) b.c.moveTo(x, y)
        else b.c.lineTo(x, y)
      }
      b.c.stroke()
    }
    b.c.restore()
  }

  // Natural multi-layer atmospheric wind FX (inspired by Wind Waker / Ghost of Tsushima / Hollow Knight):
  // 1) Silky tapered air wisps with occasional spiral curls (zero arrowheads!)
  // 2) Parallax dust motion-blur streaks (far & near depth layers)
  // 3) Organic tumbling particles (leaves / sand grains / pale indoor lint)
  // 4) Ground-skimming low draft wisps
  const absWind = Math.abs(wind)
  if (absWind >= 0.35) {
    const c = b.c
    const strength = Math.min(1, absWind / 6)
    const rgb =
      weather === 'sandstorm'
        ? '234,202,152'
        : weather === 'heat'
          ? '242,214,178'
          : weather === 'snow' || weather === 'cold'
            ? '235,247,255'
            : '226,238,246'

    c.save()
    c.lineCap = 'round'
    c.lineJoin = 'round'

    // Layer 1: Silky tapered sinusoidal air ribbons + occasional delicate wind curls
    const ribbonCount = Math.round(density * Math.min(10, Math.max(4, Math.round(3 + absWind * 1.15))))
    const ribbonSpeed = 0.22 + absWind * 0.085
    for (let i = 0; i < ribbonCount; i++) {
      const seed = i * 1.73 + 0.41
      const cycle = ((t * ribbonSpeed * (0.82 + 0.34 * ((i * 37) % 10) / 10) + seed * 0.29) % 1.45) - 0.22
      const fade = Math.sin(Math.max(0, Math.min(1, (cycle + 0.15) / 1.3)) * Math.PI)
      if (fade < 0.04) continue
      const len = (88 + absWind * 24) * (0.8 + ((i * 53) % 10) / 25)
      const headX = dir > 0 ? cycle * w : (1 - cycle) * w
      const tailX = headX - dir * len
      const baseY = ground * (0.14 + (((i * 0.293 + 0.07) % 0.68))) + Math.sin(t * 2.1 + seed) * 14
      const amp = (5 + absWind * 1.6) * (i % 2 ? 1 : -0.85)
      const alpha = fade * (0.13 + strength * 0.24) * (i % 3 === 0 ? 1.15 : 0.78)

      if (density > 0.5) {
        const grad = c.createLinearGradient(tailX, baseY, headX, baseY)
        grad.addColorStop(0, `rgba(${rgb},0)`)
        grad.addColorStop(0.28, `rgba(${rgb},${(alpha * 0.55).toFixed(3)})`)
        grad.addColorStop(0.68, `rgba(${rgb},${alpha.toFixed(3)})`)
        grad.addColorStop(1, `rgba(${rgb},0)`)
        c.strokeStyle = grad
      } else c.strokeStyle = `rgba(${rgb},${(alpha * 0.52).toFixed(3)})`
      c.lineWidth = i % 3 === 0 ? 2.1 + strength * 1.1 : 1.2 + strength * 0.6
      c.beginPath()
      const segs = Math.round(12 * density)
      let lastX = tailX, lastY = baseY
      for (let s = 0; s <= segs; s++) {
        const u = s / segs
        const px = tailX + dir * len * u
        const wave = Math.sin(u * Math.PI * 2.1 - t * (3.2 + absWind * 0.45) + seed) * amp * Math.sin(u * Math.PI)
        const py = baseY + wave
        if (!s) c.moveTo(px, py)
        else c.lineTo(px, py)
        lastX = px
        lastY = py
      }
      // Graceful spiral curl at the tail/wake on ~30% of wisps (classic Wind Waker eddy)
      if (density > 0.5 && i % 3 === 0) {
        const curlR = 6.5 + strength * 5.5
        const curlDir = i % 2 === 0 ? -1 : 1
        const cx = lastX - dir * len * 0.16
        const cy = lastY + curlDir * curlR
        c.moveTo(cx - dir * curlR * 0.5, cy + curlDir * curlR * 0.35)
        for (let k = 0; k <= 14; k++) {
          const a = (k / 14) * Math.PI * 1.85
          const rr = curlR * (1 - k * 0.055)
          const px = cx - dir * Math.sin(a) * rr
          const py = cy + curlDir * Math.cos(a) * rr
          c.lineTo(px, py)
        }
      }
      c.stroke()
    }

    // Layer 2: Parallax windborne dust micro-streaks (far faint + near sharper motion blur)
    const streakCount = Math.round(density * Math.min(48, Math.max(16, Math.round(12 + absWind * 6))))
    for (let near = 0; near < 2; near++) {
      c.beginPath()
      const sp = (0.34 + absWind * 0.12) * (near ? 1.35 : 0.72)
      const streakLen = (near ? 5 : 2.5) + absWind * (near ? 3.2 : 1.7)
      for (let i = 0; i < streakCount; i++) {
        const isNear = i % 3 === 0
        if ((isNear ? 1 : 0) !== near) continue
        const p = (((t * sp * (0.85 + 0.3 * frac(i * 0.47)) + frac(i * 0.618034)) % 1) + 1) % 1
        const x = dir > 0 ? p * (w + 40) - 20 : w + 20 - p * (w + 40)
        const y = ground * (0.08 + 0.84 * frac(i * 0.381966 + Math.sin(t * 1.4 + i) * 0.01))
        const driftY = Math.sin(t * 3 + i * 2.1) * (near ? 2.2 : 1.1)
        c.moveTo(x, y)
        c.lineTo(x + dir * streakLen, y + driftY)
      }
      c.strokeStyle = `rgba(${rgb},${(near ? 0.24 + strength * 0.26 : 0.12 + strength * 0.14).toFixed(3)})`
      c.lineWidth = near ? 1.4 : 0.9
      c.stroke()
    }

    // Layer 3: Tumbling windborne particles (leaves in outdoor rooms, sand in desert, lint indoors)
    const outdoorFoliage = FOLIAGE_ROOMS.has(room)
    const desert = room === 4 || room === 46 || room === 58 || room === 59 || weather === 'sandstorm'
    const debrisCount = Math.round(density * Math.min(10, Math.max(5, Math.round(4 + absWind * 1.1))))
    for (let i = 0; i < debrisCount; i++) {
      const sp = 0.18 + absWind * 0.075
      const p = (((t * sp * (0.78 + 0.42 * frac(i * 0.71)) + frac(i * 0.29)) % 1.16) + 1.16) % 1.16 - 0.08
      const x = dir > 0 ? p * w : (1 - p) * w
      const y = ground * (0.16 + 0.68 * frac(i * 0.413)) + Math.sin(t * (2.6 + (i % 3) * 0.7) + i * 1.9) * (10 + absWind * 2)
      const fade = Math.sin(Math.max(0, Math.min(1, p)) * Math.PI)
      if (fade < 0.05) continue
      const ang = t * (3.2 + (i % 4)) * dir + i * 1.4
      c.globalAlpha = fade * (0.38 + strength * 0.34)
      if (outdoorFoliage) {
        c.fillStyle = i % 2 ? '#8f9b78' : '#b89460'
        b.oval(x, y, 4.4, 1.9, c.fillStyle, ang)
      } else if (desert) {
        c.fillStyle = i % 2 ? '#d9b176' : '#e6caa0'
        b.oval(x, y, 2.6, 1.4, c.fillStyle, ang)
      } else {
        // Subtle pale lint / micro-dust wisp swirling indoors
        c.strokeStyle = `rgba(${rgb},0.85)`
        c.lineWidth = 1.2
        c.beginPath()
        c.moveTo(x - Math.cos(ang) * 3.2, y - Math.sin(ang) * 2.2)
        c.quadraticCurveTo(x, y - 2.4, x + Math.cos(ang) * 3.2, y + Math.sin(ang) * 2.2)
        c.stroke()
      }
    }
    c.globalAlpha = 1

    // Layer 4: Low ground-skimming draft wisps right above the tiles
    const lowCount = Math.round(density * Math.min(5, Math.max(3, Math.round(2 + strength * 3))))
    for (let i = 0; i < lowCount; i++) {
      const p = (((t * (0.28 + absWind * 0.09) + i * 0.31) % 1.35) + 1.35) % 1.35 - 0.17
      const fade = Math.sin(Math.max(0, Math.min(1, (p + 0.1) / 1.2)) * Math.PI)
      if (fade < 0.04) continue
      const len = 70 + absWind * 20
      const hx = dir > 0 ? p * w : (1 - p) * w
      const tx = hx - dir * len
      const ly = ground - 7 - (i % 3) * 7
      const alpha = fade * (0.09 + strength * 0.14)
      if (density > 0.5) {
        const grad = c.createLinearGradient(tx, ly, hx, ly)
        grad.addColorStop(0, `rgba(${rgb},0)`)
        grad.addColorStop(0.5, `rgba(${rgb},${alpha.toFixed(3)})`)
        grad.addColorStop(1, `rgba(${rgb},0)`)
        c.strokeStyle = grad
      } else c.strokeStyle = `rgba(${rgb},${(alpha * 0.5).toFixed(3)})`
      c.lineWidth = 1.6
      c.beginPath()
      c.moveTo(tx, ly)
      c.quadraticCurveTo((tx + hx) * 0.5, ly - 3 - Math.sin(t * 4 + i) * 2, hx, ly)
      c.stroke()
    }

    c.restore()
  }
}

// ---- Precipitation / atmosphere overlays ---------------------------------------------------------
// Sprites are painted once; each frame is at most ~120 drawImage calls plus a couple of fills
// (no filters, no shadowBlur, no per-frame gradients).
let flakeSprite, fogSprite
function sprites() {
  if (flakeSprite && fogSprite) return
  const mk = (w, h) => {
    const cv = document.createElement('canvas')
    cv.width = w
    cv.height = h
    return cv
  }
  flakeSprite = mk(24, 24)
  const g = flakeSprite.getContext('2d')
  const grad = g.createRadialGradient(12, 12, 0, 12, 12, 12)
  grad.addColorStop(0, 'rgba(255,255,255,0.95)')
  grad.addColorStop(0.45, 'rgba(240,250,255,0.5)')
  grad.addColorStop(1, 'rgba(240,250,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 24, 24)
  fogSprite = mk(128, 128)
  const fg = fogSprite.getContext('2d')
  const fgrad = fg.createRadialGradient(64, 64, 0, 64, 64, 64)
  fgrad.addColorStop(0, 'rgba(218,236,242,0.52)')
  fgrad.addColorStop(0.5, 'rgba(195,220,230,0.28)')
  fgrad.addColorStop(1, 'rgba(195,220,230,0)')
  fg.fillStyle = fgrad
  fg.fillRect(0, 0, 128, 128)
}
const frac = (x) => x - Math.floor(x)
function rainfall(c, m, t, level, count, heavy) {
  const { w, ground } = m
  const wind = windAt(level, t)
  const slant = Math.max(-0.45, Math.min(0.45, wind * (heavy ? 0.05 : 0.025) + (heavy ? 0.12 : 0.04)))
  const span = w + Math.abs(slant) * ground
  c.save()
  c.lineCap = 'round'
  // Two batched strokes (distant thin streaks, near thick ones): one path each, no per-drop state.
  for (let near = 0; near < 2; near++) {
    c.beginPath()
    for (let i = 0; i < count; i++) {
      const isNear = i % 3 === 0
      if ((isNear ? 1 : 0) !== near) continue
      const speed = (heavy ? 1.55 : 1.05) * (isNear ? 1.25 : 0.85)
      const y = frac(i * 0.381966 + t * speed * (0.9 + 0.2 * frac(i * 0.7))) * (ground + 40) - 30
      const x = frac(i * 0.618034 + 0.11) * span - (slant > 0 ? slant * ground : 0) + slant * y
      const len = (isNear ? 30 : 20) * (heavy ? 1.15 : 1)
      c.moveTo(x, y)
      c.lineTo(x + slant * len, y + len)
    }
    c.strokeStyle = near ? 'rgba(228,240,255,0.6)' : 'rgba(205,225,250,0.34)'
    c.lineWidth = near ? 1.8 : 1.2
    c.stroke()
  }
  c.restore()
}
function snowfall(c, m, t, level, count) {
  sprites()
  const { w, ground } = m
  const wind = windAt(level, t)
  c.save()
  for (let i = 0; i < count; i++) {
    const size = 4 + (i % 4) * 1.8
    const y = frac(i * 0.381966 + t * (0.045 + 0.02 * (i % 5)) * (0.7 + size * 0.07)) * (ground + 20) - 10
    const x =
      (((frac(i * 0.618034 + 0.3) * w + Math.sin(t * 0.9 + i * 1.7) * 14 + t * wind * 5) % w) + w) % w
    c.globalAlpha = 0.45 + (i % 3) * 0.2
    c.drawImage(flakeSprite, x - size / 2, y - size / 2, size, size)
  }
  c.restore()
}
// Lightning: one strike every ~7.3 s (a quick double flash). Deterministic in t.
const STRIKE = 7.3
function lightning(c, m, t) {
  const k = (t + 3.1) % STRIKE
  if (k > 0.55) return
  const a = k < 0.04 ? (k / 0.04) * 0.8 : k < 0.12 ? 0.8 - ((k - 0.04) / 0.08) * 0.65 : k < 0.2 ? 0.15 + ((k - 0.12) / 0.08) * 0.45 : 0.6 * (1 - (k - 0.2) / 0.35)
  const { w, h, ground } = m
  if (k < 0.3) {
    const rnd = prng(Math.floor((t + 3.1) / STRIKE) * 977 + 13)
    let x = w * (0.18 + rnd() * 0.5),
      y = 0
    c.save()
    c.beginPath()
    c.moveTo(x, y)
    while (y < ground * 0.62) {
      y += ground * (0.05 + rnd() * 0.05)
      x += (rnd() - 0.45) * w * 0.07
      c.lineTo(x, y)
    }
    c.lineJoin = 'miter'
    c.strokeStyle = `rgba(150,170,255,${(a * 0.55).toFixed(3)})`
    c.lineWidth = 5
    c.stroke()
    c.strokeStyle = `rgba(255,255,255,${(a * 0.95).toFixed(3)})`
    c.lineWidth = 2
    c.stroke()
    c.restore()
  }
  c.fillStyle = `rgba(232,240,255,${(a * 0.42).toFixed(3)})`
  c.fillRect(0, 0, w, h)
}
// Static climate tints are baked into the backdrop layer once (no per-frame full-screen fill).
const TINTS = {
  rain: 'rgba(40,64,96,0.16)',
  storm: 'rgba(12,22,46,0.38)',
  snow: 'rgba(190,225,255,0.1)',
  humid: 'rgba(205,238,232,0.13)',
  lowgrav: 'rgba(110,90,190,0.1)',
}
export function weatherTint(ctx, w, h, weather) {
  let tint = TINTS[weather]
  if (weather === 'cold') {
    tint = stops(ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.35,
      w * 0.5, h * 0.5, Math.max(w, h) * 0.72), ['#a8efff00', '#a8efff35'])
  } else if (weather === 'sandstorm') {
    tint = stops(ctx.createLinearGradient(0, 0, w, 0), ['#d9933c18', '#d9933c36', '#c27b2644'])
  }
  if (!tint) return
  ctx.fillStyle = tint
  ctx.fillRect(0, 0, w, h)
}
function humidHaze(b, m, t, density) {
  const { w, ground } = m
  const c = b.c
  c.save()
  c.strokeStyle = 'rgba(238,255,250,0.1)'
  c.lineWidth = 3
  for (let i = 0; i < Math.round(7 * density); i++) {
    const y0 = ground * (0.2 + i * 0.11)
    c.beginPath()
    for (let x = 0; x <= w + 40; x += 40) {
      const y = y0 + Math.sin(x * 0.024 + t * 2.1 + i * 1.3) * 5
      if (!x) c.moveTo(x, y)
      else c.lineTo(x, y)
    }
    c.stroke()
  }
  c.restore()
  c.fillStyle = 'rgba(240,255,252,0.18)'
  c.beginPath()
  for (let i = 0; i < Math.round(28 * density); i++) {
    const x = w * frac(i * 0.37 + 0.05) + Math.sin(t * 0.5 + i) * 12
    const y = ground * (0.15 + 0.75 * frac(i * 0.61 + t * 0.02))
    c.moveTo(x + 2.2, y)
    c.arc(x, y, 2.2, 0, Math.PI * 2)
  }
  c.fill()
}
function floaters(b, m, t, level, density) {
  // Low gravity: dust motes and droplets drift upwards, slowly. Space rooms keep their own sky.
  if (level.space) return
  const { w, ground } = m
  const c = b.c
  for (let par = 0; par < 2; par++) {
    c.fillStyle = par ? 'rgba(190,240,255,0.5)' : 'rgba(220,210,255,0.5)'
    c.beginPath()
    for (let i = par; i < Math.round(36 * density); i += 2) {
      const x = w * frac(i * 0.7071 + 0.2) + Math.sin(t * 0.4 + i * 2) * 18
      const y = ground * (1 - frac(i * 0.4142 + t * (0.018 + 0.012 * (i % 4))))
      const r = 1.4 + (i % 3) * 0.9
      c.moveTo(x + r, y)
      c.arc(x, y, r, 0, Math.PI * 2)
    }
    c.fill()
  }
}

export function foregroundWeather(b, m, t, level, density = 1) {
  const weather = level?.weather || 'calm'
  const { w, h, ground } = m
  const c = b.c
  if (t) {
    if (weather === 'rain' || weather === 'storm') {
      rainfall(c, m, t, level, Math.round((weather === 'storm' ? 96 : 72) * density), weather === 'storm')
      if (weather === 'storm') lightning(c, m, t)
    } else if (weather === 'snow') snowfall(c, m, t, level, Math.round(84 * density))
    else if (weather === 'humid') humidHaze(b, m, t, density)
    else if (weather === 'lowgrav') floaters(b, m, t, level, density)
  }
  if (weather === 'fog') {
    sprites()
    // Drifting translucent fog banks veiling the right half / toilet area
    for (let i = 0; i < 6; i++) {
      const cx = w * (0.48 + (i % 3) * 0.21) + Math.sin(t * (0.35 + i * 0.08) + i * 1.7) * w * 0.06
      const cy = ground * (0.34 + Math.floor(i / 3) * 0.38)
      const rx = w * (0.28 + (i % 2) * 0.08)
      const ry = ground * 0.32
      c.drawImage(fogSprite, cx - rx, cy - ry, rx * 2, ry * 2)
    }
  }
}
