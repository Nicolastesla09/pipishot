// The runner is drawn in layers. Light enters the bathroom high on the left.
// The default look uses the green Brawler gear. Higher tiers transform build and gear
// all the way up to Lv.6 Prehistoric Apex (strongest).
const ink = '#090e17'

const PALETTES = {
  rookie: {
    band: ['#0d428a', '#2491ff', '#1670e0', '#1259c4', '#0b3269'],
    bandStroke: '#092c63',
    bandHi: '#85d2ff',
    knot: ['#99e2ff', '#1b7ef2', '#0a3375'],
    ribbon: ['#1672e0', '#2ca4ff', '#0b4499', '#1c86ff', '#082c66'],
    ribbonHi: '#9ee6ff99',
    shoe: ['#4db8ff', '#1877e8', '#0d4a9e', '#082a5c'],
    wrist: ['#60ccff', '#1d82f2', '#0c3f8a'],
    aura: null,
  },
  brawler: {
    band: ['#0d5c40', '#22c985', '#139e66', '#108557', '#084730'],
    bandStroke: '#073b27',
    bandHi: '#8effcf',
    knot: ['#a3ffe0', '#16b376', '#064d32'],
    ribbon: ['#139e66', '#2bd994', '#0b6944', '#1cc482', '#07402a'],
    ribbonHi: '#9dffdb99',
    shoe: ['#4cf0a9', '#14a86e', '#0a6e46', '#063d27'],
    wrist: ['#66ffbf', '#19b879', '#09593a'],
    aura: null,
  },
  ninja: {
    band: ['#2d1366', '#7b3cff', '#5a22d4', '#4b1cb3', '#230d52'],
    bandStroke: '#1e0b45',
    bandHi: '#42f2ff',
    knot: ['#78f6ff', '#6a30eb', '#2a0f66'],
    ribbon: ['#521ec4', '#8e4dff', '#351185', '#682cf0', '#1f084f'],
    ribbonHi: '#59f6ffaa',
    shoe: ['#526173', '#293240', '#151b24', '#0a0e14'],
    wrist: ['#4ef3ff', '#5f25e0', '#240b5e'],
    aura: '#8b4dff30',
  },
  paladin: {
    band: ['#785206', '#ffdd55', '#e6ad1e', '#c99010', '#634103'],
    bandStroke: '#573a05',
    bandHi: '#fff5b8',
    knot: ['#fff7bf', '#f0b824', '#704b04'],
    ribbon: ['#1853ad', '#2b7bf0', '#103b7d', '#246de0', '#0a2552'],
    ribbonHi: '#ffe88a99',
    shoe: ['#ffe878', '#d9a41a', '#8c6407', '#4a3303'],
    wrist: ['#fff1a3', '#e0a91d', '#6e4c04'],
    aura: '#ffda472e',
  },
  warlord: {
    band: ['#1d1d66', '#5664ff', '#3a46e0', '#2d37b8', '#14144d'],
    bandStroke: '#101040',
    bandHi: '#ffd84d',
    knot: ['#ffe97d', '#4855fa', '#161654'],
    ribbon: ['#2d37c7', '#5f73ff', '#1c248c', '#495cf5', '#101457'],
    ribbonHi: '#ffe980bb',
    shoe: ['#ffe36e', '#3d4fff', '#1d2794', '#0e134f'],
    wrist: ['#ffeb85', '#4b5bff', '#171d6e'],
    aura: '#627eff44',
  },
  prehistoric: {
    band: ['#6e4618', '#d9a043', '#b87d28', '#99631c', '#4f300d'],
    bandStroke: '#382108',
    bandHi: '#fff0bd',
    knot: ['#fff6d6', '#d69f42', '#59370f'],
    ribbon: ['#8f5d20', '#d49a3d', '#613c11', '#bf842a', '#422709'],
    ribbonHi: '#ffe9a8aa',
    shoe: ['#a6743c', '#7a5126', '#4f3216', '#331f0c'],
    wrist: ['#fff6db', '#c49b54', '#593e18'],
    aura: '#ffbd3850',
  },
}

function getPal(p) {
  const id = p.appearance?.id || 'rookie'
  return PALETTES[id] || PALETTES.rookie
}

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

