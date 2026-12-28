import { headgear, jacket } from './wildart.js'
// Minimalist deadpan ("no-feeling face") sticker-man renderer.
// Every evolution tier keeps a clean, recognizable silhouette in restrained matte tones —
// crisp ink lines on a matte white head, no neon auras or flashy cartoon clutter.
const ink = '#111317'

const PALETTES = {
  rookie: {
    band: ['#262a31', '#3e444f', '#2e333c', '#23272e', '#181b20'],
    bandStroke: '#111317',
    bandHi: '#7b8491',
    knot: ['#5d6572', '#2c313a', '#16191e'],
    ribbon: ['#2d323a', '#434a55', '#1d2127', '#353b45', '#16191e'],
    ribbonHi: '#ffffff30',
    shoe: ['#4a515d', '#2d323b', '#1b1f25', '#121519'],
    wrist: ['#4b525e', '#2d323a', '#181b20'],
    aura: null,
  },
  brawler: {
    band: ['#1e2228', '#343a44', '#262b33', '#1e2229', '#14171c'],
    bandStroke: '#0e1014',
    bandHi: '#8a94a3',
    knot: ['#68717e', '#2b3038', '#14171c'],
    ribbon: ['#262b33', '#3b424d', '#191d23', '#2e343e', '#14171c'],
    ribbonHi: '#ffffff2e',
    shoe: ['#4a525e', '#2a2f37', '#1a1e24', '#101216'],
    wrist: ['#505864', '#2a2f37', '#15181d'],
    aura: null,
  },
  ninja: {
    band: ['#1a1d22', '#2d333c', '#20242b', '#171a20', '#101216'],
    bandStroke: '#0a0c0f',
    bandHi: '#90a0ae',
    knot: ['#58626e', '#22272e', '#111418'],
    ribbon: ['#22272f', '#343b46', '#161a20', '#292f38', '#101317'],
    ribbonHi: '#b4c2cf44',
    shoe: ['#3b414a', '#23272e', '#15181d', '#0d0f12'],
    wrist: ['#6b7785', '#2a3038', '#13161a'],
    aura: null,
  },
  paladin: {
    band: ['#47433a', '#8c7e5d', '#6e6248', '#584e38', '#322d22'],
    bandStroke: '#221f18',
    bandHi: '#d8cfa8',
    knot: ['#c9be94', '#75684b', '#383225'],
    ribbon: ['#2a323d', '#434f5e', '#1e242c', '#36404d', '#151a20'],
    ribbonHi: '#dcd3b044',
    shoe: ['#6b6147', '#4a4230', '#2f2a1f', '#1c1912'],
    wrist: ['#b8aa7d', '#6e6246', '#332d20'],
    aura: null,
  },
  warlord: {
    band: ['#201f22', '#4a4130', '#383124', '#2b261c', '#181612'],
    bandStroke: '#12100d',
    bandHi: '#c8a955',
    knot: ['#cfb059', '#6e5c30', '#2b2414'],
    ribbon: ['#24262c', '#3b3e47', '#18191e', '#2f3139', '#111216'],
    ribbonHi: '#d4b86248',
    shoe: ['#594d32', '#383020', '#211d14', '#14120d'],
    wrist: ['#c9ab57', '#66562c', '#262011'],
    aura: null,
  },
  // The two sides of Crossing Streams.
  gold: {
    band: ['#a87400', '#ffcf33', '#e6ad14', '#b98200', '#7a5600'],
    bandStroke: '#3b2a00',
    bandHi: '#fff2b8',
    knot: ['#ffdf70', '#b98200', '#5d4300'],
    ribbon: ['#c48c06', '#ffcf33', '#a87400', '#e6ad14', '#7a5600'],
    ribbonHi: '#ffffff60',
    shoe: ['#e6ad14', '#a87400', '#6b4a00', '#3b2a00'],
    wrist: ['#ffdf70', '#c48c06', '#7a5600'],
    aura: null,
  },
  sky: {
    band: ['#0a6ea0', '#45c8ff', '#1fa4e0', '#0a78ad', '#064b70'],
    bandStroke: '#03293d',
    bandHi: '#d8f5ff',
    knot: ['#8ee0ff', '#0a78ad', '#06405e'],
    ribbon: ['#1487bd', '#45c8ff', '#0a6ea0', '#1fa4e0', '#064b70'],
    ribbonHi: '#ffffff60',
    shoe: ['#1fa4e0', '#0a6ea0', '#06405e', '#03293d'],
    wrist: ['#8ee0ff', '#1487bd', '#064b70'],
    aura: null,
  },
  prehistoric: {
    band: ['#3d3328', '#6e5c48', '#574838', '#45392c', '#2b231b'],
    bandStroke: '#1f1913',
    bandHi: '#cfc2ad',
    knot: ['#bfb19b', '#6b5944', '#2e261d'],
    ribbon: ['#4a3e30', '#695845', '#362d23', '#594b3b', '#262018'],
    ribbonHi: '#dfd3be40',
    shoe: ['#6e5c46', '#4f4232', '#362d22', '#211b15'],
    wrist: ['#d4c7b0', '#705e48', '#332a20'],
    aura: null,
  },
}

function getPal(p) {
  const id = p.appearance?.id || 'brawler'
  return PALETTES[id] || PALETTES.brawler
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
    ? linear(-r, 0, r, 0, '#2a2e35', '#1d2026', '#14171c', '#0e1014')
    : linear(
        -r,
        0,
        r,
        0,
        [0, '#464d57'],
        [0.24, '#2d323a'],
        [0.62, '#1c2026'],
        [1, '#121519'],
      )
  const path = 'M0 0 V' + len
  stroke(path, ink, r * 2 + 1.2)
  stroke(path, mat, 2 * r)
  const cap = radial(
    -r * 0.35,
    len - r * 0.35,
    0,
    0,
    len,
    r,
    far ? '#23272e' : '#323740',
    '#1c2026',
    ink,
  )
  oval(0, len, r, r, cap)
  if (!far) stroke('M' + -r * 0.72 + ' 0 v' + len * 0.65, '#ffffff1f', 0.9)
  c.restore()
}

// Scales by `k` about (x, y); at 1 the canvas is not touched.
function shrink(c, k, x = 0, y = 0, ky = k) {
  if (k === 1 && ky === 1) return
  c.translate(x, y)
  c.scale(k, ky)
  c.translate(-x, -y)
}

