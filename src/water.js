import { t as translate } from './i18n.js'
import { clamp, effectiveShot, targetX, originOf, dimsOf } from './physics.js'
import { pointAt, levelFixture } from './fixtures.js'
import { MARK_LIFE, tintOf } from './bar.js'
import { FONT } from './fonts.js'

const CASING = 'rgba(28, 14, 2, 0.88)' // dark edge round everything that shows where the pee goes
let goldDotSprite, mintDotSprite
const LAUNCH_DOTS = [[16, 3.6], [32, 3], [48, 2.4]]
const NEAR_DOTS = [[8, 3.6], [17, 2.8], [25, 2]]
function dotSprites() {
  if (goldDotSprite && mintDotSprite) return
  // A bright bead in a dark ring: one of the two stands out on any wall, pale or dark.
  const make = (c0, c1, c2) => {
    const cv = document.createElement('canvas')
    cv.width = 40
    cv.height = 40
    const g = cv.getContext('2d')
    g.fillStyle = CASING
    g.beginPath()
    g.arc(20, 20, 11.5, 0, Math.PI * 2)
    g.fill()
    const core = g.createLinearGradient(20, 13, 20, 27)
    core.addColorStop(0, c0)
    core.addColorStop(0.5, c1)
    core.addColorStop(1, c2)
    g.fillStyle = core
    g.beginPath()
    g.arc(20, 20, 7.6, 0, Math.PI * 2)
    g.fill()
    return cv
  }
  goldDotSprite = make('#fff3a0', '#ffd21c', '#ffb000')
  mintDotSprite = make('#d9fff0', '#5ef0bd', '#22c48c')
}

