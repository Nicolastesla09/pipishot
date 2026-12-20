// The runner is drawn in layers. Light enters the bathroom high on the left.
const ink = '#090e17'
function limb(b, a, z, r, far = false) {
  const { c, linear, stroke, oval, radial } = b
  const [x, y] = a,
    dx = z[0] - x,
    dy = z[1] - y
  const len = Math.hypot(dx, dy)
  c.save()
  c.translate(x, y)
  c.rotate(Math.atan2(-dx, dy))
  const mat = far
    ? linear(-r, 0, r, 0, '#393e40', '#222932', '#10141c', '#080f16')
    : linear(
        -r,
        0,
        r,
        0,
        [0, '#a17b62'],
        [0.11, '#535053'],
        [0.25, '#383b40'],
        [0.55, '#20252e'],
        [0.83, '#0b1018'],
        [1, '#212d35'],
      )
  const path = 'M0 0 V' + len
  stroke(path, ink, r * 2 + 1.3)
  stroke(path, mat, 2 * r)
  const cap = radial(
    -r * 0.36,
    len - r * 0.35,
    0,
    0,
    len,
    r,
    far ? '#202831' : '#35393d',
    '#1c2028',
    ink,
  )
  oval(0, len, r, r, cap)
  if (!far) stroke('M' + -r * 0.84 + ' 0 v' + len * 0.68, '#ffdda441', 0.94)
  c.restore()
}
function shoe({ fill, stroke, c, linear }, point, back) {
  c.save()
  c.translate(...point)
  if (back) c.scale(0.97, 1)
  // Rubber sole, red upper, heel and toe cap
  fill('M-10 3 Q-9 -8 -6 -8 L1 -6 Q4 -13 9 -7 L13 -3 Q25 -2 24 5 Q24 9 17 10 L-8 10 Q-12 9 -10 3', ink)
  fill(
    'M-9 4 L-8 -5 L-3 -6 L2 -4 L6 -9 Q11 -6 13 -3 Q22 -2 23 5 L6 8 Z',
    linear(-4, -8, 0, 7, '#ff8251', '#ff3327', '#ce1016', '#7f0b16'),
  )
  fill('M-9 2 Q4 4 12 -3 L15 -2 Q10 4 3 5 L-9 6Z', '#ffeada')
  fill('M-9 4 Q11 7 23 3 L23 6 Q20 9 13 9 L-9 9 Z', linear(0, 4, 0, 9, 'white', '#bac5c8'))
  fill('M-8 -6L-6 -10L1 -8L4 -5L-2 -3Z', '#191e27')
  stroke('M5 -5 L9 -7 M8 -2 L12 -4', '#fff9e3', 1.7)
  if (back) fill('M-9 3 Q-9 -7 -5 -7 L2 -5 L6 -9 Q14 -3 20 -1 L23 7 L17 9 H-9 Z', '#081a293c')
  c.restore()
}
function glove({ c, oval, radial, stroke }, point, far) {
  c.save()
  c.translate(...point)
  oval(
    0,
    0,
    7.8,
    7.3,
    radial(-3, -4, 0, 0, 0, 8, far ? '#414751' : '#606269', '#252832', '#0a0e15'),
    0.22,
    ink,
    1.05,
  )
  if (!far) {
    oval(1, -4, 5, 3, radial(-1, -6, 0, 1, -4, 5, '#75746c', '#30313a', '#151923'), -0.33)
    stroke('M2.5 3 Q4 3 5 1 M-1 2 Q1 2 2 1', '#0c1319', 1.1)
  }
  c.restore()
}

function ribbon({ c, fill, linear, stroke }, t, wind, i) {
  c.save()
  c.translate(-31, -7)
  const wave = t * 5.2 + i * 1.3
  c.rotate((i === 0 ? 0.12 : -0.34) - 0.14 * wind + Math.sin(t * 3) * 0.045)
  const m = 4 * Math.sin(wave)
  const end = 7 * Math.sin(wave - 2) + wind * 4
  const n = -48 + 6 * i - 5 * wind
  const path = `M0 -4 C-16 ${m - 7} -19 ${end + 4} ${n} ${end - 5} L${n + 6} ${end + 2} l-6 6 C-23 ${end + 13} -13 ${m + 4} 0 4Z`
  fill(path, linear(n, 0, 0, 0, '#ed3825', '#ff4427', '#ae0913', '#ed2415', '#8b0e12'), '#600d1390', 1)
  stroke(`M-4 -3 Q-12 ${m - 5} -22 ${end + 1}`, '#ff996c99', 1.5)
  c.restore()
}