function shoe({ fill, stroke, c, linear }, point, back, pal, evoId, k) {
  c.save()
  c.translate(...point)
  shrink(c, k, 0, 10) // the sole stays on the floor
  if (back) c.scale(0.97, 1)
  fill('M-10 3 Q-9 -7 -6 -7 L1 -5 Q4 -12 9 -6 L13 -3 Q24 -2 23 5 Q23 9 17 10 L-8 10 Q-12 9 -10 3', ink)
  fill('M-9 4 L-8 -5 L-3 -5 L2 -3 L6 -8 Q11 -6 13 -3 Q21 -2 22 5 L6 8 Z', linear(-4, -8, 0, 7, ...pal.shoe))
  if (evoId === 'prehistoric') {
    stroke('M-6 -2 L10 3 M-2 -4 L14 0', '#cfc2ad', 1.6)
    fill('M-9 5 Q11 8 22 4 L22 7 Q19 9 13 9 L-9 9 Z', '#2b221a')
  } else {
    fill('M-9 4 Q11 7 22 3 L22 6 Q19 9 13 9 L-9 9 Z', linear(0, 4, 0, 9, '#eef0f2', '#bcc2ca'))
    stroke('M4 -4 L8 -6 M8 -1 L11 -3', '#dfe4ea88', 1.3)
  }
  if (back) fill('M-9 3 Q-9 -7 -5 -7 L2 -5 L6 -8 Q14 -3 20 -1 L22 7 L17 9 H-9 Z', '#080b0f4a')
  c.restore()
}

function glove({ c, oval, radial }, point, far, k) {
  c.save()
  c.translate(...point)
  shrink(c, k)
  oval(
    0,
    0,
    7.4,
    7,
    radial(-2, -3, 0, 0, 0, 7.6, far ? '#2d3239' : '#3d434d', '#1d2127', '#0e1014'),
    0.2,
    ink,
    1.1,
  )
  c.restore()
}

function ribbon({ c, fill, linear, stroke }, t, wind, i, pal) {
  c.save()
  const absW = Math.abs(wind)
  const rightBlow = wind > 0.22
  const freq = 5 + absW * 6
  const wave = t * freq + i * 1.3
  const flutter = 1 + absW * 1.25
  if (rightBlow) {
    // Wind blowing right (tailwind): ribbons whip smoothly up and forward-right
    c.translate(-29, -11)
    c.rotate((i === 0 ? -0.35 : -0.72) + Math.min(0.42, absW * 0.25) + Math.sin(t * (3 + absW * 2)) * 0.06)
    const m = 3.2 * flutter * Math.sin(wave)
    const end = 5.2 * flutter * Math.sin(wave - 1.8)
    const n = 28 + 6 * i + absW * 14
    const path = `M0 -3 C${n * 0.35} ${m - 5} ${n * 0.68} ${end + 2} ${n} ${end - 3} L${n - 4} ${end + 1.5} l4 4 C${n * 0.62} ${end + 8} ${n * 0.3} ${m + 3} 0 3Z`
    fill(path, linear(0, 0, n, 0, ...pal.ribbon), pal.bandStroke, 0.9)
    stroke(`M3 -2 Q${n * 0.35} ${m - 4} ${n * 0.65} ${end + 0.5}`, pal.ribbonHi, 1.1)
  } else {
    // Calm or wind blowing left (headwind): tails stream backward-left, stretching longer & faster with speed
    c.translate(-31, -8)
    c.rotate((i === 0 ? 0.1 : -0.28) - 0.12 * wind + Math.sin(t * (3 + absW * 2.5)) * (0.04 + absW * 0.05))
    const m = 3.6 * flutter * Math.sin(wave)
    const end = 6.2 * flutter * Math.sin(wave - 2) + wind * 3
    const n = -36 + 5 * i - absW * 18
    const path = `M0 -3.2 C-12 ${m - 5} ${n * 0.55} ${end + 3} ${n} ${end - 3.5} L${n + 5} ${end + 1.5} l-4 4.5 C${n * 0.5} ${end + 9} -10 ${m + 3} 0 3.2Z`
    fill(path, linear(n, 0, 0, 0, ...pal.ribbon), pal.bandStroke, 0.9)
    stroke(`M-3 -2 Q${n * 0.32} ${m - 4} ${n * 0.62} ${end + 0.5}`, pal.ribbonHi, 1.1)
  }
  c.restore()
}