// Sample guide dots at equal screen distances so the portrait projection stays legible.
export function aim(b, m, game, forecast, t, shotAngle) {
  const { c, oval } = b
  const { X, Y, u } = m
  // At 3 AM give away only the angle. A shorter cue also fits between glove and torso
  // when aiming backwards in other modes.
  if (game.silent || (forecast.type === 'self' && forecast.age < 0.13)) {
    const angle = ((shotAngle ?? effectiveShot(
      game.angle, game.power, game.stamina, game.level, game.time, 0, game.activeSwayScale,
    ).angle) * Math.PI) / 180
    c.save()
    const o = originOf(game.level, game.time)
    c.translate(X(o.x), Y(o.y))
    c.rotate(Math.atan2(-m.sy * Math.sin(angle), m.sx * Math.cos(angle)))
    const factor = Math.max(0.56, u / 100)
    c.scale(factor, factor)
    dotSprites()
    const dots = game.silent ? LAUNCH_DOTS : NEAR_DOTS
    for (const [x, r] of dots) c.drawImage(goldDotSprite, x - r * 3, -r * 3, r * 6, r * 6)
    c.restore()
    if (game.silent) return
  }
  const { path } = forecast
  const assisted = !!game.supportActive
  const onTarget = forecast.type === 'water'
  const limit = assisted ? 999 : game.level.guide
  let travelled = 0
  const gap = Math.max(8, u * (assisted ? 0.2 : 0.18))
  let step = gap * (0.8 + ((t * 0.72) % 1))
  const radius = clamp(u * 0.032, 2.3, 5.6)
  if (assisted && path.length > 1) {
    // Crisp continuous billiards cue guide line along the entire path
    c.save()
    c.beginPath()
    c.moveTo(X(path[0].x), Y(path[0].y))
    for (let i = 1; i < path.length; i++) c.lineTo(X(path[i].x), Y(path[i].y))
    c.setLineDash([9, 6])
    c.lineDashOffset = -t * 36
    c.lineWidth = 5.4
    c.strokeStyle = CASING
    c.stroke()
    c.lineWidth = 2.6
    c.strokeStyle = onTarget ? '#5ef0bd' : '#ffd21c'
    c.stroke()
    c.restore()
  }
  dotSprites()
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      z = path[i]
    if (z.bounced) {
      const bx = X(z.x),
        by = Y(z.y)
      c.globalAlpha = 0.96
      oval(bx, by, radius * (assisted ? 2.9 : 2.1), radius * (assisted ? 2.9 : 2.1), '#5ef6ff44', 0, '#72f7ff', assisted ? 2.2 : 1.6)
      oval(bx, by, radius * 1.1, radius * 1.1, '#fff')
    }
    const dx = X(z.x) - X(a.x),
      dy = Y(z.y) - Y(a.y)
    const length = Math.hypot(dx, dy)
    const meters = Math.hypot(z.x - a.x, z.y - a.y)
    while (step < length) {
      const along = (travelled + (meters * step) / length) / limit
      if (!assisted && along >= 1) break
      c.globalAlpha = assisted ? 0.92 : clamp(6 * (1 - along), 0, 1)
      const x = X(a.x) + (dx * step) / length,
        y = Y(a.y) + (dy * step) / length
      const r = assisted ? radius * 0.85 : radius * (1 - 0.6 * along * along)
      const s = r * 3
      const sprite = onTarget && assisted ? mintDotSprite : goldDotSprite
      c.drawImage(sprite, x - s, y - s, s * 2, s * 2)
      step += gap
    }
    step -= length
    travelled += meters
    if (!assisted && travelled >= limit) break
  }
  if (assisted && path.length > 1) {
    const end = path.at(-1)
    const ex = X(end.x),
      ey = Y(end.y)
    const pulse = 1 + Math.sin(t * 7) * 0.14
    const ringR = clamp(u * 0.14, 9, 17) * pulse
    c.globalAlpha = 0.96
    const col = onTarget ? '#5ef0bd' : '#ffd21c'
    oval(ex, ey, ringR, ringR, null, 0, CASING, 5)
    oval(ex, ey, ringR, ringR, onTarget ? '#5ec9a828' : '#d9b44a20', 0, col, 2)
    const outer = ringR * 1.45, inner = ringR * 0.55
    c.beginPath()
    c.moveTo(ex - outer, ey)
    c.lineTo(ex - inner, ey)
    c.moveTo(ex + inner, ey)
    c.lineTo(ex + outer, ey)
    c.moveTo(ex, ey - outer)
    c.lineTo(ex, ey - inner)
    c.moveTo(ex, ey + inner)
    c.lineTo(ex, ey + outer)
    c.strokeStyle = col
    c.lineWidth = 2
    c.stroke()
    oval(ex, ey, 2.6, 2.6, '#fff')
    if (forecast.bounces > 0 || onTarget) {
      const label = forecast.bounces > 0
        ? translate(game.lang, 'aimBank', { n: forecast.bounces })
        : translate(game.lang, 'aimLocked')
      c.save()
      c.font = '800 10px ' + FONT
      c.textAlign = 'center'
      c.strokeStyle = '#071d22dd'
      c.lineWidth = 3
      c.strokeText(label, ex, ey - ringR - 6)
      c.fillStyle = col
      c.fillText(label, ex, ey - ringR - 6)
      c.restore()
    }
  }
  c.globalAlpha = 1
}

const GOLD = [CASING, '#ffc31a', '#fff573ef', '#ffffc7ed', '#ffbe24c9']
export function floorWater(b, m, g) {
  const { X, Y, u } = m
  // Beetroot: where the misses came down, fading.
  for (const mark of g.level.brew?.marks || []) {
    const left = 1 - (g.time - mark.at) / MARK_LIFE
    if (left <= 0) continue
    b.c.globalAlpha = Math.min(0.8, left * 1.6)
    b.oval(X(mark.x), Y(mark.y), u * (0.022 + 0.006 * mark.n), u * (0.014 + 0.004 * mark.n), '#c2185bcc', 0, '#5e0a2c99', 1)
    b.c.globalAlpha = 1
  }
  for (const f of g.wetSpots) {
    const swept = f.cleaned || 0
    const x = X(f.x + f.radius * swept)
    const y = Y(0)
    const size = f.radius * (g.mop ? m.sx : u) * (1 - swept) *
      (1 - 0.25 * Math.exp((f.last - g.time) * 7))
    // While scrubbing the mess has to read clearly: solid fill and a minimum thickness.
    const depth = g.mop && size > 0 ? Math.max(size * 0.18, Math.min(4.5, size)) : size * 0.18
    b.oval(
      x,
      y,
      size,
      depth,
      g.mop
        ? b.linear(x, y - depth, x, y + depth, '#d99a1ee0', '#ffe27ae0', '#c97f0ae8')
        : f.tint ? f.tint + '99' : b.linear(x, y - size * 0.2, x, y + size * 0.2, '#a6762080', '#fff5bd80', '#f89c1390'),
      0,
      g.mop ? '#fff3c4e6' : '#ffeecf99',
      g.mop ? 1.2 : 0.85,
    )
    b.oval(x - size * 0.28, y - size * 0.075, size * 0.38, size * 0.02, '#ffffddcc')
    const age = g.time - f.last
    if (age < 0.42)
      b.oval(
        x,
        y,
        size * (age * 2 + 0.18),
        size * (age * 0.38 + 0.02),
        null,
        0,
        'rgba(255,255,255,' + (0.6 - age) + ')',
        1,
      )
  }
}

