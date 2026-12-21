import { brushes, contact } from './paint.js'
export { contact }
import { windAt } from './physics.js'
import { prng } from './paint.js'
import { drawNewRoom } from './rooms2.js'

function drawProceduralRoom(c, b, w, h, seam, room) {
  const { linear, radial, fill, stroke, box } = b
  if (room === 4) {
    // Desert sandstorm spa — sandstone arches, sunset dunes & ochre floor
    c.fillStyle = linear(0, 0, 0, seam, '#592912', '#c86a2d', '#f2b163', '#f7cf86')
    c.fillRect(0, 0, w, seam)
    // Distant dunes
    fill(
      `M0 ${seam} L0 ${seam * 0.66} Q${w * 0.2} ${seam * 0.48} ${w * 0.46} ${seam * 0.64} Q${w * 0.72} ${seam * 0.44} ${w} ${seam * 0.62} L${w} ${seam} Z`,
      linear(0, seam * 0.44, 0, seam, '#d8823c', '#9c4e1c'),
    )
    fill(
      `M0 ${seam} L0 ${seam * 0.77} Q${w * 0.34} ${seam * 0.61} ${w * 0.66} ${seam * 0.78} Q${w * 0.88} ${seam * 0.68} ${w} ${seam * 0.74} L${w} ${seam} Z`,
      linear(0, seam * 0.62, 0, seam, '#b96426', '#753712'),
    )
    // Glowing sun disc behind dust haze
    c.fillStyle = radial(w * 0.66, seam * 0.34, 8, w * 0.66, seam * 0.34, w * 0.22, '#fff7ccbb', '#ffb14d38', '#ffb14d00')
    c.fillRect(0, 0, w, seam)
    // Sandstone side pilasters & upper frieze
    const pillar = linear(0, 0, w * 0.08, 0, '#5a321a', '#a3673c', '#744221')
    box(0, 0, w * 0.065, seam, 0, pillar)
    box(w * 0.935, 0, w * 0.065, seam, 0, pillar)
    c.fillStyle = '#6b3c1f'
    c.fillRect(0, seam - 12, w, 12)
    // Reflective terracotta sandstone floor
    c.fillStyle = linear(0, seam, 0, h, '#8c532b', '#693c1d', '#3b2110')
    c.fillRect(0, seam, w, h - seam)
  } else if (room === 5) {
    // Misty alpine mountain bathhouse
    c.fillStyle = linear(0, 0, 0, seam, '#1d3242', '#4a6b7d', '#92aebd', '#c5d6dc')
    c.fillRect(0, 0, w, seam)
    // Layered mountain ridges
    fill(
      `M0 ${seam} L0 ${seam * 0.62} L${w * 0.16} ${seam * 0.38} L${w * 0.34} ${seam * 0.6} L${w * 0.56} ${seam * 0.3} L${w * 0.78} ${seam * 0.56} L${w * 0.93} ${seam * 0.35} L${w} ${seam * 0.54} L${w} ${seam} Z`,
      linear(0, seam * 0.3, 0, seam, '#567587', '#354f5f'),
    )
    fill(
      `M0 ${seam} L0 ${seam * 0.74} L${w * 0.24} ${seam * 0.56} L${w * 0.45} ${seam * 0.72} L${w * 0.7} ${seam * 0.52} L${w} ${seam * 0.7} L${w} ${seam} Z`,
      linear(0, seam * 0.52, 0, seam, '#2f4958', '#1d323e'),
    )
    // Tall timber window mullions
    c.fillStyle = '#1b2c36'
    for (const fx of [0.22, 0.5, 0.78]) c.fillRect(w * fx - 4, 0, 8, seam)
    c.fillRect(0, seam - 10, w, 10)
    // Wet slate floor
    c.fillStyle = linear(0, seam, 0, h, '#3a4e57', '#263740', '#162127')
    c.fillRect(0, seam, w, h - seam)
  } else if (room === 6) {
    // Arctic ice chamber with glowing aurora borealis
    c.fillStyle = linear(0, 0, 0, seam, '#041226', '#0a2946', '#164d6e', '#287a96')
    c.fillRect(0, 0, w, seam)
    // Aurora ribbons
    const a1 = `M0 ${seam * 0.42} Q${w * 0.25} ${seam * 0.14} ${w * 0.52} ${seam * 0.32} T${w} ${seam * 0.22} L${w} ${seam * 0.46} Q${w * 0.65} ${seam * 0.52} ${w * 0.32} ${seam * 0.38} T0 ${seam * 0.58} Z`
    fill(a1, linear(0, seam * 0.1, 0, seam * 0.58, '#4fffc800', '#4fffc878', '#22d4ff33', '#22d4ff00'))
    // Distant glacial peaks
    fill(
      `M0 ${seam} L0 ${seam * 0.7} L${w * 0.14} ${seam * 0.5} L${w * 0.3} ${seam * 0.68} L${w * 0.48} ${seam * 0.46} L${w * 0.68} ${seam * 0.66} L${w * 0.85} ${seam * 0.44} L${w} ${seam * 0.65} L${w} ${seam} Z`,
      linear(0, seam * 0.44, 0, seam, '#c9f3ff', '#5bb1cf', '#256c8f'),
    )
    // Frosted ice wall trim
    c.fillStyle = '#89d7eb55'
    c.fillRect(0, seam - 12, w, 12)
    // Mirror ice floor
    c.fillStyle = linear(0, seam, 0, h, '#78c9e0', '#3887ab', '#164a69')
    c.fillRect(0, seam, w, h - seam)
  } else if (room === 7) {
    // Volcanic sauna — warm cedar slats & glowing basalt ember hearth
    c.fillStyle = linear(0, 0, 0, seam, '#2b140d', '#4f2414', '#6b2e16', '#3d190f')
    c.fillRect(0, 0, w, seam)
    // Vertical warm cedar planks
    c.fillStyle = '#0000001e'
    const plank = Math.max(22, w / 28)
    for (let x = 0; x < w; x += plank) c.fillRect(x, 0, 2, seam)
    // Glowing lava-stone hearth glow near base of wall
    c.fillStyle = radial(w * 0.5, seam * 0.92, 20, w * 0.5, seam * 0.88, w * 0.48, '#ff772266', '#ff441122', '#ff220000')
    c.fillRect(0, seam * 0.3, w, seam * 0.7)
    // Volcanic basalt lower dado band
    c.fillStyle = linear(0, seam - 56, 0, seam, '#2d1c19', '#1e1210')
    c.fillRect(0, seam - 56, w, 56)
    c.fillStyle = '#ff6b2b66'
    c.fillRect(0, seam - 58, w, 3)
    // Heated dark slate floor
    c.fillStyle = linear(0, seam, 0, h, '#3d241c', '#261510', '#160b08')
    c.fillRect(0, seam, w, h - seam)
  } else if (room === 8) {
    // Windy rooftop terrace — twilight storm clouds & city skyline
    c.fillStyle = linear(0, 0, 0, seam, '#0c192d', '#1d3556', '#3d5e80', '#69889e')
    c.fillRect(0, 0, w, seam)
    // Distant skyscrapers
    const buildings = [
      [0.02, 0.08, 0.44],
      [0.11, 0.07, 0.56],
      [0.2, 0.09, 0.38],
      [0.31, 0.06, 0.5],
      [0.4, 0.08, 0.62],
      [0.52, 0.07, 0.42],
      [0.62, 0.1, 0.54],
      [0.75, 0.07, 0.4],
      [0.84, 0.09, 0.52],
      [0.93, 0.08, 0.46],
    ]
    for (const [fx, fw, fh] of buildings) {
      const bx = w * fx,
        bw = w * fw,
        by = seam * fh
      c.fillStyle = '#14263b'
      c.fillRect(bx, by, bw, seam - by)
      c.fillStyle = '#ffd98455'
      for (let wy = by + 12; wy < seam - 20; wy += 16) {
        for (let wx = bx + 7; wx < bx + bw - 9; wx += 11) {
          if (((wx * 13 + wy * 7) | 0) % 5 > 1) c.fillRect(wx, wy, 4, 6)
        }
      }
    }
    // Glass parapet railing
    c.fillStyle = '#9fd3f028'
    c.fillRect(0, seam - 46, w, 46)
    c.fillStyle = '#c4e6f899'
    c.fillRect(0, seam - 48, w, 4)
    // Wet concrete rooftop floor
    c.fillStyle = linear(0, seam, 0, h, '#394a59', '#25323e', '#141d26')
    c.fillRect(0, seam, w, h - seam)
  } else if (room === 9) {
    // Underground Billiards Hall — emerald felt panels, mahogany trim & brass pendant lamps
    c.fillStyle = linear(0, 0, 0, seam, '#0c2820', '#123e31', '#0e3328', '#09221b')
    c.fillRect(0, 0, w, seam)
    // Framed emerald felt acoustic panels
    const panelW = w * 0.28
    for (let i = 0; i < 3; i++) {
      const px = w * (0.06 + i * 0.3),
        py = seam * 0.22,
        ph = seam * 0.56
      box(px, py, panelW, ph, 10, '#164d3c', '#5e3c1e', 4)
    }
    // Warm pendant lamp cones
    for (const fx of [0.22, 0.5, 0.78]) {
      const lx = w * fx
      c.fillStyle = linear(lx, seam * 0.14, lx, seam, '#ffd87844', '#ffd87810', '#ffd87800')
      c.beginPath()
      c.moveTo(lx - 26, seam * 0.16)
      c.lineTo(lx + 26, seam * 0.16)
      c.lineTo(lx + w * 0.16, seam)
      c.lineTo(lx - w * 0.16, seam)
      c.closePath()
      c.fill()
      // Brass shade
      stroke(`M${lx} 0 V${seam * 0.13}`, '#1a1410', 3)
      fill(`M${lx - 32} ${seam * 0.17} Q${lx} ${seam * 0.08} ${lx + 32} ${seam * 0.17} Z`, '#c99732', '#47300d', 2)
      fill(`M${lx - 24} ${seam * 0.17} h48 l-4 4 h-40 Z`, '#fff0b3')
    }
    // Mahogany wainscoting baseboard
    c.fillStyle = linear(0, seam - 60, 0, seam, '#4d2b16', '#2e180c')
    c.fillRect(0, seam - 60, w, 60)
    c.fillStyle = '#c49238'
    c.fillRect(0, seam - 62, w, 3)
    // Glossy dark marble floor
    c.fillStyle = linear(0, seam, 0, h, '#1d302a', '#121f1c', '#09100e')
    c.fillRect(0, seam, w, h - seam)
  }

  // Subtle floor tile grid perspective lines on procedural rooms
  c.save()
  c.strokeStyle = room === 6 ? '#ffffff28' : '#ffffff12'
  c.lineWidth = 1
  for (let i = 1; i <= 4; i++) {
    const fy = seam + (h - seam) * (i / 5)
    c.beginPath()
    c.moveTo(0, fy)
    c.lineTo(w, fy)
    c.stroke()
  }
  const vanishX = w * 0.5
  for (let i = -5; i <= 5; i++) {
    c.beginPath()
    c.moveTo(vanishX + i * w * 0.09, seam)
    c.lineTo(vanishX + i * w * 0.23, h)
    c.stroke()
  }
  c.restore()
}