function head(b, p, t) {
  const { c, oval, fill, stroke, linear, radial } = b
  const evoId = p.appearance?.id || 'brawler'
  const pal = getPal(p)
  c.save()
  c.translate(...p.head)
  c.rotate(p.nod)
  shrink(c, p.headScale)

  // Minimalist, understated tier silhouettes behind/around the head
  if (evoId === 'ninja') {
    oval(-1, -1, 35.8, 35.8, linear(-20, -34, 24, 32, '#2d323b', '#1b1f25', '#101216'), 0, ink, 1.8)
  } else if (evoId === 'paladin') {
    fill(
      'M-6 -26 C-26 -29 -36 -13 -33 8 L-24 11 C-20 -3 -13 -14 26 -18 C20 -34 -4 -37 -6 -26 Z',
      linear(-33, -34, 24, -4, '#9aa5b0', '#636d78', '#383f47'),
      '#1e2329',
      1.6,
    )
    stroke('M-16 -24 Q0 -30 16 -24', '#c9be94', 1.8)
  } else if (evoId === 'warlord') {
    // Sleek small matte-gold crest horns (no giant glowing helmet)
    fill(
      'M-18 -24 L-36 -44 L-10 -31 L0 -39 L10 -31 L36 -44 L18 -24 Z',
      linear(-32, -44, 32, -24, '#e0c56c', '#b0913d', '#6e5822'),
      '#1e1a12',
      1.4,
    )
    fill(
      'M-34 -10 Q-32 -35 0 -35 Q32 -35 34 -10 L22 -14 Q0 -25 -22 -14 Z',
      linear(-28, -35, 28, -10, '#363b42', '#1d2026', '#101216'),
      ink,
      1.6,
    )
  } else if (evoId === 'prehistoric') {
    // Simple muted dark tuft & small bone hairpin
    fill(
      'M-30 -16 L-40 -29 L-24 -28 L-28 -44 L-12 -33 L-2 -47 L8 -33 L24 -42 L20 -26 L34 -28 L26 -15 Z',
      linear(-20, -47, 20, -15, '#3b332b', '#1e1915'),
      ink,
      1.6,
    )
    stroke('M-22 -24 L-38 -36', '#e6dfd0', 3.4)
    oval(-39, -37, 2.8, 2.8, '#e6dfd0', 0, ink, 1)
  }

  ribbon(b, t, p.wind, 0, pal)
  ribbon(b, t, p.wind, 1, pal)
  oval(-31.5, -8, 5.4, 5.6, radial(-34, -10, 0, -31.5, -8, 5.6, ...pal.knot), 0, pal.bandStroke, 0.9)

  // He has no ears, except for gossip: one pops out on the visitor's side and wiggles.
  const ear = p.eavesdrop
  // Clean iconic matte-white sticker-man head with soft understated bottom-right shade
  const headFill = radial(
    -12,
    -14,
    2,
    0,
    0,
    33,
    [0, '#ffffff'],
    [0.58, '#f8f8f5'],
    [0.86, '#e2e4e8'],
    [1, '#c8cdd4'],
  )
  oval(0, 0, 32.4, 32.5, headFill, 0, ink, 2.5)
  if (ear) {
    const size = (ear.big ? 1 : 0.55) * ear.k
    c.save()
    c.translate(-30, 6)
    c.rotate(Math.sin(t * 11) * 0.16)
    c.scale(size, size)
    oval(-9, 0, 15, 21, '#f6d9cc', 0, ink, 2.5 / Math.max(0.4, size))
    stroke('M-6 -12 C-20 -14 -22 10 -8 11 C-13 4 -4 2 -9 -4', ink, 2.2 / Math.max(0.4, size))
    c.restore()
  }
  c.save()
  c.beginPath()
  c.arc(0, 0, 32.4, 0, Math.PI * 2)
  c.clip()
  // Thin understated headband strap
  fill(
    'M-35 -23 C-21 -16 11 -16 32 -23 L35 -13 C16 -6 -20 -6 -35 -12Z',
    linear(-32, 0, 33, 1, ...pal.band),
    pal.bandStroke,
    1,
  )
  stroke('M-30 -18 Q-6 -12 24 -19', pal.bandHi, 1.1)
  if (evoId === 'ninja') {
    b.box(5, -20, 15, 6.5, 2, '#9aa6b2', '#171b20', 1)
  } else if (evoId === 'paladin') {
    fill('M11 -20 L16 -23 L21 -17 L16 -12 L11 -16 Z', '#cfc399', '#383225', 1)
  } else if (evoId === 'warlord') {
    oval(15, -17, 3.6, 3.6, '#d4b55c', 0, '#262011', 1)
  } else if (evoId === 'prehistoric') {
    for (const fx of [-8, 6, 20]) {
      fill(`M${fx - 2.2} -14 L${fx + 2.2} -14 L${fx} -7 Z`, '#e6dfd0', '#2e261d', 0.9)
    }
  }
  c.restore()

  const mood = p.mood || (p.zone ? p.zone : p.firing ? 'firing' : 'focused')

  // Drunk overlay: restrained monochrome/amber orbiting dots + small ink swirl (no neon purple)
  if (p.drunk > 0) {
    const n = 2 + Math.round(p.drunk * 2)
    const spin = 2.2 + p.drunk * 2.6
    for (let i = 0; i < n; i++) {
      const a = t * spin + (i * Math.PI * 2) / n
      const sx = Math.cos(a) * (21 + p.drunk * 4),
        sy = -42 + Math.sin(a) * 4.5
      oval(sx, sy, 2.5, 2.5, i % 2 ? '#d9b44a' : '#dfe4ea', 0, ink, 0.9)
    }
  }

  // ---- Iconic minimalist deadpan / sticker-man expressions (clean crisp ink) ----
  if (p.zone) {
    // Frantic disgusted break from deadpan when hit by own stream!
    const shake = Math.sin(t * 48) * 1.4
    c.save()
    c.translate(shake, 0)
    if (p.zone === 'head') {
      // Scrunched >_< disgust + jagged mouth + sliding yellow droplets + panic ink lines
      stroke('M2 1 L12 6 L2 11 M28 0 L19 5 L28 10', ink, 2.8)
      stroke('M7 18 q3 -4 6 0 t6 0 t5 -2', ink, 2.6)
      for (const [sx, sy] of [
        [-14, 2],
        [-3, -6],
        [15, -9],
      ]) {
        const y = sy + ((t * 28 + sx + 40) % 18)
        stroke('M' + sx + ' ' + (y - 8) + 'v8', '#d9a429bb', 2)
        oval(sx, y, 1.8, 2.6, '#e6b83c', 0, '#9c7112', 0.5)
      }
      stroke('M-22 -40 l-5 -8 M-33 -32 l-8 -4 M-8 -42 l1 -9 M33 -36 l7 -7 M38 -25 l9 -2', ink, 2.2)
    } else if (p.zone === 'leg') {
      // Wide horrified eyes looking down + open disgust mouth + ink panic ticks
      for (const x of [9, 23]) {
        oval(x, 6, 4.8, 5.4, '#fff', 0, ink, 2)
        oval(x, 8.8, 1.8, 1.9, ink)
      }
      stroke('M4 -2 L13 -4 M19 -4 L27 -2', ink, 2.1)
      stroke('M9 19 q3 -4 6 0 t6 -1', ink, 2.5)
      stroke('M35 -26 l7 -9 M42 -16 l9 -3 M-38 -18 l-9 -2', ink, 2.2)
    } else {
      // Wide cringing eyes + wavy disgusted mouth + sweat drop + recoil lines
      stroke('M2 1 L12 5 L2 9 M28 1 L19 5 L28 9', ink, 2.7)
      stroke('M8 18 q3.5 -3.5 7 0 t7 0', ink, 2.6)
      fill('M-14 -7 q-3.5 6 0 9 q3.5 -3 0 -9Z', '#9cc8d8', '#3c5a66', 1)
      stroke('M-40 -14 l-9 -4 M-42 -2 l-10 1 M-37 10 l-8 6', ink, 2.2)
    }
    c.restore()
  } else if (mood === 'holding') {
    // Not breathing: eyes screwed shut, cheeks puffed, two fingers clamped on his nose.
    stroke('M-6 -4 L5 1 L-6 6 M26 -4 L15 1 L26 6', ink, 3)
    oval(-7, 16, 9, 7, '#f0a9a0', 0, ink, 1.8)
    oval(27, 16, 9, 7, '#f0a9a0', 0, ink, 1.8)
    stroke('M4 21 L16 21', ink, 3)
    oval(13, 9, 4, 8, '#f6d9cc', 0.5, ink, 1.8)
    oval(20, 11, 4, 8, '#f6d9cc', -0.3, ink, 1.8)
  } else if (mood === 'eavesdrop') {
    // Curious: wide eyes sliding toward the gossip, brows up, a small round mouth.
    oval(1, 1, 6.5, 7.5, '#fff', 0, ink, 2)
    oval(19, 1, 6.5, 7.5, '#fff', 0, ink, 2)
    oval(-2, 2, 3, 3.6, ink)
    oval(16, 2, 3, 3.6, ink)
    stroke('M-6 -9 Q0 -14 7 -11 M13 -11 Q20 -15 26 -10', ink, 2.6)
    oval(10, 19, 3.5, 4, ink)
  } else if (mood === 'ecstatic') {
    // Clean joyful ^ ^ sticker eyes + small open smile
    stroke('M5 7 Q9.5 1 14 7 M19 6 Q23.5 0 28 6', ink, 2.6)
    stroke('M10 15 Q16.5 22 23 15', ink, 2.5)
  } else if (mood === 'smug') {
    // Sleek minimalist matte-black shades + dry smirk
    fill('M2 2 H16 V9 Q9 12 2 9 Z', ink)
    fill('M18 1 H31 V8 Q24.5 11 18 8 Z', ink)
    stroke('M-16 0 L2 3 M16 3 H18', ink, 2.2)
    stroke('M6 4 L9 7 M22 3 L24 6', '#ffffff55', 1.4)
    stroke('M10 17 Q17 19 23 14.5', ink, 2.4)
  } else if (mood === 'relieved') {
    // Calm sigh: peaceful flat curves + tiny content smile
    stroke('M5 7 Q9.5 11 14 7 M19 6 Q23.5 10 28 6', ink, 2.3)
    stroke('M11 17 Q16.5 19.5 22 16.5', ink, 2.2)
    const puf = (t * 1.6) % 1
    oval(33 + puf * 10, 17 - puf * 4, 3 + puf * 3, 2.2 + puf * 2, `rgba(210,220,230,${0.45 * (1 - puf)})`)
  } else if (mood === 'wink') {
    // Dry sticker wink
    oval(9.5, 6, 2.5, 2.5, ink)
    stroke('M19 5 Q23.5 2 28 6', ink, 2.5)
    stroke('M10 16.5 Q17 20 23 15', ink, 2.3)
  } else if (mood === 'champion') {
    // Unbothered deadpan eyes + tiny crisp minimalist crown
    oval(9.5, 6, 2.4, 2.4, ink)
    oval(23, 5.5, 2.3, 2.3, ink)
    stroke('M10 16.5 H22', ink, 2.3)
    fill('M-12 -33 L-14 -45 L-5 -39 L0 -48 L5 -39 L14 -45 L12 -33 Z', '#d9b44a', ink, 1.5)
  } else if (mood === 'evil_grin') {
    // Half-lidded deadpan plotting smirk
    stroke('M4 2 L14 5 M28 1 L19 5', ink, 2.6)
    oval(9.5, 7, 2.2, 2.2, ink)
    oval(23, 6.5, 2.1, 2.1, ink)
    stroke('M8 17 Q18 19 25 13', ink, 2.5)
  } else if (mood === 'heart_eyes') {
    // Understated deadpan tiny blush ticks + soft subtle smile
    oval(9.5, 6, 2.4, 2.4, ink)
    oval(23, 5.5, 2.3, 2.3, ink)
    stroke('M2 12 L4 10 M5 12.5 L7 10.5 M26 11 L28 9 M29 11.5 L31 9.5', '#8c96a2', 1.4)
    stroke('M11 16.5 Q16.5 20.5 22 16', ink, 2.3)
  } else if (mood === 'money_eyes') {
    // Subtle raised brow + confident deadpan smirk
    stroke('M5 2 H14 M19 0 Q23.5 -3 28 1', ink, 2.3)
    oval(9.5, 6.5, 2.3, 2.3, ink)
    oval(23, 6, 2.2, 2.2, ink)
    stroke('M10 16.5 Q17 18.5 23 14.5', ink, 2.4)
  } else if (mood === 'boss') {
    // Minimalist wire monocle + deadpan line + tiny mustache
    oval(9.5, 6.5, 2.3, 2.3, ink)
    oval(23, 6, 2.2, 2.2, ink)
    oval(9.5, 6.5, 6.8, 6.8, null, 0, '#c8a955', 1.8)
    stroke('M3 9 Q-3 18 -9 22', '#c8a955', 1.2)
    fill('M16 14 Q10 12 6 16 Q11 17 16 15.5 Q21 17 26 16 Q22 12 16 14 Z', ink)
  } else if (mood === 'zen') {
    // Peaceful deadpan closed eyes + clean thin ink halo
    stroke('M5 6.5 H14 M19 6 H28', ink, 2.2)
    stroke('M12 16.5 H21', ink, 2.2)
    oval(0, -40, 17, 4.2, null, 0, '#d9b44a', 2.2)
  } else if (mood === 'sad') {
    // Minimalist mop / sad sticker face: flat brows, dots, small frown, single tear
    stroke('M4 2 L13 -1 M19 -1 L28 2', ink, 2.1)
    oval(9.5, 7, 2.2, 2.2, ink)
    oval(23, 6.5, 2.1, 2.1, ink)
    stroke('M10 19 Q16 14.5 22 18.5', ink, 2.3)
    const tear = (t * 8) % 6
    fill(`M7 ${11 + tear} q-2.2 4 0 5.5 q2.2 -1.5 0 -5.5Z`, '#8ec2d4', '#385461', 0.8)
  } else if (mood === 'drunk') {
    // Clean ink spiral eyes + wavy flat mouth
    for (const [dx, dy] of [
      [9.5, 6],
      [23, 5.5],
    ]) {
      stroke(`M${dx} ${dy} m-1 0 a1 1 0 1 0 2 0 a2.4 2.4 0 1 0 -4.8 0 a4 4 0 1 0 8 0`, ink, 1.6)
    }
    stroke(`M9 17 q3.2 ${3 + Math.sin(t * 3)} 6.5 0 t6.5 0`, ink, 2.3)
  } else if (mood === 'crying') {
    // Classic iconic T_T minimalist crying sticker
    stroke('M4 5 H14 M9 5 V21', '#7eaec2', 3.4)
    stroke('M19 4.5 H28 M23.5 4.5 V20.5', '#7eaec2', 3.4)
    stroke('M4 5 H14 M19 4.5 H28', ink, 2.5)
    stroke('M10 19.5 Q16 15.5 22 19', ink, 2.3)
  } else if (mood === 'angry') {
    // Deadpan glare + single crisp ink anger vein mark
    stroke('M4 2 L14 6 M28 1 L19 6', ink, 2.6)
    oval(9.5, 8, 2.2, 2.2, ink)
    oval(23, 7.5, 2.1, 2.1, ink)
    stroke('M10 18 H22', ink, 2.5)
    stroke('M-16 -22 q3 3 0 6 M-10 -22 q-3 3 0 6 M-16 -17 q3 -3 6 0', '#b83c3c', 2)
  } else if (mood === 'dizzy') {
    // Clean @_@ ink spiral eyes + flat wobble line
    for (const [dx, dy] of [
      [9.5, 6],
      [23, 5.5],
    ]) {
      stroke(`M${dx} ${dy} m-1 0 a1 1 0 1 0 2 0 a2.4 2.4 0 1 0 -4.8 0 a4 4 0 1 0 8 0`, ink, 1.6)
    }
    stroke('M9 17.5 q3 -2.5 6 0 t7 -0.5', ink, 2.3)
  } else if (mood === 'soul_out') {
    // Blank hollow circles + tiny monochrome ghost outline drifting up
    oval(9.5, 6, 3.6, 3.8, '#fff', 0, ink, 1.9)
    oval(23, 5.5, 3.2, 3.5, '#fff', 0, ink, 1.9)
    oval(16, 17, 3.4, 4.2, ink)
    const rise = (t * 12) % 9
    stroke(
      `M22 ${4 - rise} Q28 ${-12 - rise} 34 ${-2 - rise} Q37 ${-16 - rise} 28 ${-22 - rise} Q19 ${-22 - rise} 22 ${-10 - rise}`,
      'rgba(120,132,145,0.65)',
      1.6,
    )
  } else if (mood === 'clown') {
    // Deadpan (-_-) with a minimalist paper cone hat (no garish red nose)
    stroke('M5 6.5 H14 M19 6 H28', ink, 2.4)
    stroke('M10 16.5 H22', ink, 2.3)
    fill('M-14 -30 L0 -54 L14 -30 Z', '#e8e9ec', ink, 1.6)
    stroke('M-7 -42 H7 M-10 -36 H10', '#8c96a2', 1.2)
  } else if (mood === 'frozen_statue') {
    // Stone-pale desaturated tint + hairline crack + deadpan face
    oval(0, 0, 31.8, 31.8, 'rgba(130,138,148,0.28)')
    stroke('M-9 -12 l5 8 l-3 7 M17 -13 l-3 6 l4 5', '#4b525c', 1.5)
    stroke('M5 6.5 H14 M19 6 H28', ink, 2.3)
    stroke('M10 17 H22', ink, 2.3)
  } else if (mood === 'rage_fire') {
    // Manga deadpan gloom crosshatch + clenched flat teeth (no orange flames)
    stroke('M-14 -14 v14 M-7 -15 v16 M0 -15 v16 M7 -14 v15 M14 -13 v13', '#20242a70', 1.8)
    stroke('M3 1 L14 5 M28 0 L19 5', ink, 2.8)
    oval(9.5, 8, 2.3, 2.3, ink)
    oval(23, 7.5, 2.2, 2.2, ink)
    fill('M9 15 L23 14.5 L22.5 19.5 L9.5 19.8 Z', '#fff', ink, 1.8)
    stroke('M13.5 15 v4.5 M18 14.8 v4.5', ink, 1.1)
  } else if (mood === 'sniper') {
    // Minimalist tactical reticle over one dot eye
    oval(9.5, 6, 2.3, 2.3, ink)
    oval(23, 5.5, 6.2, 6.2, '#5ec9a820', 0, '#5ec9a8', 1.8)
    stroke('M23 -2.5 V13.5 M15 5.5 H31', '#5ec9a8', 1.2)
    oval(23, 5.5, 1.5, 1.5, ink)
    stroke('M10 16.5 H22', ink, 2.3)
  } else if (mood === 'genius') {
    // Subtle raised brow + clean deadpan dot eyes
    stroke('M5 1.5 Q9.5 -2 14 2 M20 2.5 H27', ink, 2.1)
    oval(9.5, 6.5, 2.3, 2.3, ink)
    oval(23, 6, 2.2, 2.2, ink)
    stroke('M10 17 Q16.5 19 22 15.5', ink, 2.2)
  } else if (mood === 'super_saiyan') {
    // Iconic intense wide deadpan stare (⊙_⊙) + minimal ink focus ticks
    for (const [ex, ey] of [
      [9.5, 6],
      [23, 5.5],
    ]) {
      oval(ex, ey, 4.4, 4.6, '#fff', 0, ink, 1.9)
      oval(ex, ey, 1.4, 1.4, ink)
    }
    stroke('M10 16.5 H22', ink, 2.4)
    stroke('M-24 -30 l6 -9 M20 -30 l6 -9', ink, 2)
  } else if (mood === 'side_eye') {
    // Dry skeptical sideways glance
    stroke('M4 2 H14 M19 1.5 H28', ink, 2.2)
    oval(7.6, 6.5, 2.3, 2.3, ink)
    oval(21.2, 6, 2.2, 2.2, ink)
    stroke('M10 16.5 L20 15.5', ink, 2.3)
  } else if (mood === 'deadpan') {
    // Ultimate "no-feeling face": forehead gloom lines + flat eyes + straight mouth
    stroke('M-11 -13 v12 M-4 -14 v14 M3 -14 v14 M10 -13 v12', '#3a424c66', 1.8)
    stroke('M4 6.5 H14 M19 6 H28', ink, 2.5)
    stroke('M10 17.5 H22', ink, 2.3)
  } else if (mood === 'shocked') {
    // Wide blank circle eyes + tiny dot pupils + small O mouth
    for (const x of [9.5, 23]) {
      oval(x, 6, 4.6, 5.2, '#fff', 0, ink, 1.9)
      oval(x + 0.6, 6, 1.4, 1.4, ink)
    }
    oval(16, 17.5, 3.6, 4.4, ink)
  } else if (mood === 'embarrassed') {
    // Awkward ._. side glance + single sweat drop
    oval(7.5, 7, 2.1, 2.1, ink)
    oval(20.5, 6.5, 2, 2, ink)
    stroke('M10 17 H21', ink, 2.1)
    fill('M-14 -7 q-3.5 6 0 9 q3.5 -3 0 -9Z', '#9cc8d8', '#3c5a66', 1)
  } else if (mood === 'nervous') {
    // Scared stiff: raised inner brows, darting pupils, wobbly mouth and a cold sweat.
    const dart = Math.sin(t * 2.3) > 0 ? -1.4 : 1.2
    stroke('M3 0 L13 -4 M19 -4.5 L29 -0.5', ink, 2.1)
    for (const x of [9.5, 23]) {
      oval(x, 6.5, 4.2, 4.6, '#fff', 0, ink, 1.8)
      oval(x + dart, 7, 1.6, 1.6, ink)
    }
    stroke('M9 18 q2.6 -2.8 5.2 0 t5.2 0 t4.6 -0.6', ink, 2.2)
    const sy = -12 + ((t * 9) % 18)
    fill(`M-16 ${sy} q-4 6.5 0 9.5 q4 -3 0 -9.5Z`, '#9cc8d8', '#3c5a66', 1)
  } else if (mood === 'shivering') {
    oval(9.5, 6.5, 2.2, 2.2, ink)
    oval(23, 6, 2.1, 2.1, ink)
    const jit = Math.sin(t * 42) * 0.9
    stroke(`M9 ${16.5 + jit} H22`, ink, 2.3)
    const puff = (t * 2) % 1
    oval(33 + puff * 12, 17 - puff * 5, 3 + puff * 5, 2.2 + puff * 3.5, `rgba(220,235,245,${0.48 * (1 - puff)})`)
  } else if (mood === 'sweating') {
    oval(9.5, 6.5, 2.2, 2.2, ink)
    oval(23, 6, 2.1, 2.1, ink)
    stroke('M10 16.5 H22', ink, 2.3)
    const sy = -10 + ((t * 13) % 22)
    fill(`M-15 ${sy} q-3 5.5 0 8 q3 -2.5 0 -8Z`, '#9cc8d8', '#3c5a66', 0.9)
  } else if (mood === 'squinting') {
    stroke('M4 4 L13 6.5 L4 9 M28 3.5 L19 6 L28 8.5', ink, 2.4)
    stroke('M10 16.5 H22', ink, 2.3)
  } else if (mood === 'peering') {
    stroke('M5 6 H14 M19 5.5 H28', ink, 2.4)
    oval(9.5, 6.5, 2.6, 1.5, ink)
    oval(23, 6, 2.4, 1.4, ink)
    stroke('M11 16.5 H21', ink, 2.2)
  } else if (mood === 'drinking') {
    stroke('M5 6.5 Q9.5 3.5 14 6.5 M19.5 6 Q23.5 3 27.5 6', ink, 2.2)
    oval(16.5, 16.5, 3.4, 3.8, ink)
  } else if (mood === 'strained') {
    stroke('M4 3 L14 6 M28 2.5 L19 6', ink, 2.5)
    stroke('M5 7 H13 M20 6.5 H27', ink, 2.2)
    stroke('M10 16.5 H22', ink, 2.3)
    fill('M-13 -9 q-2.8 5 0 7.5 q2.8 -2.5 0 -7.5Z', '#9cc8d8', '#3c5a66', 0.9)
  } else {
    // DEFAULT ICONIC "NO-FEELING FACE" (•  •) + flat deadpan line ___
    if (p.blink) {
      stroke('M5 6.5 H14 M19 6 H28', ink, 2.3)
    } else {
      oval(9.5, 6.2, 2.4, 2.4, ink)
      oval(23, 5.7, 2.3, 2.3, ink)
      // Subtle unbothered flat half-lids for deadpan poker stare
      stroke('M5.5 3.7 H13.5 M19 3.2 H26.8', ink, 1.8)
    }
    if (p.firing) {
      stroke('M11 16.2 H21', ink, 2.6)
    } else {
      stroke('M10 16.4 H22', ink, 2.4)
    }
  }
  if (p.outfit) headgear(b, p)
  c.restore()
}