// Whether a point (profile units) is within a fixture's cavity: inside its walls, below its mouth.
function inside(f, x, y) {
  const pts = f.inner
  let odd = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [x1, y1] = pts[i],
      [x2, y2] = pts[j]
    if (y1 > y !== y2 > y && x < x1 + ((x2 - x1) * (y - y1)) / (y2 - y1)) odd = !odd
  }
  return odd
}
// Wet streaks creeping down the wall where the stream landed: a sheet at first, then a rivulet.
const head = [0, 0]
export function films(b, m, g) {
  if (!g.films.length) return
  const { X, Y } = m,
    { c } = b,
    u = m.jet || m.u
  const level = g.level
  const tx = targetX(level, g.time),
    lift = level.lift || 0,
    scale = level.scale || 1
  c.save()
  for (const f of g.films) {
    const back = f.a === f.from ? 0.09 : Math.min(0.3, Math.abs(f.a - f.from) + 0.06) * Math.sign(f.from - f.a)
    c.beginPath()
    for (let i = 0; i <= 4; i++) {
      pointAt(f.line, f.a + (back * i) / 4, head)
      if (i) c.lineTo(X(tx + head[0] * scale), Y(lift + head[1]))
      else c.moveTo(X(tx + head[0] * scale), Y(lift + head[1]))
    }
    // A wet film, not beads: a broad see-through sheet, a rivulet in it and the light on top.
    const width = Math.max(1.5, u * 0.012 * Math.sqrt(f.volume))
    const fade = clamp((1.4 - f.age) * 1.6, 0, 1)
    c.globalAlpha = 0.32 * fade
    c.lineWidth = width * (f.age < 0.25 ? 4.2 : 3)
    c.strokeStyle = '#ffc21a'
    c.stroke()
    c.globalAlpha = 0.75 * fade
    c.lineWidth = width
    c.strokeStyle = '#f2ae0c'
    c.stroke()
    c.globalAlpha = 0.9 * fade
    c.lineWidth = Math.max(0.7, width * 0.3)
    c.strokeStyle = '#fff9c8'
    c.stroke()
  }
  c.restore()
}

// The jet leaves the outlet whole and wavy, necks, and only at the end of its flight breaks into drops
// (Rayleigh-Plateau). Shares are of each parcel's own flight time, at full pressure.
const NECK_FROM = 0.62
const DROPS_FROM = 0.86
const WHOLE = 0.8 // world units from the outlet that always stay in one piece
const SOFT_CASING = 'rgba(28, 14, 2, 0.5)' // the thinner edge of a lone drop
const STEPS = 3 // ribbon samples between two parcels
// The ribbon's samples, reused from frame to frame.
const MAX_SAMPLES = 768
const [px, py, pr, pnx, pny, pt] = Array.from({ length: 6 }, () => new Float32Array(MAX_SAMPLES))
const run = []
const hash = (n) => {
  const v = Math.sin(n * 12.9898) * 43758.5453
  return v - Math.floor(v)
}
const ease = (t) => {
  const s = clamp(t, 0, 1)
  return s * s * (3 - 2 * s)
}
const spline = (a, b, c, d, t) =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)

const dot = (path, x, y, rx, ry, angle) => {
  path.moveTo(x + rx * Math.cos(angle), y + rx * Math.sin(angle))
  path.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2, true)
}

