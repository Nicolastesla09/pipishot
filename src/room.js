import { brushes } from './paint.js'
import { windAt } from './physics.js'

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
  if (room >= 4) {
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
    for (let i = 1; i < 24; i++) {
      const x = w * (0.1 + ((i * 0.39) % 0.8)) + Math.sin(t * 0.6 + i) * 10
      const y = ground * (0.15 + ((i * 0.29) % 0.65)) + Math.cos(t * 0.5 + i) * 8
      b.oval(x, y, 1.3, 1.3, '#e8fff244')
    }
  } else if (weather === 'calm') {
    for (let i = 1; i < 32; i++) {
      const phase = t * (0.44 + 0.11 * Math.sin(i)) + i * 582
      const x = w * (0.085 + ((0.39 * i * 1.71) % 0.47)) + Math.sin(phase) * 8
      const y = ground * (0.17 + ((i * 0.264) % 0.62)) + Math.sin(t * 0.35 + i) * 14
      const size = (0.57 + 0.57 * Math.cos(i * 0.65)) * (1.1 + 0.48 * Math.sin(phase))
      b.oval(x, y, size, size, '#fff3b868')
    }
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
    for (let i = 0; i < 55; i++) {
      const x = ((w * ((i * 0.317) % 1) + Math.sin(t * 1.4 + i) * 18 + t * wind * 6) % w + w) % w
      const y = (ground * ((i * 0.231 + t * (0.08 + (i % 4) * 0.02)) % 1))
      const r = 1.4 + (i % 3) * 0.9
      b.oval(x, y, r, r, '#e8fbff95')
    }
  } else if (weather === 'heat') {
    // Rising embers and warm shimmer lines
    for (let i = 0; i < 32; i++) {
      const x = w * ((i * 0.293) % 1) + Math.sin(t * 2.2 + i) * 10
      const y = ground * (1 - ((i * 0.17 + t * (0.12 + (i % 3) * 0.05)) % 1))
      const r = 1.3 + (i % 3) * 0.7
      b.oval(x, y, r, r * 1.4, '#ff9c3899')
    }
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

  // Visible wind ribbons whenever wind is noticeable
  if (Math.abs(wind) >= 1.8) {
    const count = Math.min(10, Math.max(4, Math.round(Math.abs(wind) * 1.2)))
    b.c.save()
    b.c.strokeStyle = weather === 'sandstorm' ? '#ffe09948' : '#e6fbff3f'
    b.c.lineWidth = 1.8
    for (let i = 0; i < count; i++) {
      const speed = 0.28 + Math.abs(wind) * 0.055
      const p = ((t * speed + i * 0.37) % 1.35) - 0.18
      const x = dir > 0 ? p * w : (1 - p) * w
      const y = ground * (0.18 + ((i * 0.19) % 0.62))
      const len = 36 + Math.abs(wind) * 9
      b.c.beginPath()
      b.c.moveTo(x, y)
      b.c.quadraticCurveTo(x + dir * len * 0.5, y - 5 * Math.sin(t * 3 + i), x + dir * len, y)
      b.c.stroke()
    }
    b.c.restore()
  }
}