// Hands and prop share the same rigid shaft in the cleaning rig.
function mopProp(b, { mop }) {
  const [x, y] = mop.brush
  const [hx, hy] = mop.handle
  const shaft = 'M' + hx + ' ' + hy + ' L' + x + ' ' + y
  b.stroke(shaft, '#1c1814', 4.8)
  b.stroke(shaft, '#8c6d4a', 3)
  b.box(x - 11, y - 4, 22, 7, 3, '#aeb8c2', '#1c2128', 1.1)
  for (let i = -8; i <= 8; i += 4) {
    b.stroke('M' + (x + i) + ' ' + (y - 1) + ' v3', '#606a74', 1)
  }
}

const BRAWLER_APPEARANCE = Object.freeze({ id: 'brawler', bulk: 1 })
export function runnerAppearance(evolution) {
  return !evolution || evolution.id === 'rookie' || evolution.id === 'brawler'
    ? BRAWLER_APPEARANCE
    : evolution
}

// Wet patches where the stream caught him, pinned to the joints so they move with him.
const STAIN_SPOTS = [[0.3, 0, 7, 9], [0.62, 3, 6, 7], [0.48, -4, 5, 6], [0.8, 1, 6, 6]]
function stains(b, p, zones) {
  const seen = { head: 0, body: 0, leg: 0 }
  for (const zone of p.stains || []) {
    const [k, dx, rx, ry] = STAIN_SPOTS[seen[zone]++ % STAIN_SPOTS.length]
    if (!zones.includes(zone)) continue
    let from = p.shoulders,
      to = p.hip
    if (zone === 'leg') [from, to] = seen[zone] % 2 ? [p.frontKnee, p.frontFoot] : [p.backKnee, p.backFoot]
    const s = zone === 'head' ? p.headScale : p.thick
    if (zone === 'head') from = to = [p.head[0] + 6 * s, p.head[1] - 20 * s]
    const x = from[0] + (to[0] - from[0]) * k + dx * s,
      y = from[1] + (to[1] - from[1]) * k
    b.oval(x, y, rx * 0.9 * s, ry * s, 'rgba(150,130,40,0.5)')
    b.oval(x - s, y - 1.5 * s, rx * 0.45 * s, ry * 0.4 * s, 'rgba(215,235,120,0.45)')
  }
}