// Volume flux through each section is constant. Slower water near the apex widens.
// `front` draws whatever stands in front of the stream; the stray drops and spray go over it.
export function stream(b, m, g, front, density = 1) {
  const dt = g.time - g.impact
  if (!g.drops.length && !g.spray.length && !g.beads.length && !g.fx.length && !(dt < 0.55 && g.motion)) {
    front?.()
    return
  }
  const { X, Y } = m,
    { c, fill, oval } = b,
    u = m.jet || m.u // the size of the water, which the men's room keeps smaller than its scale
  const sx = m.sx,
    sy = m.sy
  // One path per colour for the whole jet, so touching pieces share one edge. Ovals wind the same way
  // as the ribbons, so overlapping pieces never cut holes in each other.
  const casing = new Path2D(),
    ends = new Path2D(),
    body = new Path2D(),
    lit = new Path2D(),
    core = new Path2D(),
    shade = new Path2D(),
    edgeLight = new Path2D(),
    softCasing = new Path2D(),
    drops = new Path2D(),
    glints = new Path2D()
  const drop = (x, y, r, long, angle) => {
    dot(softCasing, x, y, long + 0.9, r + 0.9, angle)
    dot(drops, x, y, long, r, angle)
    if (r > 1.6) dot(glints, x - r * 0.22, y - r * 0.3, r * 0.42, r * 0.26, angle)
  }
  function trace(path, n, h, dir, first, turn) {
    for (let j = 0; j < n; j++) {
      const i = dir > 0 ? j : n - j - 1
      const k = pr[i] * (h + (turn ? pt[i] : 0))
      const x = px[i] + pnx[i] * k,
        y = py[i] + pny[i] * k
      if (!j && first) path.moveTo(x, y)
      else path.lineTo(x, y)
    }
  }
  // With `turn` the band winds a little across the jet, as a twisting stream shows its light.
  function band(path, n, low, high, turn) {
    trace(path, n, low, 1, true, turn)
    trace(path, n, high, -1, false, turn)
    path.closePath()
  }
  // A parcel on its own: a round drop, sometimes with a tiny satellite behind it. Sizes (one to two jet
  // diameters) and spacing differ from parcel to parcel.
  function lone(p) {
    if (g.level.reality) return fine(p)
    const a = hash(p.id + 0.3),
      size = hash(p.id + 1.7),
      along = hash(p.id + 2.9),
      aside = hash(p.id + 4.1)
    const angle = Math.atan2(p.vy, p.vx),
      cos = Math.cos(angle),
      sin = Math.sin(angle)
    const at = (along - 0.5) * p.gap * 0.8,
      off = (aside - 0.5) * p.r * 1.6
    // Never skipped: a missing drop reads as a hole in the stream.
    const r = p.r * (0.72 + 0.88 * size * size)
    drop(p.x + cos * at - sin * off, p.y + sin * at + cos * off, r, r * (1.1 + 0.5 * a), angle)
    if (aside > 0.42) {
      const back = at - p.gap * (0.35 + 0.3 * size)
      drop(p.x + cos * back + sin * off, p.y + sin * back - cos * off, p.r * (0.28 + 0.2 * a), p.r * 0.5, angle)
    }
  }
  // Life-size stages show the jet thick, so its drops are clearly thinner than it, drawn out along
  // their flight, and unevenly sized and spaced: equal round ones read as a string of beads.
  function fine(p) {
    const a = hash(p.id + 0.3),
      size = hash(p.id + 1.7),
      along = hash(p.id + 2.9),
      aside = hash(p.id + 4.1)
    const angle = Math.atan2(p.vy, p.vx),
      cos = Math.cos(angle),
      sin = Math.sin(angle)
    const put = (at, off, r, long) =>
      drop(p.x + cos * at - sin * off, p.y + sin * at + cos * off, r, long, angle)
    const at = (along - 0.5) * p.gap,
      r = p.r * (0.22 + 0.36 * size * size)
    if (a > 0.1) put(at, (aside - 0.5) * p.r * 1.3, r, r * (1.8 + 1.6 * a))
    if (aside > 0.4) put(at - p.gap * (0.3 + 0.4 * size), (0.5 - a) * p.r * 1.8, p.r * 0.17, p.r * (0.3 + 0.3 * a))
  }
  function pour() {
    const n = run.length
    if (!n) return
    if (n === 1) {
      lone(run[0])
      run.length = 0
      return
    }
    let count = 0
    for (let i = 0; i < n - 1 && count < MAX_SAMPLES - STEPS - 1; i++) {
      const a = run[Math.max(0, i - 1)],
        b0 = run[i],
        c0 = run[i + 1],
        d = run[Math.min(n - 1, i + 2)]
      const last = i === n - 2 ? STEPS : STEPS - 1
      for (let j = 0; j <= last; j++, count++) {
        const t = j / STEPS
        // `s` travels with the liquid, so the waves move down the stream with it.
        const s = b0.id + (c0.id - b0.id) * t,
          frac = b0.frac + (c0.frac - b0.frac) * t
        let r = b0.r + (c0.r - b0.r) * t
        if (g.motion && g.level.reality) {
          // Ripples that grow slowly and a tail that thins away: no beads before it breaks.
          const wave = 0.6 * Math.sin(s * 1.3) + 0.4 * Math.sin(s * 2.2 + 1.7)
          const tail = ease((frac - 0.75) / 0.25)
          r *= (1 - 0.18 * Math.min(1, frac)) * (1 + (0.02 + 0.09 * Math.min(1, frac)) * wave) * (1 - 0.45 * tail)
        } else if (g.motion) {
          const wave = 0.55 * Math.sin(s * 2.1) + 0.3 * Math.sin(s * 3.3 + 1.7) + 0.15 * Math.sin(s * 0.73 + 0.4)
          const neck = ease((frac - NECK_FROM) / (DROPS_FROM - NECK_FROM))
          const narrow = Math.max(0, -Math.cos(s * 1.9 + 0.9 * Math.sin(s * 0.47))) ** 2
          r *= (1 - 0.18 * Math.min(1, frac)) * (1 + (0.05 + 0.12 * Math.min(1, frac / NECK_FROM)) * wave) *
            (1 - 0.78 * neck * narrow) * (1 + 0.24 * neck * (1 - narrow))
        }
        px[count] = spline(a.x, b0.x, c0.x, d.x, t)
        py[count] = spline(a.y, b0.y, c0.y, d.y, t)
        pr[count] = r
        pt[count] = g.motion ? 0.14 * Math.sin(s * 0.9) : 0
      }
    }
    // Samples run from the oldest liquid to the newest; the normal is across that direction.
    for (let i = 0; i < count; i++) {
      const i0 = Math.max(0, i - 1),
        i1 = Math.min(count - 1, i + 1)
      const tx = px[i1] - px[i0],
        ty = py[i1] - py[i0],
        len = Math.hypot(tx, ty) || 1
      pnx[i] = -ty / len
      pny[i] = tx / len
    }
    const edge = clamp(u * 0.012, 1.3, 2.2) // the dark edge, in pixels
    for (let k = 0; k < 2; k++) {
      const i = k ? count - 1 : 0
      const angle = Math.atan2(pny[i], pnx[i])
      dot(casing, px[i], py[i], pr[i] + edge, pr[i] + edge, angle)
      dot(ends, px[i], py[i], pr[i], pr[i], angle)
    }
    for (let i = 0; i < count; i++) {
      const k = pr[i] + edge
      if (i) casing.lineTo(px[i] + pnx[i] * k, py[i] + pny[i] * k)
      else casing.moveTo(px[i] + pnx[i] * k, py[i] + pny[i] * k)
    }
    for (let i = count - 1; i >= 0; i--) casing.lineTo(px[i] - pnx[i] * (pr[i] + edge), py[i] - pny[i] * (pr[i] + edge))
    casing.closePath()
    band(body, count, -1, 1)
    band(lit, count, -0.73, -0.23, true)
    band(core, count, -0.51, -0.26, true)
    band(shade, count, 0.38, 0.92)
    band(edgeLight, count, 0.37, 0.54)
    run.length = 0
  }
  let torn = null
  function add(d) {
    const speed = Math.max(1.75, Math.hypot(d.vx, d.vy))
    const press = clamp((d.pressure ?? 100) / 100, 0, 1)
    const r = Math.max(1.5, u * 0.03 * (0.58 + 0.42 * press) * Math.sqrt((m.jet ? 4.2 : 8.4) / speed))
    const gravity = d.ay < 0 ? -d.ay : 9.81
    let frac = 0,
      broken = false
    if (g.motion && g.level.reality) {
      // The share of its own path flown, down to the height of the target. It breaks up after three
      // quarters of it, a weak stream from 45%. `frac` runs from 0 to 1 at that break.
      const dims = dimsOf(g.level)
      const fall = d.y - (g.level.lift || 0) - (dims.floor ?? dims.rim)
      const left = Math.max(0, (d.vy + Math.sqrt(Math.max(0, d.vy * d.vy + 2 * gravity * fall))) / gravity)
      frac = d.age / (d.age + left || 1) / (0.45 + 0.3 * clamp((press - 0.36) / 0.4, 0, 1))
      broken = frac > 1 && d.age * speed >= WHOLE
    } else if (g.motion) {
      // How long this parcel will be in the air: up and back down to the height it left from.
      const flight = Math.max(0.8, (2 * (d.vy + gravity * d.age)) / gravity)
      // A weak stream breaks up sooner.
      const hold = clamp(0.4 + press - 0.36, 0.4, 1)
      frac = d.age / (flight * hold)
      if (press >= 0.6 && d.age * speed < WHOLE) frac = Math.min(frac, NECK_FROM)
      broken = frac > DROPS_FROM + (hash(d.id) - 0.5) * 0.1
    }
    const p = {
      x: X(d.x), y: Y(d.y), vx: d.vx * sx, vy: -d.vy * sy, r, frac, id: d.id,
      gap: (speed * sy) / 60,
    }
    // A detached tip can still start a ribbon, but only with its immediate neighbour.
    // The virtual outlet repeats the last parcel's id.
    const last = run[run.length - 1] ?? torn
    const maxGap = press < 0.5 ? sy * 0.17 : sy * 0.265
    if (last && (p.id > last.id + 1 || Math.hypot(p.x - last.x, p.y - last.y) > maxGap)) {
      pour()
      torn = null
    }
    // Terminal voiding sputters drop by drop; so does the end of a long flight, at uneven places.
    const sputter = press < 0.36 && (!g.level.reality || !g.motion || broken)
    if (sputter || broken) {
      pour()
      lone(p)
      torn = press < 0.36 ? null : p
    } else {
      // Parcels come oldest first: the whole stream reaches into the last drop torn off it, so no
      // hole opens between them.
      if (!run.length && torn) run.push({ ...torn, r: torn.r * 0.45 })
      torn = null
      run.push(p)
    }
  }
  for (const d of g.drops) {
    if (!(d.vol > 1) || !g.level.float) add(d)
    else {
      // Weightless water that has gathered: a wobbling ball of its own volume.
      pour()
      torn = null
      const r = u * 0.034 * Math.cbrt(d.vol)
      const wobble = g.motion ? 0.12 * Math.sin(g.time * 7 + d.id) : 0
      drop(X(d.x), Y(d.y), r * (1 - wobble), r * (1 + wobble), d.id)
    }
  }
  const d = g.drops.at(-1)
  if (g.firing && d?.age < 0.025) add({ ...d, x: d.ox ?? d.x, y: d.oy ?? d.y, age: 0 })
  pour()
  const tint = g.level.brew && tintOf(g.level, g.time)
  const [dark, main, light, bright, dim] = tint || GOLD
  fill(casing, dark)
  fill(ends, main)
  fill(body, main)
  fill(lit, light)
  fill(core, bright)
  fill(shade, dim)
  fill(edgeLight, '#fffad792')
  // Drops splashed back off a fixture, while they are clear of it.
  const fixture = levelFixture(g.level)
  if (g.spray.length) {
    const tx = targetX(g.level, g.time),
      lift = g.level.lift || 0,
      scale = g.level.scale || 1
    for (const d of g.spray) {
      // Inside the pot it reads as the wet film on the wall, not as a heap of drops.
      if (fixture && inside(fixture, (d.x - tx) / scale, d.y - lift)) continue
      const r = Math.max(1.1, u * 0.019 * Math.sqrt(d.vol)) // spray is finer than the jet's drops
      const long = r * (1.4 + Math.min(1.4, 0.3 * Math.hypot(d.vx, d.vy))) // drawn out along its flight
      drop(X(d.x), Y(d.y), r, long, Math.atan2(-d.vy * sy, d.vx * sx))
    }
  }
  fill(softCasing, SOFT_CASING)
  fill(drops, tint ? main : '#ffc920')
  fill(glints, '#fffbe0')
  // What missed a urinal and runs down the wall beside it: one thin wet streak, not a string of beads.
  function drawRunOff() {
    const columns = new Map()
    for (const d of g.beads) {
      if (d.runoff !== 1) continue
      const key = Math.round(d.from[0] * 12)
      let column = columns.get(key)
      if (!column) columns.set(key, (column = []))
      column.push(d)
    }
    for (const column of columns.values()) {
      column.sort((p, q) => q.y - p.y)
      const top = column.reduce((p, q) => (q.from[1] > p.from[1] ? q : p)).from
      const path = new Path2D()
      path.moveTo(X(top[0]), Y(top[1]))
      for (const d of column) path.lineTo(X(d.x), Y(d.y))
      const width = clamp(u * 0.012, 1.2, 4)
      b.stroke(path, '#e8a40c80', width * 1.7)
      b.stroke(path, '#ffd23fd0', width)
      b.stroke(path, '#fff8c4b0', width * 0.35)
    }
  }
  if (front) front()
  if (g.beads.length) drawRunOff()
  for (const d of g.beads) {
    if (d.runoff === 1) continue
    const x = X(d.x),
      y = Y(d.y)
    // On a life-size stage what bounces off is fine spray, not a heap of beads.
    const fine = g.level.reality && d.state !== 'roll'
    const radius = Math.max(fine ? 1 : 1.5, u * (0.017 + d.seed * 0.009) * Math.sqrt(d.volume) * (fine ? 0.45 : 1))
    if (d.trace.length > 1 && d.state !== 'roll') {
      const p = new Path2D()
      for (const [tx, ty] of d.trace) p.lineTo(X(tx), Y(ty))
      p.lineTo(x, y)
      b.stroke(p, d.state === 'slide' ? '#ffae10a6' : '#ffd64461', radius * 0.93)
      b.stroke(p, '#fff9be96', radius * 0.32)
    }
    const moving = d.state === 'air'
    const h = d.state === 'roll' ? 0.62 : 1
    const angle = moving ? Math.atan2(-d.vy * sy, d.vx * sx) : 0
    const stretch = moving
      ? 1 + Math.min(1, 0.32 * Math.hypot(d.vx, d.vy))
      : d.state === 'roll'
        ? 1.65
        : 0.85
    oval(x, y, radius * stretch * (fine ? 1.4 : 1), radius * h, tint ? main : '#ffc023e8', angle, fine ? SOFT_CASING : CASING, fine ? 0.8 : 1.2)
    oval(x - radius * 0.21, y - radius * 0.36, radius * 0.48, radius * 0.26, '#ffffe5', angle)
  }
  for (let i = 0, count = Math.round(g.fx.length * density); i < count; i++) {
    const p = g.fx[i]
    const x = X(p.x),
      y = Y(p.y),
      r = (p.confetti ? m.u : u) * p.size * 0.011 * clamp(p.life * 7, 0, 1)
    if (p.confetti) {
      c.save()
      c.translate(x, y)
      c.rotate(p.life * 14 + p.vx)
      b.box(-r, -r * 0.48, r * 2, r, 0.28 * r, p.color)
      c.restore()
    } else {
      const a = Math.atan2(-p.vy, p.vx)
      oval(x, y, r * 1.2, r * 0.68, p.color, a)
      oval(x - r * 0.3, y - r * 0.22, r * 0.41, r * 0.24, '#ffffffce', a)
    }
  }
  // Ripples need water to run on: on a fixture only the pots have it.
  if (dt < 0.55 && g.motion && (!fixture || fixture.pool)) {
    const dims = dimsOf(g.level)
    const x = X(targetX(g.level, g.time)),
      // In a pot they stay in its mouth, not across the wall in front.
      y = Y((fixture ? (fixture.mouth[0][1] + fixture.mouth[1][1]) / 2 - 0.04 : (dims.floor ?? dims.rim)) + (g.level.lift || 0))
    const wide = fixture ? (fixture.mouth[1][0] - fixture.mouth[0][0]) * 0.4 : 0.382 * dimsOf(g.level).kx
    for (let i = 0; i < 2; i++) {
      const a = (g.time * 4 + i * 0.5) % 1
      oval(
        x,
        y + u * 0.008,
        a * sx * wide * g.level.scale,
        a * u * 0.048,
        null,
        0,
        'rgba(255,255,255,' + 0.93 * (1 - a) * (1 - dt / 0.55) + ')',
        u * 0.018,
      )
    }
  }
}