function shoe({ fill, stroke, c, linear }, point, back, pal, evoId) {
  c.save()
  c.translate(...point)
  if (back) c.scale(0.97, 1)
  if (evoId === 'rookie') {
    // Simple dark cartoon flats matching the goofy stick-leg rookie silhouette
    fill('M-9 5 Q-8 0 0 1 L12 2 Q18 3 17 7 Q16 10 9 10 L-6 10 Q-10 9 -9 5 Z', '#2b1e16', ink, 1.8)
    fill('M-7 4 Q3 3 13 5 L12 6.5 Q2 5 -7 6 Z', back ? '#120d0a' : '#4a3528')
    c.restore()
    return
  }
  fill('M-10 3 Q-9 -8 -6 -8 L1 -6 Q4 -13 9 -7 L13 -3 Q25 -2 24 5 Q24 9 17 10 L-8 10 Q-12 9 -10 3', ink)
  fill('M-9 4 L-8 -5 L-3 -6 L2 -4 L6 -9 Q11 -6 13 -3 Q22 -2 23 5 L6 8 Z', linear(-4, -8, 0, 7, ...pal.shoe))
  if (evoId === 'prehistoric') {
    // Leather-wrapped primal foot straps
    stroke('M-6 -2 L10 3 M-2 -5 L14 0 M4 -6 L17 4', '#f5e1b5', 2)
    fill('M-9 5 Q11 8 23 4 L23 7 Q20 9 13 9 L-9 9 Z', '#3b2410')
  } else {
    fill('M-9 2 Q4 4 12 -3 L15 -2 Q10 4 3 5 L-9 6Z', '#ffeada')
    fill('M-9 4 Q11 7 23 3 L23 6 Q20 9 13 9 L-9 9 Z', linear(0, 4, 0, 9, 'white', '#bac5c8'))
    fill('M-8 -6L-6 -10L1 -8L4 -5L-2 -3Z', '#191e27')
    stroke('M5 -5 L9 -7 M8 -2 L12 -4', '#fff9e3', 1.7)
  }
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

function ribbon({ c, fill, linear, stroke }, t, wind, i, pal) {
  c.save()
  c.translate(-31, -7)
  const wave = t * 5.2 + i * 1.3
  c.rotate((i === 0 ? 0.12 : -0.34) - 0.14 * wind + Math.sin(t * 3) * 0.045)
  const m = 4 * Math.sin(wave)
  const end = 7 * Math.sin(wave - 2) + wind * 4
  const n = -48 + 6 * i - 5 * wind
  const path = `M0 -4 C-16 ${m - 7} -19 ${end + 4} ${n} ${end - 5} L${n + 6} ${end + 2} l-6 6 C-23 ${end + 13} -13 ${m + 4} 0 4Z`
  fill(path, linear(n, 0, 0, 0, ...pal.ribbon), pal.bandStroke, 1)
  stroke(`M-4 -3 Q-12 ${m - 5} -22 ${end + 1}`, pal.ribbonHi, 1.5)
  c.restore()
}

function head(b, p, t) {
  const { c, oval, fill, stroke, linear, radial } = b
  const evoId = p.appearance?.id || 'rookie'
  const pal = getPal(p)
  c.save()
  c.translate(...p.head)
  c.rotate(p.nod)

  // Distinct full character silhouettes behind/around the head
  if (evoId === 'ninja') {
    // Dark shinobi hood/cowl framing the head
    oval(-1, -1, 36.2, 36.2, linear(-20, -34, 24, 32, '#432180', '#201042', '#110824'), 0, '#0a0516', 2)
  } else if (evoId === 'paladin') {
    // Flowing golden knight helmet plume crest
    const wave = Math.sin(t * 4.5) * 4
    fill(
      `M-2 -30 C-18 -54 -40 ${-50 + wave} -52 ${-34 + wave} C-38 -30 -24 -34 -10 -24 Z`,
      linear(-52, -52, 0, -24, '#247bff', '#144aa8', '#0a2961'),
      '#091c40',
      1.6,
    )
    fill(
      'M-6 -26 C-28 -30 -38 -14 -34 10 L-22 14 C-18 -2 -12 -14 28 -18 C22 -36 -4 -40 -6 -26 Z',
      linear(-34, -36, 26, 0, '#fff4b0', '#e0a91d', '#7a5406'),
      '#4a3102',
      1.8,
    )
  } else if (evoId === 'warlord') {
    // Horned indigo-and-gold Thunder-God Kabuto helmet
    fill(
      'M-18 -22 L-46 -50 L-12 -32 L0 -46 L12 -32 L46 -50 L18 -22 Z',
      linear(-40, -50, 40, -20, '#fff29c', '#f5b822', '#9e6b05'),
      '#261b04',
      1.6,
    )
    fill(
      'M-36 -8 Q-34 -38 0 -38 Q34 -38 36 -8 L24 -12 Q0 -26 -24 -12 Z',
      linear(-30, -38, 30, -8, '#4f5fff', '#222b8a', '#0f1442'),
      '#0a0d2b',
      1.8,
    )
  } else if (evoId === 'prehistoric') {
    // Wild shaggy caveman mane + twin mammoth-tusk crown
    fill(
      'M-32 -14 L-48 -30 L-30 -28 L-42 -50 L-18 -34 L-12 -58 L-2 -38 L10 -60 L16 -36 L34 -50 L26 -28 L42 -32 L30 -14 Z',
      linear(-24, -60, 24, -14, '#3b2412', '#1a0f07'),
      '#0c0703',
      1.8,
    )
    // Twin curved ivory mammoth tusks
    fill(
      'M-26 -14 Q-52 -24 -46 -52 Q-38 -32 -18 -24 Z',
      linear(-50, -52, -18, -14, '#fffdf0', '#e8d49e', '#997a3d'),
      '#382108',
      1.5,
    )
    fill(
      'M22 -18 Q48 -28 46 -54 Q34 -34 14 -24 Z',
      linear(14, -54, 48, -18, '#fffdf0', '#e8d49e', '#997a3d'),
      '#382108',
      1.5,
    )
  }

  if (evoId !== 'rookie') {
    ribbon(b, t, p.wind, 0, pal)
    ribbon(b, t, p.wind, 1, pal)
    oval(-32, -7, 6.6, 6.8, radial(-35, -10, 0, -32, -7, 7, ...pal.knot), 0, pal.bandStroke, 1)
  }
  // Rookie Lv.1 uses warm peach cartoon skin; evolved tiers use pearl-white.
  const headFill =
    evoId === 'rookie'
      ? radial(
          -14,
          -15,
          1,
          0,
          0,
          33,
          [0, '#fff2e6'],
          [0.45, '#ffe0c7'],
          [0.75, '#f2c3a4'],
          [0.95, '#c99375'],
          [1, '#e6b89c'],
        )
      : radial(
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
        )
  oval(0, 0, 32.6, 32.7, headFill, 0, ink, 2.35)
  c.save()
  c.beginPath()
  c.arc(0, 0, 32.6, 0, Math.PI * 2)
  c.clip()
  if (evoId === 'rookie') {
    // Glossy dark bowl-cut hair cap + cute highlight dot + soft rosy cheeks
    oval(2, 11, 6, 3.5, '#ff8e7a33')
    oval(26, 10, 5, 3, '#ff8e7a33')
    fill(
      'M-36 -34 H36 V-6 Q24 -14 14 -6 Q2 -15 -10 -6 Q-22 -14 -36 -5 Z',
      linear(-20, -34, 18, -4, '#362116', '#1c100a', '#0c0704'),
      ink,
      2.2,
    )
    oval(18, -19, 3.2, 2.2, '#ffffffcc', -0.4)
  } else {
    fill('M-32 -6 Q1 0 34 -12 L36 5 Q18 -7 -34 1Z', linear(0, -8, 1, 4, '#232d4245', '#232d4200'))
    fill(
      'M-30 -16 Q5 -9 29 -20 L35 -7 Q6 3 -34 -5 Z',
      linear(0, -18, 2, 0, '#0c182a4a', '#0c182a20', '#0c182a00'),
    )
    // Headband (non-red theme per character evolution)
    fill(
      'M-35 -24 C-23 -14 11 -14 31 -24 L36 -11 C18 -2 -20 -2 -35 -9Z',
      linear(-32, 0, 33, 1, ...pal.band),
      pal.bandStroke,
      1.1,
    )
    stroke('M-30 -18 Q-6 -10 24 -20', pal.bandHi, 1.45)
    stroke('M-33 -10 Q-8 -4 19 -9', '#0a162645', 2.7)
    // Crest/fang ornaments on evolved headbands
    if (evoId === 'ninja') {
      b.box(3, -21, 18, 9, 2.5, linear(3, -21, 21, -12, '#9cf8ff', '#28d8f0', '#0b6885'), '#0a1d26', 1.2)
    } else if (evoId === 'paladin') {
      fill('M9 -20 L16 -25 L22 -16 L15 -9 L8 -15 Z', '#fff4b0', '#704b04', 1.2)
    } else if (evoId === 'warlord') {
      fill('M10 -21 L18 -24 L15 -16 L22 -16 L11 -9 L13 -15 Z', '#ffe659', '#14144d', 1)
    } else if (evoId === 'prehistoric') {
      for (const fx of [-16, -2, 12, 24]) {
        fill(`M${fx - 3} -15 L${fx + 3} -15 L${fx + 1} -5 Z`, '#fff7db', '#382108', 1.1)
      }
    }
  }
  c.restore()

  const mood = p.mood || (p.zone ? p.zone : p.firing ? 'firing' : 'focused')
  // Drunk overlay: more stars orbit the head and spin faster the drunker he is.
  if (p.drunk > 0) {
    const n = 2 + Math.round(p.drunk * 4)
    const spin = 2.4 + p.drunk * 3.4
    for (let i = 0; i < n; i++) {
      const a = t * spin + (i * Math.PI * 2) / n
      const sx = Math.cos(a) * (24 + p.drunk * 6),
        sy = -44 + Math.sin(a) * 6
      const r = 3 + (Math.sin(a) > 0 ? 1.2 : 0)
      fill(
        `M${sx} ${sy - r * 1.6} L${sx + r * 0.5} ${sy - r * 0.5} L${sx + r * 1.6} ${sy} L${sx + r * 0.5} ${sy + r * 0.5} L${sx} ${sy + r * 1.6} L${sx - r * 0.5} ${sy + r * 0.5} L${sx - r * 1.6} ${sy} L${sx - r * 0.5} ${sy - r * 0.5} Z`,
        i % 2 ? '#ffe34a' : '#9cf2ff',
        '#6d5206',
        0.8,
      )
    }
    // Slow spiral over the head, bigger with every drink.
    c.save()
    c.translate(0, -62)
    c.rotate(t * (1.5 + p.drunk * 2))
    let sp = 'M0 0'
    for (let k = 1; k <= 30; k++) sp += ` L${Math.cos(k * 0.55) * k * 0.28 * (0.6 + p.drunk * 0.5)} ${Math.sin(k * 0.55) * k * 0.28 * (0.6 + p.drunk * 0.5)}`
    stroke(sp, '#b26cff', 2.2)
    c.restore()
  }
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
    oval(3, 12, 3, 4.5, '#5eeaff', 0.3)
    oval(28, 10, 2.5, 4, '#5eeaff', -0.3)
    fill('M6 14 Q16 27 26 13 Z', 'white', ink, 2)
    stroke('M10 18 Q16 20 23 17', ink, 1.4)
  } else if (mood === 'evil_grin') {
    stroke('M1 -4 L15 5 M29 -4 L19 4', ink, 3.4)
    oval(9, 7, 3.2, 4.2, '#ff5353', -0.2, ink, 1.2)
    oval(23, 6, 2.8, 3.8, '#ff5353', 0.2, ink, 1.2)
    fill('M4 15 Q16 26 28 11 Q17 18 4 15 Z', '#fff', ink, 1.8)
    stroke('M10 17 v4 M16 18 v4 M22 15 v4', ink, 1.2)
  } else if (mood === 'heart_eyes') {
    for (const [hx, hy] of [
      [9, 6],
      [23, 5],
    ]) {
      fill(
        `M${hx} ${hy + 5} C${hx - 7} ${hy} ${hx - 6} ${hy - 6} ${hx} ${hy - 2} C${hx + 6} ${hy - 6} ${hx + 7} ${hy} ${hx} ${hy + 5} Z`,
        '#ff3b78',
        '#7d0a30',
        1,
      )
    }
    oval(2, 14, 9, 6, radial(2, 14, 0, 2, 14, 9, '#ff6d9a88', '#ff6d9a00'))
    stroke('M9 17 Q16 24 23 15', ink, 2.6)
  } else if (mood === 'money_eyes') {
    c.save()
    c.font = '900 13px "Be Vietnam Pro", sans-serif'
    c.textAlign = 'center'
    c.fillStyle = '#0ea34a'
    c.strokeStyle = '#062b15'
    c.lineWidth = 2.5
    for (const [mx, my] of [
      [9, 10],
      [23, 9],
    ]) {
      c.strokeText('$', mx, my)
      c.fillText('$', mx, my)
    }
    c.restore()
    fill('M7 15 Q16 24 26 13 Z', '#fff', ink, 1.8)
    stroke('M10 18 Q17 20 23 16', '#0ea34a', 1.6)
  } else if (mood === 'boss') {
    // Gold monocle + raised brow + curled handlebar mustache
    stroke('M2 -5 Q8 -10 15 -3 M20 1 L28 0', ink, 2.7)
    oval(10, 6, 3.2, 5, ink)
    oval(23, 5, 2.6, 4.5, ink)
    oval(10, 6, 8, 8, '#9cf5ff28', 0, '#ffd447', 2.2)
    stroke('M3 10 Q-4 20 -12 24', '#ffd447', 1.4)
    fill(
      'M16 14 Q9 10 2 17 Q8 19 16 16 Q24 19 30 16 Q23 10 16 14 Z',
      '#1d1a16',
      ink,
      1.2,
    )
  } else if (mood === 'zen') {
    // Peaceful meditating eyes + glowing floating golden halo
    stroke('M4 7 Q9 11 14 7 M19 6 Q23 10 28 6', ink, 2.5)
    stroke('M10 17 Q16 21 22 17', ink, 2.2)
    oval(0, -40, 20, 5.5, null, 0, '#ffe35c', 3.4)
    oval(0, -40, 20, 5.5, null, 0, '#fff9cc', 1.4)
  } else if (mood === 'sad') {
    // Gloomy janitor face: brows raised in the middle, big wet eyes, a deep frown and one fat tear.
    stroke('M3 0 L14 -6 M19 -6 L28 0', ink, 2.8)
    oval(10, 8, 3.2, 4.6, ink)
    oval(23, 7, 2.8, 4.2, ink)
    oval(11, 6, 1, 1.3, '#fff')
    oval(24, 5, 0.9, 1.1, '#fff')
    stroke('M9 21 Q16 13 24 20', ink, 2.7)
    const tear = (t * 9) % 6
    fill(`M7 ${13 + tear} q-3 5 0 7 q3 -2 0 -7Z`, '#78ecff', '#1b7a9e', 1)
    oval(3, 14, 9, 5, radial(3, 14, 0, 3, 14, 9, '#9fb8ff55', '#9fb8ff00'))
  } else if (mood === 'drunk') {
    // Tipsy: spiral eyes, flushed cheeks and a wobbly, sloppy grin.
    for (const [dx, dy] of [
      [10, 6],
      [23, 5],
    ]) {
      stroke(`M${dx} ${dy} m-1 0 a1 1 0 1 0 2 0 a2.6 2.6 0 1 0 -5.2 0 a4.4 4.4 0 1 0 8.8 0`, ink, 1.8)
    }
    oval(3, 13, 11, 7, radial(3, 13, 0, 3, 13, 11, '#ff3d5fa0', '#ff3d5f00'))
    oval(28, 12, 9, 6, radial(28, 12, 0, 28, 12, 9, '#ff3d5f90', '#ff3d5f00'))
    stroke(`M7 17 q3 ${4 + Math.sin(t * 3)} 6 0 t6 0 t6 0`, ink, 2.6)
    oval(20, 21, 3.2, 3.8, '#ff6d80', 0, ink, 1.1)
  } else if (mood === 'crying') {
    stroke('M3 -2 Q8 1 13 -1 M19 -1 Q24 1 28 -3', ink, 2.4)
    stroke('M4 5 Q9 9 14 5 M19 5 Q24 8 28 4', ink, 2.7)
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
    stroke('M-16 -24 q4 4 0 8 M-10 -24 q-4 4 0 8 M-17 -19 q4 -4 8 0', '#ff2d2d', 2.4)
  } else if (mood === 'dizzy') {
    for (const [dx, dy] of [
      [10, 6],
      [23, 5],
    ]) {
      stroke(
        `M${dx} ${dy} m-1 0 a1 1 0 1 0 2 0 a2.6 2.6 0 1 0 -5.2 0 a4.4 4.4 0 1 0 8.8 0`,
        ink,
        1.8,
      )
    }
    stroke('M8 18 q4 -4 8 0 t8 -1', ink, 2.5)
    for (let i = 0; i < 3; i++) {
      const a = t * 4.5 + i * ((Math.PI * 2) / 3)
      oval(Math.cos(a) * 18, -37 + Math.sin(a) * 4.5, 3, 3, '#ffe34a', 0, '#966b05', 0.8)
    }
  } else if (mood === 'soul_out') {
    // Blank stunned stare + translucent ghost soul floating upward
    oval(10, 6, 4.6, 5.4, '#eaf3f8', 0, ink, 1.8)
    oval(23, 5, 4, 5, '#eaf3f8', 0, ink, 1.8)
    oval(16, 18, 5, 6.5, ink)
    const rise = (t * 14) % 10
    fill(
      `M18 ${10 - rise} Q26 ${-10 - rise} 34 ${2 - rise} Q38 ${-18 - rise} 28 ${-26 - rise} Q16 ${-28 - rise} 18 ${-12 - rise} Z`,
      'rgba(220,248,255,0.68)',
      'rgba(100,180,210,0.6)',
      1.2,
    )
  } else if (mood === 'clown') {
    oval(9, 6, 3.3, 5.5, ink)
    oval(23, 5, 2.8, 5, ink)
    // Bright round clown nose & cheek dots
    oval(16, 11, 5.4, 5.2, radial(14, 9, 0, 16, 11, 5.4, '#ff8e96', '#ff1f38', '#8a0516'), 0, '#61040e', 1)
    oval(1, 14, 3.5, 3.5, '#ff6ea3aa')
    stroke('M7 20 Q16 14 25 20', '#d61c2e', 3)
  } else if (mood === 'frozen_statue') {
    oval(0, 0, 32, 32, 'rgba(130,145,160,0.34)')
    stroke('M-10 -12 l6 9 l-4 8 M18 -14 l-4 7 l5 6', '#42515e', 1.8)
    stroke('M4 6 h10 M19 5 h9', ink, 2.5)
    stroke('M9 18 h14', ink, 2.5)
  } else if (mood === 'rage_fire') {
    oval(2, 6, 26, 20, radial(2, 6, 0, 2, 6, 26, '#ff4d1a88', '#ff4d1a00'))
    stroke('M1 -4 L15 5 M29 -5 L19 4', ink, 3.8)
    oval(9, 8, 4.2, 4.5, '#ffe640', 0, '#c41c00', 1.4)
    oval(23, 7, 3.8, 4.2, '#ffe640', 0, '#c41c00', 1.4)
    fill('M5 14 L27 12 L25 24 L7 24 Z', '#4a0600', ink, 2)
    fill('M8 14 L24 13 L23 17 L9 18 Z', '#fff')
    // Flickering flames behind crown
    const fl = Math.sin(t * 24) * 3
    fill(`M-22 -28 Q-12 ${-54 + fl} -2 -34 Q8 ${-58 - fl} 18 -34 Q28 ${-48 + fl} 28 -26 Z`, '#ff6a00cc')
  } else if (mood === 'sniper') {
    // Tactical cyan crosshair monocle when Aim Support is active
    stroke('M1 -3 L14 2 M28 -4 L20 1', ink, 3)
    oval(10.4, 6.2, 3.2, 5.4, ink)
    oval(23, 5, 7, 7, '#0ff5c428', 0, '#28ffca', 2.2)
    stroke('M23 -4 v18 M14 5 h18', '#28ffca', 1.3)
    oval(23, 5, 1.8, 1.8, '#fff')
    stroke('M8 16 Q16 18 24 14', ink, 2.8)
  } else if (mood === 'genius') {
    stroke('M2 -5 Q9 -9 15 -2 M19 1 L28 -2', ink, 2.8)
    oval(10, 6, 3.2, 5.4, ink)
    oval(23, 5, 2.6, 5, ink)
    stroke('M9 16 Q17 20 25 13', ink, 2.7)
    stroke('M30 -24 l3 -7 3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 Z', '#ffe84d', 1.5)
  } else if (mood === 'super_saiyan') {
    stroke('M1 -4 L14 3 M29 -5 L20 3', ink, 3.5)
    oval(10, 6.5, 3.6, 5, '#4ef5ff', 0, ink, 1.4)
    oval(23, 5.5, 3.1, 4.6, '#4ef5ff', 0, ink, 1.4)
    fill('M7 14 L25 13 L24 21 L8 21 Z', 'white', ink, 2)
    stroke('M12 14 v7 M17 14 v7 M21 14 v7', ink, 1.3)
    stroke('M-24 -32 l8 -12 M22 -32 l8 -12 M0 -36 l0 -14', '#ffe94f', 2.8)
  } else if (mood === 'side_eye') {
    // Hilarious skeptical sideways glare when aiming backward/downward
    stroke('M2 -1 h12 M19 -4 Q24 -8 29 -2', ink, 2.8)
    oval(10, 6.5, 4.8, 4.5, 'white', 0, ink, 1.8)
    oval(7.8, 6.5, 2.2, 2.8, ink)
    oval(23, 5.5, 4.2, 4.2, 'white', 0, ink, 1.8)
    oval(21, 5.5, 2, 2.5, ink)
    stroke('M9 17 L20 15.5', ink, 2.8)
  } else if (mood === 'deadpan') {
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
    fill('M-14 -8 q-5 9 0 13 q5 -4 0 -13Z', '#78ecff', '#1b7a9e', 1.3)
  } else if (mood === 'shivering') {
    oval(2, 11, 14, 9, radial(2, 11, 0, 2, 11, 14, '#70cfff75', '#70cfff00'))
    stroke('M3 1 L13 4 M28 0 L20 4', ink, 2.4)
    oval(10, 7, 3, 5, ink)
    oval(23, 6, 2.5, 4.5, ink)
    const jit = Math.sin(t * 42) * 1.1
    fill(`M8 ${16 + jit} L24 ${15 + jit} L23 ${21 + jit} L9 ${21 + jit} Z`, 'white', ink, 1.8)
    stroke(`M13 ${16 + jit} v5 M18 ${16 + jit} v5`, ink, 1.2)
    const puff = (t * 2) % 1
    oval(34 + puff * 16, 17 - puff * 6, 4 + puff * 7, 3 + puff * 5, `rgba(225,248,255,${0.58 * (1 - puff)})`)
  } else if (mood === 'sweating') {
    oval(4, 13, 15, 10, radial(4, 13, 0, 4, 13, 15, '#ff774475', '#ff774400'))
    stroke('M2 0 L13 3 M28 -1 L20 3', ink, 2.5)
    oval(10, 7, 3.2, 5.2, ink)
    oval(23, 6, 2.5, 4.8, ink)
    fill('M10 15 Q16 23 23 15 Q16 14 10 15Z', ink)
    oval(16.5, 20, 3.4, 2.5, '#ff736a')
    const sy = -12 + ((t * 14) % 24)
    fill(`M-15 ${sy} q-3.5 6 0 9 q3.5 -3 0 -9Z`, '#7aeaff', '#1f7f9e', 1)
  } else if (mood === 'squinting') {
    stroke('M3 2 L13 6 L3 10 M27 1 L19 5 L27 9', ink, 3)
    fill('M8 16 L24 15 L23 20 L9 20 Z', 'white', ink, 1.8)
    stroke('M13 15 v5 M18 15 v5', ink, 1.1)
  } else if (mood === 'peering') {
    stroke('M2 -3 Q8 -8 14 -2 M19 -1 Q24 1 28 -2', ink, 2.4)
    oval(10, 6, 3.6, 2.4, ink)
    oval(23, 5, 3, 2.2, ink)
    stroke('M11 18 Q16 16 22 18', ink, 2.3)
  } else if (mood === 'drinking') {
    // Happy gulping eyes & open mouth tilted toward bottle
    stroke('M4 7 Q9 2 14 7 M20 6 Q24 2 28 6', ink, 2.6)
    oval(17, 17, 4.6, 5.2, ink)
    oval(17, 19.2, 2.8, 2.2, '#4cc9ff')
  } else if (mood === 'strained') {
    stroke('M2 -1 L14 3 M28 -2 L20 2', ink, 3)
    stroke('M4 6 L13 7 M20 6 L27 5', ink, 2.8)
    fill('M8 15 L24 14 L23 20 L9 21 Z', 'white', ink, 1.8)
    fill('M-13 -10 q-3 6 0 9 q3 -3 0 -9Z', '#78ecff', '#1b7a9e', 1)
  } else if (evoId === 'rookie') {
    // Iconic deadpan unimpressed face for Lv.1 cartoon rookie
    if (p.blink) {
      stroke('M6 6 L13 6 M20 5 L27 5', ink, 2.4)
    } else {
      oval(9.5, 5.5, 2.3, 2.1, ink)
      oval(23, 4.8, 2.1, 1.9, ink)
      stroke('M5.5 3.4 L13.5 3.6 M19.5 2.8 L26.8 3', ink, 1.8)
    }
    if (p.firing) {
      oval(16.5, 16, 4.2, 3.2, ink)
      oval(16.5, 17.5, 2.1, 1.3, '#ff7a64')
    } else {
      stroke('M11 16.5 Q13.5 13.5 16.5 15.5 Q19.5 13.5 22 16.2', ink, 2.6)
    }
  } else {
    // SERIOUS STOIC AIMING FACE (no smiling curve)
    if (p.blink) {
      stroke('M4 7 L14 7 M21 6 L28 6', ink, 2.7)
    } else {
      oval(10.4, 6.2, 3.3, 5.8, '#0a101b', -0.1)
      oval(23.8, 5, 2.4, 5, '#0a101b', -0.05)
      oval(11.3, 4.1, 0.9, 1.1, '#fff')
      oval(24.4, 3.3, 0.72, 0.9, '#fff')
    }
    // Sharp determined brows angled inward
    stroke('M1 -3 L14 2 M28 -4 L20 1', ink, 3.2)
    // Bold serious flat mouth line (slightly clenched when firing)
    if (p.firing) {
      fill('M9 14.5 L23 14 L22.5 18.5 L9.5 18.8 Z', 'white', ink, 1.8)
      stroke('M9.5 16.4 L22.5 16.2', ink, 1.1)
    } else {
      stroke('M8 16.2 L22 15.6', ink, 3.6)
    }
  }
  c.restore()
}