function head(b, p, t) {
  const { c, oval, fill, stroke, linear, radial } = b
  c.save()
  c.translate(...p.head)
  c.rotate(p.nod)
  ribbon(b, t, p.wind, 0)
  ribbon(b, t, p.wind, 1)
  oval(
    -32,
    -7,
    6.6,
    6.8,
    radial(-35, -10, 0, -32, -7, 7, '#ffb67c', '#ed251d', '#9e0916'),
    0,
    '#62101d',
    1,
  )
  // Pearl-white head. Warm key, cool shadow and a reflected lower edge.
  oval(
    0,
    0,
    32.6,
    32.7,
    radial(
      -14,
      -15,
      1,
      0,
      0,
      33,
      [0, '#fffcdf'],
      [0.42, '#fffff9'],
      [0.68, '#f1f0e7'],
      [0.91, '#b9c3c8'],
      [0.98, '#94a6af'],
      [1, '#dae6e7'],
    ),
    0,
    ink,
    2.35,
  )
  c.save()
  c.beginPath()
  c.arc(0, 0, 32.6, 0, Math.PI * 2)
  c.clip()
  fill('M-32 -6 Q1 0 34 -12 L36 5 Q18 -7 -34 1Z', linear(0, -8, 1, 4, '#53210c63', '#581b1100'))
  fill(
    'M-30 -16 Q5 -9 29 -20 L35 -7 Q6 3 -34 -5 Z',
    linear(0, -18, 2, 0, '#2705105e', '#16040c27', '#22081600'),
  )
  // A band with a curved knit edge wraps around the skull.
  fill(
    'M-35 -24 C-23 -14 11 -14 31 -24 L36 -11 C18 -2 -20 -2 -35 -9Z',
    linear(-32, 0, 33, 1, '#ad1118', '#ff4c32', '#f6291c', '#f12314', '#a71318'),
    '#801219',
    1.1,
  )
  stroke('M-30 -18 Q-6 -10 24 -20', '#ff9362', 1.45)
  stroke('M-33 -10 Q-8 -4 19 -9', '#a306164f', 2.7)
  stroke('M-32 -12 Q-29 -11 -25 -10 M-18 -12 Q-14 -11 -11 -11', '#ff725994', 1)
  c.restore()
  const mood = p.mood || (p.zone ? p.zone : p.firing ? 'firing' : 'focused')
  if (p.zone) {
    const blush = radial(2, 13, 0, 2, 13, 13, '#ff5d4fb8', '#ff766600')
    oval(2, 13, 13, 11, blush)
    if (p.zone === 'head') {
      stroke('M1 1 L11 7 L2 11 M28 0 L21 5 L28 8', ink, 3.2)
      fill('M8 18 Q14 6 22 16 Q18 26 8 18', ink)
      stroke('M12 19 Q15 16 19 18', '#ff7264', 2.4)
      for (const [sx, sy] of [
        [-16, 5],
        [-7, -5],
        [14, -11],
      ]) {
        const y = sy + ((t * 25 + sx + 50) % 18)
        stroke('M' + sx + ' ' + (y - 10) + 'v10', '#f6ac1ecd', 2.3)
        oval(sx, y, 2, 3, '#ffc343', 0, '#f9ad06', 0.65)
        oval(sx - 0.7, y - 1, 0.8, 1.1, 'white')
      }
      stroke('M-19 -42 l-4 -8 M-30 -37 l-8 -5 M-6 -44 l1 -9', '#ffe349', 3.4)
    } else if (p.zone === 'leg') {
      for (const x of [8, 24]) {
        oval(x, 6, 5.2, 6.8, 'white', 0, ink, 1.8)
        oval(x, 9, 2.6, 3, ink)
      }
      stroke('M0 -3 Q5 -9 11 -5 M19 -6 Q24 -11 28 -5', ink, 2.4)
      oval(15, 20, 4.4, 5.9, ink)
      oval(15, 22.7, 2.5, 1.8, '#ff7a64')
      stroke('M36 -29 l6 -12 M43 -21 l10 -4', '#ffdc3d', 3.6)
    } else {
      stroke('M1 -2 L13 2 M21 1 L29 -5 M4 7 L12 7 M21 6 L27 4', ink, 3)
      fill('M7 15 Q13 10 22 14 L22 19 Q14 16 8 20Z', 'white', ink, 2)
      stroke('M-22 -2 l4 3 -4 4 M-13 -2 l-2 3 3 4', '#e83b28', 2.1)
      stroke('M-43 -3 l-8 3 6 5 -7 5', '#ffdb4e', 3)
    }
  } else if (mood === 'ecstatic') {
    oval(0, 14, 10, 7, radial(0, 14, 0, 0, 14, 10, '#ff6d6d88', '#ff6d6d00'))
    for (const [ex, ey] of [
      [9, 5],
      [23, 4],
    ]) {
      fill(
        `M${ex} ${ey - 6} L${ex + 2} ${ey - 1.8} L${ex + 6.2} ${ey - 1} L${ex + 3} ${ey + 2} L${ex + 3.8} ${ey + 6.2} L${ex} ${ey + 3.8} L${ex - 3.8} ${ey + 6.2} L${ex - 3} ${ey + 2} L${ex - 6.2} ${ey - 1} L${ex - 2} ${ey - 1.8} Z`,
        '#ffcf26',
        ink,
        1.1,
      )
    }
    fill('M7 14 Q16 28 26 13 Z', ink)
    fill('M11 20 Q16 25 22 19 Q16 17 11 20Z', '#ff6b7a')
  } else if (mood === 'smug') {
    // Dark cool sunglasses + cocky smirk
    fill('M1 1 L17 1 L15 11 Q8 13 2 9 Z', '#0e1622', '#05080d', 1.4)
    fill('M19 0 L32 0 L30 9 Q24 12 19 8 Z', '#0e1622', '#05080d', 1.4)
    stroke('M1 3 L-20 -1 M16 3 L20 3', '#0e1622', 2.4)
    stroke('M5 3 L9 8 M22 2 L25 7', '#9cf2ff8c', 1.8)
    stroke('M9 17 Q17 20 25 13', ink, 2.5)
  } else if (mood === 'relieved') {
    stroke('M4 8 Q9 1 14 8 M19 7 Q23 1 28 7', ink, 2.6)
    oval(0, 14, 9, 6, radial(0, 14, 0, 0, 14, 9, '#ff8e8e6e', '#ff8e8e00'))
    stroke('M9 16 Q16 23 23 15', ink, 2.4)
    stroke('M33 -20 l3 -5 3 5 M36 -25 v10', '#ffe354', 1.6)
  } else if (mood === 'wink') {
    oval(10, 6, 3.4, 6.2, '#0a101b', -0.1)
    oval(11, 3.6, 1.1, 1.5, '#fff')
    stroke('M20 5 Q24 2 28 6', ink, 2.5)
    stroke('M4 -2 Q9 -5 14 -1', ink, 2.4)
    fill('M8 15 Q16 25 25 14 Z', ink)
    oval(18, 22, 4.4, 4.8, '#ff687b', 0.15, ink, 1.4)
  } else if (mood === 'champion') {
    stroke('M4 7 Q9 0 14 7 M19 6 Q23 0 28 6', ink, 2.7)
    // Sparkling tears of joy
    oval(3, 12, 3, 4.5, '#5eeaff', 0.3)
    oval(28, 10, 2.5, 4, '#5eeaff', -0.3)
    fill('M6 14 Q16 27 26 13 Z', 'white', ink, 2)
    stroke('M10 18 Q16 20 23 17', ink, 1.4)
  } else if (mood === 'crying') {
    stroke('M3 -2 Q8 1 13 -1 M19 -1 Q24 1 28 -3', ink, 2.4)
    stroke('M4 5 Q9 9 14 5 M19 5 Q24 8 28 4', ink, 2.7)
    // Waterfall cyan tears
    const drop = (t * 28) % 8
    fill(`M6 8 v${16 + drop * 0.4} h5 v${-16 - drop * 0.4} Z`, '#45dbffbb')
    fill(`M21 7 v${17 + drop * 0.3} h4.5 v${-17 - drop * 0.3} Z`, '#45dbffbb')
    stroke('M8 21 Q13 14 18 20 Q22 15 26 19', ink, 2.6)
  } else if (mood === 'angry') {
    oval(4, 9, 20, 14, radial(4, 9, 0, 4, 9, 20, '#ff483880', '#ff483800'))
    stroke('M2 -2 L14 4 M28 -3 L19 4', ink, 3.3)
    oval(10, 8, 3.2, 4.4, ink)
    oval(23, 7, 2.7, 4, ink)
    fill('M7 15 L25 14 L24 21 L8 21 Z', 'white', ink, 2)
    stroke('M12 15 v6 M17 15 v6 M21 15 v6', ink, 1.3)
    // Anime anger mark
    stroke('M-16 -24 q4 4 0 8 M-10 -24 q-4 4 0 8 M-17 -19 q4 -4 8 0', '#ff2d2d', 2.4)
  } else if (mood === 'deadpan') {
    // Gloom vertical lines on forehead
    stroke('M-12 -14 v14 M-5 -15 v16 M3 -15 v15 M11 -14 v13', '#4e637875', 2)
    stroke('M3 7 L15 7 M19 6 L29 6', ink, 2.8)
    stroke('M10 19 L23 18', ink, 2.5)
  } else if (mood === 'shocked') {
    oval(4, -2, 22, 12, radial(4, -2, 0, 4, -2, 22, '#9eb6cf80', '#9eb6cf00'))
    for (const x of [9, 24]) {
      oval(x, 6, 5.8, 7.2, 'white', 0, ink, 2)
      oval(x + 1, 6, 1.7, 1.7, ink)
    }
    stroke('M3 -6 Q9 -10 14 -5 M20 -6 Q24 -10 28 -6', ink, 2.2)
    oval(16, 20, 6.2, 7.4, ink)
    oval(16, 23, 3.2, 2.2, '#ff736a')
  } else if (mood === 'embarrassed') {
    oval(4, 13, 18, 9, radial(4, 13, 0, 4, 13, 18, '#ff5972aa', '#ff597200'))
    stroke('M3 6 h11 M19 5 h9', ink, 2)
    oval(7, 7, 2.6, 3.2, ink)
    oval(21, 6, 2.3, 3, ink)
    stroke('M8 18 q4 -4 8 0 t8 -1', ink, 2.3)
    // Giant sweat drop
    fill('M-14 -8 q-5 9 0 13 q5 -4 0 -13Z', '#78ecff', '#1b7a9e', 1.3)
  } else if (mood === 'shivering') {
    oval(2, 11, 14, 9, radial(2, 11, 0, 2, 11, 14, '#70cfff75', '#70cfff00'))
    stroke('M3 1 L13 4 M28 0 L20 4', ink, 2.4)
    oval(10, 7, 3, 5, ink)
    oval(23, 6, 2.5, 4.5, ink)
    // Chattering teeth
    const jit = Math.sin(t * 42) * 1.1
    fill(`M8 ${16 + jit} L24 ${15 + jit} L23 ${21 + jit} L9 ${21 + jit} Z`, 'white', ink, 1.8)
    stroke(`M13 ${16 + jit} v5 M18 ${16 + jit} v5`, ink, 1.2)
    // Cold breath puff
    const puff = (t * 2) % 1
    oval(34 + puff * 16, 17 - puff * 6, 4 + puff * 7, 3 + puff * 5, `rgba(225,248,255,${0.58 * (1 - puff)})`)
  } else if (mood === 'sweating') {
    oval(4, 13, 15, 10, radial(4, 13, 0, 4, 13, 15, '#ff774475', '#ff774400'))
    stroke('M2 0 L13 3 M28 -1 L20 3', ink, 2.5)
    oval(10, 7, 3.2, 5.2, ink)
    oval(23, 6, 2.5, 4.8, ink)
    fill('M10 15 Q16 23 23 15 Q16 14 10 15Z', ink)
    oval(16.5, 20, 3.4, 2.5, '#ff736a')
    // Dripping sweat bead
    const sy = -12 + ((t * 14) % 24)
    fill(`M-15 ${sy} q-3.5 6 0 9 q3.5 -3 0 -9Z`, '#7aeaff', '#1f7f9e', 1)
  } else if (mood === 'squinting') {
    // > < squinting against blowing sand
    stroke('M3 2 L13 6 L3 10 M27 1 L19 5 L27 9', ink, 3)
    fill('M8 16 L24 15 L23 20 L9 20 Z', 'white', ink, 1.8)
    stroke('M13 15 v5 M18 15 v5', ink, 1.1)
  } else if (mood === 'peering') {
    // Narrowed searching eyes in fog
    stroke('M2 -3 Q8 -8 14 -2 M19 -1 Q24 1 28 -2', ink, 2.4)
    oval(10, 6, 3.6, 2.4, ink)
    oval(23, 5, 3, 2.2, ink)
    stroke('M11 18 Q16 16 22 18', ink, 2.3)
  } else if (mood === 'bracing') {
    stroke('M2 -1 L14 3 M28 -2 L20 2', ink, 2.8)
    oval(10.4, 6.2, 3.1, 4.9, ink)
    oval(23.6, 5.2, 2.4, 4.3, ink)
    oval(11.3, 4.4, 0.9, 1.1, '#fff')
    stroke('M9 17 L22 16', ink, 2.4)
  } else if (mood === 'strained') {
    stroke('M2 -1 L14 3 M28 -2 L20 2', ink, 3)
    stroke('M4 6 L13 7 M20 6 L27 5', ink, 2.8)
    fill('M8 15 L24 14 L23 20 L9 21 Z', 'white', ink, 1.8)
    fill('M-13 -10 q-3 6 0 9 q3 -3 0 -9Z', '#78ecff', '#1b7a9e', 1)
  } else {
    // Focused aiming / firing
    if (p.blink) {
      stroke('M4 7 Q9 5 13 7 M22 5 L27 6', ink, 2.35)
    } else {
      oval(10.4, 6, 3.28, 6.2, '#0a101b', -0.12)
      oval(24, 4.7, 2.35, 5.4, '#0a101b', -0.06)
      oval(11.4, 3.6, 0.92, 1.24, '#fff')
      oval(24.6, 2.7, 0.75, 0.94, '#fff')
    }
    stroke('M2 -2 Q7 0 14 1.2 M21 0 Q25 -1 27 -3', ink, 2.65)
    if (p.firing) oval(18, 17, 3.8, 3.35, ink)
    else stroke('M9 15 Q14 21 21 16', ink, 2.35)
  }
  c.restore()
}