// Each background has its own wall-floor junction.
// Use the same vanishing line at every window size.
export function paintRoom(c, img, w, h, floor, scale, room) {
  const b = brushes(c)
  b.c.fillStyle = '#245f5c'
  b.c.fillRect(0, 0, w, h)
  const seam = Math.round(floor - scale * 0.6)
  if (room >= 10) {
    drawNewRoom(c, w, h, seam, floor, room)
  } else if (room >= 4) {
    drawProceduralRoom(c, b, w, h, seam, room)
  } else {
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
  }
  c.fillStyle = b.linear(
    0,
    0,
    0,
    h,
    [0, '#04181ac2'],
    [0.19, '#071c1f10'],
    [0.44, '#071c1f00'],
    [floor / h, '#031b2005'],
    [Math.max(floor / h, 0.82), '#051f2a59'],
    [1, '#031117ed'],
  )
  c.fillRect(0, 0, w, h)
  c.fillStyle = b.radial(
    w * 0.49,
    h * 0.48,
    w * 0.21,
    w * 0.5,
    h * 0.51,
    Math.max(w, h) * 0.65,
    '#00182000',
    '#00101f40',
  )
  c.fillRect(0, 0, w, h)
}

export function sunlight(b, m, t, room, level) {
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
    for (let i = 1; i < 90; i++) {
      const x = w * ((i * 0.71245 + t * wind * 0.015) % 1 + 1) % w
      const y = pane * ((i * 0.357 + t * (0.14 + 0.09 * Math.sin(i))) % 1)
      b.c.moveTo(x, y)
      b.c.lineTo(x + tilt, y + 4 + 4 * (i % 3))
    }
    b.c.strokeStyle = '#bacbff69'
    b.c.lineWidth = 0.95
    b.c.stroke()
  } else if (room === 3) {
    for (let i = 0; i < 28; i++) {
      const x = w * ((i * 0.3131) % 1) + Math.sin(t + i) * 5
      const y = (ground - 0.66 * m.u) * (1 - ((t * (0.052 + 0.023 * Math.cos(i)) + i * 0.235) % 1))
      const r = Math.max(0.8, m.u * (0.016 + 0.01 * Math.cos(i)))
      b.oval(x, y, r, r, '#cafcff22', 0, '#86ecff7a', 0.9)
      b.oval(x - r * 0.34, y - r * 0.41, r * 0.5, r * 0.25, '#ffffff90', -0.5)
    }
  } else if (room === 2) {
    // Drifting autumn leaves
    for (let i = 0; i < 16; i++) {
      const x = (w * ((i * 0.371 + t * (0.04 + 0.015 * wind)) % 1 + 1)) % w
      const y = (ground * ((i * 0.213 + t * 0.075) % 1))
      b.oval(x, y, 4.5, 2.3, i % 2 ? '#ff7c3a88' : '#ffb83888', t * 2 + i)
    }
  } else if (room === 9) {
    // Floating billiard chalk dust
    b.c.fillStyle = '#e8fff244'
    b.c.beginPath()
    for (let i = 1; i < 24; i++) {
      const x = w * (0.1 + ((i * 0.39) % 0.8)) + Math.sin(t * 0.6 + i) * 10
      const y = ground * (0.15 + ((i * 0.29) % 0.65)) + Math.cos(t * 0.5 + i) * 8
      b.c.moveTo(x + 1.3, y)
      b.c.arc(x, y, 1.3, 0, Math.PI * 2)
    }
    b.c.fill()
  } else if (weather === 'calm' && !level?.space) {
    b.c.fillStyle = '#fff3b868'
    b.c.beginPath()
    for (let i = 1; i < 32; i++) {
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
    for (let i = 0; i < 85; i++) {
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
    for (let i = 0; i < 55; i++) {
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
    for (let i = 0; i < 32; i++) {
      const x = w * ((i * 0.293) % 1) + Math.sin(t * 2.2 + i) * 10
      const y = ground * (1 - ((i * 0.17 + t * (0.12 + (i % 3) * 0.05)) % 1))
      const r = 1.3 + (i % 3) * 0.7
      b.c.moveTo(x + r, y)
      b.c.arc(x, y, r, 0, Math.PI * 2)
    }
    b.c.fill()
    b.c.save()
    b.c.strokeStyle = '#ffd29a24'
    b.c.lineWidth = 2.5
    for (let i = 0; i < 7; i++) {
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
    const [r, gr, bl] =
      weather === 'sandstorm'
        ? [234, 202, 152]
        : weather === 'heat'
          ? [242, 214, 178]
          : weather === 'snow' || weather === 'cold'
            ? [235, 247, 255]
            : [226, 238, 246]
    const rgb = `${r},${gr},${bl}`

    c.save()
    c.lineCap = 'round'
    c.lineJoin = 'round'

    // Layer 1: Silky tapered sinusoidal air ribbons + occasional delicate wind curls
    const ribbonCount = Math.min(10, Math.max(4, Math.round(3 + absWind * 1.15)))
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

      const grad = c.createLinearGradient(tailX, baseY, headX, baseY)
      grad.addColorStop(0, `rgba(${rgb},0)`)
      grad.addColorStop(0.28, `rgba(${rgb},${(alpha * 0.55).toFixed(3)})`)
      grad.addColorStop(0.68, `rgba(${rgb},${alpha.toFixed(3)})`)
      grad.addColorStop(1, `rgba(${rgb},0)`)

      c.strokeStyle = grad
      c.lineWidth = i % 3 === 0 ? 2.1 + strength * 1.1 : 1.2 + strength * 0.6
      c.beginPath()
      const segs = 12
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
      if (i % 3 === 0) {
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
    const streakCount = Math.min(48, Math.max(16, Math.round(12 + absWind * 6)))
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
    const outdoorFoliage = new Set([0, 2, 5, 11, 15, 21, 22, 27, 30, 32]).has(room)
    const desert = room === 4 || weather === 'sandstorm'
    const debrisCount = Math.min(10, Math.max(5, Math.round(4 + absWind * 1.1)))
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
    const lowCount = Math.min(5, Math.max(3, Math.round(2 + strength * 3)))
    for (let i = 0; i < lowCount; i++) {
      const p = (((t * (0.28 + absWind * 0.09) + i * 0.31) % 1.35) + 1.35) % 1.35 - 0.17
      const fade = Math.sin(Math.max(0, Math.min(1, (p + 0.1) / 1.2)) * Math.PI)
      if (fade < 0.04) continue
      const len = 70 + absWind * 20
      const hx = dir > 0 ? p * w : (1 - p) * w
      const tx = hx - dir * len
      const ly = ground - 7 - (i % 3) * 7
      const grad = c.createLinearGradient(tx, ly, hx, ly)
      grad.addColorStop(0, `rgba(${rgb},0)`)
      grad.addColorStop(0.5, `rgba(${rgb},${(fade * (0.09 + strength * 0.14)).toFixed(3)})`)
      grad.addColorStop(1, `rgba(${rgb},0)`)
      c.strokeStyle = grad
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
  const tint = TINTS[weather]
  if (!tint) return
  ctx.fillStyle = tint
  ctx.fillRect(0, 0, w, h)
}
function humidHaze(b, m, t) {
  const { w, ground } = m
  const c = b.c
  c.save()
  c.strokeStyle = 'rgba(238,255,250,0.1)'
  c.lineWidth = 3
  for (let i = 0; i < 7; i++) {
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
  for (let i = 0; i < 28; i++) {
    const x = w * frac(i * 0.37 + 0.05) + Math.sin(t * 0.5 + i) * 12
    const y = ground * (0.15 + 0.75 * frac(i * 0.61 + t * 0.02))
    c.moveTo(x + 2.2, y)
    c.arc(x, y, 2.2, 0, Math.PI * 2)
  }
  c.fill()
}
function floaters(b, m, t, level) {
  // Low gravity: dust motes and droplets drift upwards, slowly. Space rooms keep their own sky.
  if (level.space) return
  const { w, ground } = m
  const c = b.c
  for (const [col, par] of [['rgba(220,210,255,0.5)', 0], ['rgba(190,240,255,0.5)', 1]]) {
    c.fillStyle = col
    c.beginPath()
    for (let i = par; i < 36; i += 2) {
      const x = w * frac(i * 0.7071 + 0.2) + Math.sin(t * 0.4 + i * 2) * 18
      const y = ground * (1 - frac(i * 0.4142 + t * (0.018 + 0.012 * (i % 4))))
      const r = 1.4 + (i % 3) * 0.9
      c.moveTo(x + r, y)
      c.arc(x, y, r, 0, Math.PI * 2)
    }
    c.fill()
  }
}

export function foregroundWeather(b, m, t, level) {
  const weather = level?.weather || 'calm'
  const { w, h, ground } = m
  const c = b.c
  if (t) {
    if (weather === 'rain' || weather === 'storm') {
      rainfall(c, m, t, level, weather === 'storm' ? 96 : 72, weather === 'storm')
      if (weather === 'storm') lightning(c, m, t)
    } else if (weather === 'snow') snowfall(c, m, t, level, 84)
    else if (weather === 'humid') humidHaze(b, m, t)
    else if (weather === 'lowgrav') floaters(b, m, t, level)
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
  } else if (weather === 'sandstorm') {
    c.fillStyle = b.linear(0, 0, w, 0, '#d9933c18', '#d9933c36', '#c27b2644')
    c.fillRect(0, 0, w, h)
  } else if (weather === 'cold') {
    // Subtle frosty corner glow
    c.fillStyle = b.radial(w * 0.5, h * 0.5, Math.min(w, h) * 0.35, w * 0.5, h * 0.5, Math.max(w, h) * 0.72, '#a8efff00', '#a8efff35')
    c.fillRect(0, 0, w, h)
  }
}