// Cleaning phase: a wooden mop held out in front that swishes while a pass is running, shedding bubbles.
function mopProp(b, p, t) {
  const { c, fill, stroke, oval } = b
  const [gx, gy] = p.grip
  const active = p.mop.progress >= 0.34 && p.mop.progress <= 0.66
  c.save()
  c.translate(gx, gy)
  c.rotate(0.95 + (active ? p.mop.swing * 0.42 : 0.04 * Math.sin(t * 2)))
  stroke('M0 0 L58 0', '#2a1a0a', 5)
  stroke('M0 0 L58 0', '#b57a3c', 3.2)
  fill('M52 -7 L74 -9 L78 0 L74 9 L52 7 Z', '#5a6b7a', '#1c2630', 1.4)
  for (let i = 0; i < 6; i++) stroke(`M${56 + i * 4} ${-8 + (i % 2)} l2 ${14 - (i % 2)}`, '#b8c9d6', 1.6)
  c.restore()
  if (active) {
    for (let i = 0; i < 5; i++) {
      const k = (t * 1.6 + i * 0.21) % 1
      const bx = gx + 42 + i * 9 + Math.sin(t * 9 + i) * 4,
        by = gy + 54 - k * 34
      oval(bx, by, 3 + (i % 3), 3 + (i % 3), 'rgba(210,245,255,' + (0.7 * (1 - k)).toFixed(2) + ')', 0, '#ffffffaa', 0.9)
    }
  }
}