export function foregroundWeather(b, m, t, level) {
  const weather = level?.weather || 'calm'
  const { w, h, ground } = m
  const c = b.c
  if (weather === 'fog') {
    // Drifting translucent fog banks veiling the right half / toilet area
    for (let i = 0; i < 6; i++) {
      const cx = w * (0.48 + (i % 3) * 0.21) + Math.sin(t * (0.35 + i * 0.08) + i * 1.7) * w * 0.06
      const cy = ground * (0.34 + Math.floor(i / 3) * 0.38)
      const rx = w * (0.28 + (i % 2) * 0.08)
      const ry = ground * 0.32
      c.save()
      c.translate(cx, cy)
      c.scale(rx, ry)
      b.oval(
        0,
        0,
        1,
        1,
        b.radial(0, 0, 0, 0, 0, 1, 'rgba(218,236,242,0.52)', 'rgba(195,220,230,0.28)', 'rgba(195,220,230,0)'),
      )
      c.restore()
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

export function drawBumpers(b, m, level, g, t) {
  if (!level.bumpers?.length) return
  const { X, Y, u } = m
  const { c } = b
  const thick = Math.max(7, u * 0.14)
  for (let i = 0; i < level.bumpers.length; i++) {
    const bm = level.bumpers[i]
    const x1 = X(bm.x1),
      y1 = Y(bm.y1)
    const x2 = X(bm.x2),
      y2 = Y(bm.y2)
    const flashAge = g.time - (g.bumperFlash[i] ?? -9)
    const flash = flashAge >= 0 && flashAge < 0.28 ? 1 - flashAge / 0.28 : 0
    const dx = x2 - x1,
      dy = y2 - y1
    const len = Math.hypot(dx, dy) || 1
    const angle = Math.atan2(dy, dx)
    const isWall = bm.kind === 'backwall'
    const isCeil = bm.kind === 'ceiling'

    c.save()
    c.translate(x1, y1)
    c.rotate(angle)
    // Outer brass/steel backing
    if (flash > 0) {
      c.shadowColor = '#4ff3ff'
      c.shadowBlur = 16 + flash * 16
    }
    b.box(
      -4,
      -thick * 0.58,
      len + 8,
      thick * 1.16,
      thick * 0.45,
      b.linear(0, -thick * 0.6, 0, thick * 0.6, '#46585c', '#182428', '#33454a'),
      isCeil ? '#c4983f' : '#243a40',
      1.6,
    )
    // Glowing billiard cushion strip distinct by kind (ceiling / backwall / angled cushion)
    const cushionColor =
      flash > 0
        ? b.linear(0, -thick * 0.3, 0, thick * 0.3, '#ffffff', '#63f6ff', '#1ac4e0')
        : isWall
          ? b.linear(0, -thick * 0.3, 0, thick * 0.3, '#72ffd1', '#1ab889', '#0e694e')
          : isCeil
            ? b.linear(0, -thick * 0.3, 0, thick * 0.3, '#88f4ff', '#15b9d6', '#0b667d')
            : b.linear(0, -thick * 0.3, 0, thick * 0.3, '#fff099', '#f5b822', '#9e6808')
    b.box(0, -thick * 0.3, len, thick * 0.6, thick * 0.3, cushionColor)
    // End brass bumper caps
    for (const ex of [0, len]) {
      b.oval(ex, 0, thick * 0.46, thick * 0.46, b.radial(-2, -2, 0, 0, 0, thick * 0.5, '#fff3b8', '#c9932c', '#573c0b'), 0, '#2a1c05', 1)
    }
    // Subtle chevron bounce indicators along cushion
    const steps = Math.max(1, Math.floor(len / 48))
    c.strokeStyle = flash > 0 ? '#ffffff' : `rgba(255,255,255,${0.32 + 0.14 * Math.sin(t * 3 + i)})`
    c.lineWidth = 1.6
    for (let s = 1; s <= steps; s++) {
      const cx = (len * s) / (steps + 1)
      c.beginPath()
      c.moveTo(cx - 5, -3)
      c.lineTo(cx, 2)
      c.lineTo(cx + 5, -3)
      c.stroke()
    }
    c.restore()
  }
}

export function contact(b, x, y, w, h, strength = 0.6) {
  const { c, oval, radial } = b
  c.save()
  c.translate(x, y)
  c.scale(w, h)
  oval(
    0,
    0,
    1,
    1,
    radial(
      0,
      0,
      0,
      0,
      0,
      1,
      'rgba(19,13,9,' + strength + ')',
      'rgba(23,21,14,' + strength * 0.52 + ')',
      '#23150500',
    ),
  )
  c.restore()
}

export function obstruction(b, m, center, width, height, column) {
  const { X, Y, u, sx, sy } = m
  const x = X(center - width * 0.5),
    bottom = Y(0),
    y = Y(height),
    w = width * sx
  const { c, box, linear, stroke, fill } = b
  contact(b, x + w * 0.6, bottom, w * 0.85, u * 0.1)
  c.save()
  c.translate(x, y)
  if (column) {
    const d = height * sy
    const steel = linear(
      0,
      0,
      w,
      0,
      '#303f41',
      '#9fa898',
      '#e6e2cb',
      '#a8aea5',
      '#536567',
      '#1f3639',
      '#4b6063',
    )
    box(0.08 * w, u * 0.05, 0.84 * w, d - u * 0.065, w * 0.09, steel, '#2c3433')
    const band = linear(0, 0, w, 0, '#1b252c', '#485050', '#0f1f25', '#283839')
    for (const base of [0.035 * u, d - 0.19 * u]) {
      box(-0.03 * w, base, w * 1.06, u * 0.184, 0.052 * w, band, '#11282a')
      c.save()
      c.beginPath()
      c.rect(0, base + 0.028 * u, w, 0.128 * u)
      c.clip()
      for (let j = -1; j < 4; j++) {
        c.translate(0.33 * w * (j === -1 ? -1 : 1), 0)
        fill(`M0 ${base} h${0.172 * w} l${-0.23 * w} ${u * 0.18} h${-0.172 * w}Z`, '#ffc323')
      }
      c.restore()
    }
    box(-0.04 * w, 0, w * 1.08, u * 0.05, 0.022 * u, '#e7e8d7', '#574b2f', 0.8)
  } else {
    const d = height * sy
    const metal = linear(0, 0, w, 0, '#617274', '#d7dfdb', '#b0c6c2', '#6c8587', '#32484d', '#8c9fa1')
    box(0, 0, w, d, 0.035 * u, metal, '#213234', 1)
    box(
      0.02 * w,
      0.06 * u,
      w * 0.96,
      d - 0.11 * u,
      0.035 * u,
      linear(0, 0, 0, d, '#295051', '#355956', '#19393b'),
    )
    box(0, 0, w, 0.04 * u, 0.013 * u, linear(0, 0, w, 0, '#fff9d6', '#d5c39a', '#968463'))
    for (const side of [1, -1]) {
      const start = w * 0.5 + side * w * 0.055,
        end = start + side * w * 0.055
      stroke(
        `M${end} ${d * 0.5 - u * 0.055} L${start} ${d * 0.5} L${end} ${d * 0.5 + u * 0.055}`,
        '#a3c5bc',
        u * 0.022,
      )
    }
  }
  c.restore()
}