export function runner(b, p, t) {
  const { c, fill, stroke, oval, linear } = b
  c.lineJoin = 'round'
  c.lineCap = 'round'
  const {
    hip,
    backKnee,
    frontKnee,
    backFoot,
    frontFoot,
    shoulders,
    elbow,
    grip,
    farShoulder,
    farElbow,
    farHand,
  } = p
  limb(b, hip, frontKnee, 6.75, true)
  limb(b, frontKnee, frontFoot, 6.4, true)
  shoe(b, frontFoot, true)
  limb(b, farShoulder, farElbow, 5.6, true)
  limb(b, farElbow, farHand, 5.35, true)
  glove(b, farHand, true)
  limb(b, hip, backKnee, 7.35)
  limb(b, backKnee, backFoot, 6.7)
  shoe(b, backFoot, false)
  // Bend through the spine instead of skewing the figure.
  const [sx, sy] = shoulders,
    [hx, hy] = hip
  const torso = `M${sx} ${sy} Q${sx + 0.4 * (hx - sx) - 5} ${sy + 0.53 * (hy - sy)} ${hx} ${hy}`
  stroke(torso, ink, 20)
  stroke(torso, linear(sx - 10, sy + 1, sx + 10, sy - 4, '#716055', '#333840', '#171c24', '#0b111a'), 17)
  oval(hx, hy, 9.5, 9.4, '#161b23')
  limb(b, shoulders, p.head, 6.4)
  limb(b, shoulders, elbow, 6.15)
  limb(b, elbow, grip, 5.85)
  const [ex, ey] = elbow,
    [gx, gy] = grip
  c.save()
  c.translate(gx + (ex - gx) * 0.31, gy + (ey - gy) * 0.31)
  c.rotate(Math.atan2(gy - ey, gx - ex))
  fill('M-3 -6 L3 -6 L3 6 L-3 6Z', linear(0, -6, 0, 6, '#ff7343', '#f82c1a', '#9c121c'))
  c.restore()
  glove(b, grip, false)
  head(b, p, t)
}