export function runner(b, pose, t) {
  const p = { ...pose, appearance: runnerAppearance(pose.evolution) }
  const { c, fill, stroke, oval, linear, radial } = b
  const evoId = p.appearance?.id || 'brawler'
  const thick = p.thick ?? 1
  const bulk = (p.appearance?.bulk || 1) * thick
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

  const [sx, sy] = shoulders,
    [hx, hy] = hip

  // Restrained, tasteful tier back-gear (no neon glow auras, no floating rings/lightning)
  c.save()
  shrink(c, thick, sx, sy)
  if (evoId === 'ninja') {
    c.save()
    c.translate(sx - 6, sy + 14)
    c.rotate(-0.92)
    b.box(-44, -3, 54, 6, 1.5, linear(-44, 0, 10, 0, '#181b20', '#444c57', '#171a1f'), ink, 1.3)
    b.box(9, -7, 3.5, 14, 1.2, '#8b97a3', ink, 1)
    b.box(12.5, -2.8, 20, 5.6, 1.6, '#232830', ink, 1.1)
    c.restore()
  } else if (evoId === 'paladin') {
    // Understated matte charcoal-slate short mantle
    const wave = Math.sin(t * 3.4 + p.wind) * 5
    fill(
      `M${sx - 6} ${sy - 2} Q${sx - 34} ${sy + 24 + wave * 0.4} ${hx - 40} ${hy + 44 + wave} L${hx - 12} ${hy + 38 + wave * 0.4} Q${hx - 10} ${hy + 12} ${sx + 4} ${sy + 6} Z`,
      linear(hx - 40, sy, sx + 4, hy + 44, '#3a424d', '#232930', '#161a20'),
      ink,
      1.6,
    )
  } else if (evoId === 'warlord') {
    // Minimal dark-steel shoulder mantle with thin antique-gold edge
    const wave = Math.sin(t * 3.2 + p.wind) * 4
    fill(
      `M${sx - 8} ${sy - 2} Q${sx - 30} ${sy + 20} ${hx - 34} ${hy + 38 + wave} L${hx - 10} ${hy + 32} Z`,
      linear(hx - 34, sy, sx, hy + 36, '#2d2b28', '#1b1a18'),
      '#a88e46',
      1.2,
    )
  } else if (evoId === 'prehistoric') {
    // Simple matte dark-wood club
    c.save()
    c.translate(sx - 8, sy + 12)
    c.rotate(-0.88)
    fill(
      'M-42 -3.5 L16 -11 Q30 -11 32 0 Q30 11 16 11 L-42 4 Z',
      linear(-42, 0, 32, 0, '#4f4030', '#6e5a44', '#3d3124'),
      ink,
      1.6,
    )
    c.restore()
  }
  c.restore()

  limb(b, hip, frontKnee, 6.6 * bulk, true)
  limb(b, frontKnee, frontFoot, 6.2 * bulk, true)
  shoe(b, frontFoot, true, pal, evoId, thick)
  limb(b, farShoulder, farElbow, 5.5 * bulk, true)
  limb(b, farElbow, farHand, 5.2 * bulk, true)
  glove(b, farHand, true, thick)
  limb(b, hip, backKnee, 7.1 * bulk)
  limb(b, backKnee, backFoot, 6.5 * bulk)
  shoe(b, backFoot, false, pal, evoId, thick)

  const torso = `M${sx} ${sy} Q${sx + 0.4 * (hx - sx) - 4} ${sy + 0.53 * (hy - sy)} ${hx} ${hy}`
  stroke(torso, ink, 19.5 * bulk)
  stroke(
    torso,
    linear(sx - 10, sy + 1, sx + 10, sy - 4, '#3a404a', '#242930', '#16191f'),
    16.5 * bulk,
  )
  oval(hx, hy, 9.2 * bulk, 9.1 * bulk, '#181b21')

  // Minimalist matte sticker-man torso outfits, narrowed about the middle of his back
  c.save()
  shrink(c, thick, (sx + hx) / 2, 0, 1)
  if (evoId === 'brawler') {
    // Clean minimalist off-white tee / tracksuit over dark limbs
    fill(
      `M${sx - 12} ${sy - 2} L${sx + 11} ${sy - 2} L${hx + 12} ${hy + 8} L${hx - 12} ${hy + 8} Z`,
      linear(sx - 12, sy, sx + 12, hy, '#f2f3f5', '#dce0e6', '#b8c0ca'),
      ink,
      1.6,
    )
    stroke(`M${sx - 9} ${sy - 1} L${hx + 4} ${hy - 4}`, '#2c313a', 2.6)
    b.box(hx - 12, hy - 3, 24, 5.5, 1.5, '#1e2228', ink, 1)
  } else if (evoId === 'ninja') {
    fill(
      `M${sx - 12} ${sy - 2} L${sx + 11} ${sy - 2} L${hx + 12} ${hy + 7} L${hx - 12} ${hy + 7} Z`,
      linear(sx - 12, sy, sx + 12, hy, '#2e343d', '#1c2026', '#12151a'),
      ink,
      1.5,
    )
    stroke(`M${sx - 9} ${sy + 2} L${hx + 9} ${hy - 2}`, '#808c99', 1.8)
  } else if (evoId === 'paladin') {
    fill(
      `M${sx - 14} ${sy - 3} L${sx + 13} ${sy - 3} L${hx + 13} ${hy + 6} L${hx} ${hy + 11} L${hx - 14} ${hy + 6} Z`,
      linear(sx - 14, sy, sx + 13, hy + 10, '#a3adb8', '#68737f', '#3d454f'),
      ink,
      1.6,
    )
    stroke(`M${sx - 10} ${sy + 4} L${hx + 9} ${hy - 2}`, '#b8aa7d', 3.2)
  } else if (evoId === 'warlord') {
    fill(
      `M${sx - 15} ${sy - 3} L${sx + 14} ${sy - 3} L${hx + 14} ${hy + 7} L${hx - 15} ${hy + 7} Z`,
      linear(sx - 15, sy, sx + 14, hy, '#32353d', '#1d1f24', '#121317'),
      '#b89c4e',
      1.4,
    )
    stroke(`M${sx - 12} ${sy + 2} H${sx + 12}`, '#b89c4e', 2)
  } else if (evoId === 'prehistoric') {
    fill(
      `M${sx - 16} ${sy - 3} Q${sx} ${sy - 9} ${sx + 13} ${sy + 3} L${hx + 15} ${hy + 10} Q${hx} ${hy + 17} ${hx - 16} ${hy + 8} Z`,
      linear(sx - 16, sy, hx + 15, hy + 12, '#877259', '#61503d', '#3e3326'),
      ink,
      1.6,
    )
    stroke(`M${sx - 8} ${sy + 4} Q${sx} ${sy + 11} ${sx + 10} ${sy + 4}`, '#2e251c', 1.4)
    for (const nx of [-5, 0, 5]) {
      fill(`M${sx + nx - 1.8} ${sy + 8} L${sx + nx + 1.8} ${sy + 8} L${sx + nx} ${sy + 14} Z`, '#e6dfd0', ink, 0.8)
    }
  }
  c.restore()

  if (p.outfit) jacket(b, p)
  limb(b, shoulders, p.head, 6.2 * Math.min(1.18 * thick, bulk))
  limb(b, shoulders, elbow, 5.95 * bulk)
  limb(b, elbow, grip, 5.65 * bulk)
  const [ex, ey] = elbow,
    [gx, gy] = grip
  c.save()
  c.translate(gx + (ex - gx) * 0.31, gy + (ey - gy) * 0.31)
  c.rotate(Math.atan2(gy - ey, gx - ex))
  shrink(c, thick)
  fill('M-2.8 -5.5 L2.8 -5.5 L2.8 5.5 L-2.8 5.5Z', linear(0, -5.5, 0, 5.5, ...pal.wrist))
  c.restore()

  if (p.mop) {
    mopProp(b, p)
    glove(b, farHand, true, thick)
  }
  glove(b, grip, false, thick)
  stains(b, p, ['body', 'leg'])
  head(b, p, t)
  stains(b, p, ['head'])

  if (p.drinking > 0.08) {
    const d = p.drinkInfo || { vessel: 'bottle', color: '#7cb7c9', accent: '#c9e4ec' }
    c.save()
    c.translate(p.farHand[0], p.farHand[1])
    c.rotate(-0.82 - p.drinking * 0.52)
    shrink(c, p.headScale)
    if (d.vessel === 'sports') {
      b.box(-7.5, -26, 15, 24, 4, '#eef2f5', ink, 1.3)
      b.box(-6, -16, 12, 12, 2, linear(-6, -16, 6, -4, d.accent, d.color))
      b.box(-4, -30, 8, 4.5, 1.3, '#2d323a', ink, 1.1)
    } else if (d.vessel === 'gourd') {
      oval(0, -10, 9, 9, radial(-2, -12, 0, 0, -10, 9.5, '#68737f', '#2f353d', '#14171c'), 0, ink, 1.3)
      oval(0, -21, 5.6, 5.8, '#3d444f', 0, ink, 1.2)
      b.box(-5.5, -16, 11, 2.5, 1, '#b8c4cf', ink, 0.9)
    } else if (d.vessel === 'chalice') {
      b.box(-2.8, -12, 5.6, 10, 1.5, '#9e8954', ink, 1.1)
      b.box(-7.5, -4, 15, 3.8, 1.8, '#8c7a49', ink, 1.1)
      fill('M-8.5 -27 L8.5 -27 L6.5 -12 Q0 -8 -6.5 -12 Z', linear(-8, -27, 8, -12, '#dcd0a4', '#9e8954', '#5c4e2b'), ink, 1.3)
    } else if (d.vessel === 'can') {
      b.box(-7, -26, 14, 24, 2.5, linear(-7, 0, 7, 0, '#444b54', '#22262c'), ink, 1.3)
      stroke('M-7 -15 H7', '#d9b44a', 2.2)
    } else if (d.vessel === 'glass') {
      fill('M-6.5 -25 L6.5 -25 L5 -2 L-5 -2 Z', '#e8f6fbd9', ink, 1.2)
      fill('M-5.4 -18 L5.4 -18 L4.3 -3.4 L-4.3 -3.4 Z', linear(-5, -18, 5, -3, d.accent, d.color, d.color))
      stroke('M1.500 -14 L6 -34', '#ff7a90', 1.8)
    } else if (d.vessel === 'mug') {
      stroke('M7 -20 Q14 -20 13 -13 Q12 -7 7 -7', '#dfeef4', 2.6)
      b.box(-8, -24, 15, 22, 2.5, linear(-8, 0, 7, 0, '#ffd45c', d.color), ink, 1.3)
      for (const [x, r] of [[-5.5, 3.6], [-0.5, 4.4], [4.500, 3.6]]) oval(x, -25, r, r * 0.8, '#fffdf2')
    } else if (d.vessel === 'carton') {
      fill('M-6.5 -22 L0 -30 L6.5 -22 Z', '#dfe9ef', ink, 1.2)
      b.box(-6.5, -22, 13, 20, 1, '#fdfdfb', ink, 1.2)
      b.box(-6.5, -14, 13, 5, 0, '#4b8fd6')
    } else if (d.vessel === 'horn') {
      fill(
        'M-6 -4 Q-15 -18 -2 -30 L9 -23 Q0 -14 4 -2 Z',
        linear(-14, -30, 9, -2, '#e6dfd0', '#a89982', '#5c5040'),
        ink,
        1.3,
      )
    } else {
      b.box(-6.5, -25, 13, 23, 3.5, '#e8f1f5', ink, 1.2)
      b.box(-5, -15, 10, 11, 2, linear(-5, -15, 5, -4, d.accent, d.color))
      b.box(-3.8, -29.5, 7.6, 5, 1.2, '#3d454f', ink, 1.1)
    }
    const d1 = (t * 16) % 8
    oval(0, -34 - d1, 1.8, 2.5, d.color)
    c.restore()
  }
}