const BRAWLER_APPEARANCE = Object.freeze({ id: 'brawler', bulk: 1 })
export function runnerAppearance(evolution) {
  return !evolution || evolution.id === 'rookie' || evolution.id === 'brawler'
    ? BRAWLER_APPEARANCE
    : evolution
}

export function runner(b, pose, t) {
  const p = { ...pose, appearance: runnerAppearance(pose.evolution) }
  const { c, fill, stroke, oval, linear, radial } = b
  const evoId = p.appearance?.id || 'rookie'
  const bulk = p.appearance?.bulk || 0.86
  const pal = getPal(p)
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

  // Evolution aura & signature back gear (cape, katana, thunder-drums, giant club)
  if (pal.aura) {
    const pulse = 1 + Math.sin(t * 4.2) * 0.08
    const ax = hip[0] - 8,
      ay = hip[1] - 32
    oval(
      ax,
      ay,
      (evoId === 'prehistoric' ? 62 : 48) * pulse,
      (evoId === 'prehistoric' ? 92 : 78) * pulse,
      radial(ax, ay, 6, ax, ay, (evoId === 'prehistoric' ? 92 : 76) * pulse, pal.aura, '#00000000'),
    )
  }

  const [sx, sy] = shoulders,
    [hx, hy] = hip

  if (evoId === 'ninja') {
    // Katana sword strapped diagonally across back
    c.save()
    c.translate(sx - 6, sy + 14)
    c.rotate(-0.92)
    b.box(-46, -3.5, 58, 7, 2, linear(-46, 0, 12, 0, '#1d142b', '#4d3a69', '#1a1126'), '#08050d', 1.4)
    b.box(10, -8, 4, 16, 1.5, '#4ef3ff', '#0a3340', 1)
    b.box(14, -3.2, 22, 6.4, 2, linear(14, 0, 36, 0, '#5a22d4', '#1d0d40'), '#090414', 1.2)
    c.restore()
  } else if (evoId === 'paladin') {
    // Flowing royal blue knight cape fluttering in wind behind torso
    const wave = Math.sin(t * 3.8 + p.wind) * 8
    fill(
      `M${sx - 6} ${sy - 4} Q${sx - 44} ${sy + 26 + wave * 0.5} ${hx - 54} ${hy + 54 + wave} L${hx - 14} ${hy + 44 + wave * 0.4} Q${hx - 10} ${hy + 12} ${sx + 4} ${sy + 6} Z`,
      linear(hx - 54, sy, sx + 4, hy + 50, '#2a7dff', '#1348a8', '#0a2559'),
      '#081a3d',
      1.8,
    )
    stroke(`M${sx - 10} ${sy + 4} Q${sx - 34} ${sy + 28} ${hx - 40} ${hy + 48 + wave * 0.7}`, '#7bb4ff88', 2)
  } else if (evoId === 'warlord') {
    // Floating Raijin thunder-drum ring + crackling lightning arcs behind shoulders
    c.save()
    c.translate(sx - 10, sy - 6)
    oval(0, 0, 44, 44, null, 0, '#4855fa88', 3.5)
    for (let i = 0; i < 6; i++) {
      const a = t * 0.6 + (i * Math.PI * 2) / 6
      const dx = Math.cos(a) * 44,
        dy = Math.sin(a) * 44
      oval(dx, dy, 8, 8, radial(dx - 2, dy - 2, 0, dx, dy, 8, '#fff29c', '#d9a41a', '#573c05'), 0, '#14144d', 1.4)
    }
    c.restore()
    if (Math.sin(t * 20) > -0.3) {
      stroke(
        `M${sx - 34} ${sy - 26} l12 16 l-9 7 l14 20 M${sx + 26} ${sy - 14} l-9 15 l8 6 l-10 18`,
        '#7ef0ff',
        2.5,
      )
    }
  } else if (evoId === 'prehistoric') {
    // Giant spiked prehistoric stone/wood club strapped across back
    c.save()
    c.translate(sx - 8, sy + 12)
    c.rotate(-0.88)
    fill(
      'M-46 -4 L18 -14 Q36 -14 38 0 Q36 14 18 14 L-46 5 Z',
      linear(-46, 0, 38, 0, '#593616', '#8c5a2b', '#4d2d11'),
      '#241306',
      2,
    )
    // Bone/stone spikes on club head
    for (const [spX, spY, dir] of [
      [12, -13, -1],
      [24, -14, -1],
      [18, 13, 1],
      [30, 11, 1],
    ]) {
      fill(`M${spX - 4} ${spY} L${spX + 4} ${spY} L${spX} ${spY + dir * 10} Z`, '#f2ead2', '#382108', 1.1)
    }
    c.restore()
  }

  const legScale = evoId === 'rookie' ? 0.56 : bulk
  const armScale = evoId === 'rookie' ? 0.62 : bulk

  limb(b, hip, frontKnee, 6.75 * legScale, true)
  limb(b, frontKnee, frontFoot, 6.4 * legScale, true)
  shoe(b, frontFoot, true, pal, evoId)
  limb(b, farShoulder, farElbow, 5.6 * armScale, true)
  limb(b, farElbow, farHand, 5.35 * armScale, true)
  glove(b, farHand, true)
  limb(b, hip, backKnee, 7.35 * legScale)
  limb(b, backKnee, backFoot, 6.7 * legScale)
  shoe(b, backFoot, false, pal, evoId)

  // Bend through the spine instead of skewing the figure.
  if (evoId === 'rookie') {
    // Plump buttoned red capsule cardigan torso aligned along spine
    c.save()
    c.translate((sx + hx) * 0.5, (sy + hy) * 0.5)
    c.rotate(Math.atan2(-(hx - sx), hy - sy))
    b.box(
      -20,
      -34,
      40,
      68,
      20,
      linear(-20, -10, 20, 14, '#ff684f', '#e03522', '#9c1b10'),
      ink,
      2.4,
    )
    // Soft warm key highlight along front left edge + subtle collar rim
    stroke('M-11 -22 Q-14 0 -10 21', '#ffb09e66', 3.2)
    stroke('M-11 -32 Q0 -26 11 -32', '#6e110a', 2)
    // Vertical cardigan buttons down the front
    for (const by of [-18, -6, 6, 18]) {
      oval(6, by, 2.1, 2.1, '#6b130a')
      oval(5.3, by - 0.7, 0.8, 0.8, '#ff9b85aa')
    }
    c.restore()
  } else {
    const torso = `M${sx} ${sy} Q${sx + 0.4 * (hx - sx) - 5} ${sy + 0.53 * (hy - sy)} ${hx} ${hy}`
    stroke(torso, ink, 20 * bulk)
    const torsoMat =
      evoId === 'prehistoric'
        ? linear(sx - 10, sy + 1, sx + 10, sy - 4, '#c78c56', '#9e6839', '#6e4522', '#422811')
        : linear(sx - 10, sy + 1, sx + 10, sy - 4, '#716055', '#333840', '#171c24', '#0b111a')
    stroke(torso, torsoMat, 17 * bulk)
    oval(hx, hy, 9.5 * bulk, 9.4 * bulk, evoId === 'prehistoric' ? '#7a4d24' : '#161b23')
  }

  // Full character torso costumes
  if (evoId === 'brawler') {
    // Crisp white & emerald Karate Gi + tied black martial arts belt
    fill(
      `M${sx - 13} ${sy - 2} L${sx + 12} ${sy - 2} L${hx + 14} ${hy + 12} L${hx - 14} ${hy + 12} Z`,
      linear(sx - 14, sy, sx + 14, hy, '#ffffff', '#e6f5ee', '#b2d4c5'),
      '#0b3d2b',
      1.6,
    )
    stroke(`M${sx - 10} ${sy - 1} L${hx + 5} ${hy - 4}`, '#139e66', 4.5)
    b.box(hx - 14, hy - 5, 28, 7, 2, '#141a21', '#080b0f', 1.2)
    stroke(`M${hx + 2} ${hy + 1} l6 16 M${hx - 2} ${hy + 1} l-6 14`, '#141a21', 4.5)
  } else if (evoId === 'ninja') {
    // Shinobi vest + cyan kunai harness straps
    fill(
      `M${sx - 13} ${sy - 2} L${sx + 12} ${sy - 2} L${hx + 13} ${hy + 8} L${hx - 13} ${hy + 8} Z`,
      linear(sx - 13, sy, sx + 13, hy, '#4a2591', '#26124d', '#14082b'),
      '#090414',
      1.5,
    )
    stroke(`M${sx - 10} ${sy + 2} L${hx + 10} ${hy - 2} M${sx + 8} ${sy + 2} L${hx - 10} ${hy - 2}`, '#42f2ff', 2.4)
  } else if (evoId === 'paladin') {
    // Polished steel & gold breastplate + winged shoulder pauldron
    fill(
      `M${sx - 16} ${sy - 4} L${sx + 14} ${sy - 4} L${hx + 15} ${hy + 6} L${hx} ${hy + 14} L${hx - 16} ${hy + 6} Z`,
      linear(sx - 16, sy - 4, sx + 14, hy + 12, '#e6f0f5', '#9ab2bf', '#546b78'),
      '#30404a',
      1.8,
    )
    stroke(`M${sx - 12} ${sy + 4} L${hx + 10} ${hy - 2}`, '#f2c12e', 5)
    oval(sx - 2, sy + 1, 14, 10, linear(sx - 16, sy - 9, sx + 12, sy + 11, '#fff2ad', '#d9a41a', '#6e4c04'), -0.3, '#4f3504', 1.6)
  } else if (evoId === 'warlord') {
    // Armored spiked chestplate + glowing cyan plasma core
    fill(
      `M${sx - 17} ${sy - 4} L${sx + 16} ${sy - 4} L${hx + 16} ${hy + 8} L${hx - 17} ${hy + 8} Z`,
      linear(sx - 17, sy, sx + 16, hy, '#4e5fff', '#222b85', '#101442'),
      '#ffe87a',
      1.6,
    )
    oval((sx + hx) * 0.5, (sy + hy) * 0.5, 7, 7, radial((sx + hx) * 0.5, (sy + hy) * 0.5, 0, (sx + hx) * 0.5, (sy + hy) * 0.5, 7, '#fff', '#4ef5ff', '#165a9e'), 0, '#ffe87a', 1.4)
    fill(
      `M${sx - 16} ${sy - 2} L${sx - 28} ${sy - 16} L${sx - 8} ${sy - 8} L${sx + 10} ${sy - 12} L${sx + 12} ${sy + 8} L${sx - 14} ${sy + 10} Z`,
      linear(sx - 20, sy - 14, sx + 12, sy + 10, '#5a6bff', '#232c8c', '#0e1340'),
      '#ffe87a',
      1.4,
    )
  } else if (evoId === 'prehistoric') {
    // Full leopard-spotted fur tunic + bone & fang necklace
    fill(
      `M${sx - 20} ${sy - 5} Q${sx} ${sy - 14} ${sx + 15} ${sy + 4} L${hx + 19} ${hy + 14} Q${hx} ${hy + 25} ${hx - 20} ${hy + 10} Z`,
      linear(sx - 18, sy - 5, hx + 19, hy + 18, '#e6a84c', '#bd7a28', '#73420e'),
      '#382108',
      2,
    )
    for (const [ox, oy, rx, ry] of [
      [-9, 12, 3.6, 2.6],
      [5, 22, 4.2, 2.8],
      [-6, 36, 3.8, 2.7],
      [8, 48, 3.4, 2.5],
      [-10, 56, 3.2, 2.2],
    ]) {
      oval(sx + ox, sy + oy, rx, ry, '#3b2109')
    }
    stroke(`M${hx - 20} ${hy + 10} l6 9 l7 -7 l7 9 l6 -7 l7 8 l5 -8`, '#4f2c0b', 2.2)
    // Ivory bone & fang necklace across collarbone
    stroke(`M${sx - 10} ${sy + 4} Q${sx} ${sy + 14} ${sx + 12} ${sy + 4}`, '#382108', 1.8)
    for (const nx of [-7, -2, 3, 8]) {
      fill(`M${sx + nx - 2} ${sy + 9} L${sx + nx + 2} ${sy + 9} L${sx + nx} ${sy + 17} Z`, '#fff7db', '#382108', 0.9)
    }
  }

  limb(b, shoulders, p.head, 6.4 * (evoId === 'rookie' ? 0.62 : Math.min(1.22, bulk)))
  limb(b, shoulders, elbow, 6.15 * armScale)
  limb(b, elbow, grip, 5.85 * armScale)
  if (evoId !== 'rookie') {
    const [ex, ey] = elbow,
      [gx, gy] = grip
    c.save()
    c.translate(gx + (ex - gx) * 0.31, gy + (ey - gy) * 0.31)
    c.rotate(Math.atan2(gy - ey, gx - ex))
    fill('M-3 -6 L3 -6 L3 6 L-3 6Z', linear(0, -6, 0, 6, ...pal.wrist))
    if (evoId === 'prehistoric') {
      // Ivory bone spike guard
      fill('M-1 -6 L1 -13 L3 -6 Z', '#fff7db', '#382108', 1)
    }
    c.restore()
  }
  glove(b, grip, false)
  if (p.mop) mopProp(b, p, t)
  head(b, p, t)
  if (p.drinking > 0.08) {
    // Character-specific signature drink vessel lifted toward mouth.
    const d = p.drinkInfo || { vessel: 'bottle', color: '#29b6f6', accent: '#9ee8ff' }
    c.save()
    c.translate(p.farHand[0], p.farHand[1])
    c.rotate(-0.82 - p.drinking * 0.52)
    if (d.vessel === 'sports') {
      // Electrolyte squeeze sports bottle (emerald/lime)
      b.box(-8, -28, 16, 26, 5, '#e8fff5', '#0b4a32', 1.4)
      b.box(-6.5, -18, 13, 14, 2.5, linear(-6, -18, 6, -4, '#4ff2ae', '#0e9e64'))
      b.box(-4.5, -32, 9, 5, 1.5, '#0b5e3c', '#07301f', 1.2)
      b.box(-1.8, -36, 3.6, 4.5, 1, '#a3ffe0', '#07301f', 1)
    } else if (d.vessel === 'gourd') {
      // Jade matcha shinobi bamboo gourd
      oval(0, -10, 9.5, 9.5, radial(-2, -13, 0, 0, -10, 10, '#a880ff', '#5a22d4', '#1d0b45'), 0, '#120729', 1.4)
      oval(0, -22, 6, 6.2, radial(-1, -24, 0, 0, -22, 6.5, '#b694ff', '#6a2eeb', '#240f54'), 0, '#120729', 1.3)
      b.box(-6, -17, 12, 3, 1, '#4ef3ff', '#0a3340', 1)
    } else if (d.vessel === 'chalice') {
      // Royal golden goblet chalice
      b.box(-3, -12, 6, 10, 1.5, linear(-3, 0, 3, 0, '#fff2ad', '#c99010', '#5e4004'), '#3d2802', 1.2)
      b.box(-8, -4, 16, 4, 2, '#d9a41a', '#3d2802', 1.2)
      fill('M-9 -28 L9 -28 L7 -12 Q0 -8 -7 -12 Z', linear(-9, -28, 9, -12, '#fff7bf', '#f5b822', '#8c6007'), '#3d2802', 1.4)
      stroke('M-6 -24 H6', '#ffffffcc', 1.8)
    } else if (d.vessel === 'can') {
      // Thunder plasma energy volt can
      b.box(-7.5, -28, 15, 26, 3, linear(-7.5, 0, 7.5, 0, '#5a6bff', '#1e267a', '#0c0f38'), '#ffe875', 1.5)
      fill('M-1 -23 L3 -23 L0 -15 L4 -15 L-3 -6 L-1 -13 L-4 -13 Z', '#ffe859', '#0e1138', 0.8)
    } else if (d.vessel === 'horn') {
      // Curved primal mammoth bone drinking horn
      fill(
        'M-6 -4 Q-16 -18 -2 -32 L10 -24 Q0 -14 4 -2 Z',
        linear(-14, -32, 10, -2, '#fff8e0', '#d9a043', '#6b4312'),
        '#382108',
        1.5,
      )
      b.box(-2, -31, 13, 4.5, 2, '#5c3812', '#261404', 1.1)
    } else {
      // Classic mineral water bottle
      b.box(-7, -26, 14, 24, 4, '#d6f7ff', '#0b4a6e', 1.4)
      b.box(-5.5, -16, 11, 13, 2.5, linear(-6, -16, 6, -3, '#54d9ff', '#0c8fe8'))
      b.box(-4, -31, 8, 6, 1.5, '#0995ff', '#073c63', 1.2)
      stroke('M-2.5 -10 H2.5 M0 -12.5 V-7.5', '#ffffffdd', 1.4)
    }
    // Gulp droplets entering mouth tinted to drink color
    const d1 = (t * 16) % 8
    oval(0, -35 - d1, 2, 2.8, d.color)
    oval(-1.5, -40 - ((d1 + 4) % 8), 1.6, 2.2, d.accent)
    c.restore()
  }
}
