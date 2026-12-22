import { t } from './i18n.js'
import { clamp, effectiveShot, targetX, originOf, dimsOf } from './physics.js'

const CASING = 'rgba(28, 14, 2, 0.88)' // dark edge round everything that shows where the pee goes
let goldDotSprite, mintDotSprite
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
  const { c, oval, stroke, linear, radial } = b
  const { X, Y, u } = m
  const { path } = forecast
  const assisted = !!game.supportActive
  const onTarget = forecast.type === 'water'
  const limit = assisted ? 999 : game.level.guide
  let travelled = 0
  // There may be too little free space between the glove and the torso
  // even for one guide dot. Keep the selected direction visible there.
  if (forecast.type === 'self' && forecast.age < 0.13) {
    const angle = ((shotAngle ?? effectiveShot(
      game.angle, game.power, game.stamina, game.level, game.time, 0, game.activeSwayScale,
    ).angle) * Math.PI) / 180
    c.save()
    const o = originOf(game.level, game.time)
    c.translate(X(o.x), Y(o.y))
    c.rotate(Math.atan2(-m.sy * Math.sin(angle), m.sx * Math.cos(angle)))
    const factor = Math.max(0.56, u / 100)
    c.scale(factor, factor)
    const arrow = 'M6 0 H21 M15 -6 L21 0 L15 6'
    stroke(arrow, '#5a241c', 6.8)
    stroke(arrow, '#ffb839', 4)
    c.restore()
  }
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
  let tip // where the free guide ends, and which way it is going there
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
    if (length) tip = [X(z.x), Y(z.y), Math.atan2(dy, dx)]
    const meters = Math.hypot(z.x - a.x, z.y - a.y)
    while (step < length) {
      const along = (travelled + (meters * step) / length) / limit
      if (!assisted && along >= 1) break
      c.globalAlpha = assisted ? 0.92 : clamp(3.25 * (1 - along), 0.6, 1)
      const x = X(a.x) + (dx * step) / length,
        y = Y(a.y) + (dy * step) / length
      const r = assisted ? radius * 0.85 : radius * (1 - 0.45 * along * along)
      const s = r * 3
      const sprite = assisted && onTarget ? mintDotSprite : goldDotSprite
      c.drawImage(sprite, x - s, y - s, s * 2, s * 2)
      step += gap
    }
    step -= length
    travelled += meters
    if (!assisted && travelled >= limit) break
  }
  if (!assisted && tip && !(forecast.type === 'self' && forecast.age < 0.13)) {
    // An arrowhead, so the direction reads even where the guide is only a few dots long.
    c.save()
    c.globalAlpha = 1
    c.translate(tip[0], tip[1])
    c.rotate(tip[2])
    const k = clamp(u / 100, 0.8, 1.5)
    c.scale(k, k)
    stroke('M-1 -7 L8 0 L-1 7', CASING, 7.4)
    stroke('M-1 -7 L8 0 L-1 7', '#ffd21c', 3.6)
    c.restore()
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
    stroke(
      `M${ex - ringR * 1.45} ${ey} H${ex - ringR * 0.55} M${ex + ringR * 0.55} ${ey} H${ex + ringR * 1.45} M${ex} ${ey - ringR * 1.45} V${ey - ringR * 0.55} M${ex} ${ey + ringR * 0.55} V${ey + ringR * 1.45}`,
      col,
      2,
    )
    oval(ex, ey, 2.6, 2.6, '#fff')
    if (forecast.bounces > 0 || onTarget) {
      const label = forecast.bounces > 0
        ? t(game.lang, 'aimBank', { n: forecast.bounces })
        : t(game.lang, 'aimLocked')
      c.save()
      c.font = '800 10px "Be Vietnam Pro", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "Noto Sans SC", sans-serif'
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
  const level = game.level
  const tx = X(targetX(level, game.time)),
    ty = Y(dimsOf(level).rim + (level.lift || 0))
  c.save()
  c.translate(tx, ty - (0.71 + 0.055 * Math.sin(t * 3.8)) * u)
  c.scale(u / 100, u / 100)
  c.translate(0, 1.5)
  stroke('M-10 0 L0 8 L10 0', '#24190488', 5.8)
  stroke('M-10 -10 L0 -2 L10 -10', '#24190488', 4.8)
  c.translate(0, -1.5)
  stroke('M-10 0 L0 8 L10 0', '#c79b2e', 5)
  stroke('M-10 -10 L0 -2 L10 -10', '#e5c465', 4)
  c.restore()
}

export function floorWater(b, m, g) {
  const { X, Y, u } = m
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
        : b.linear(x, y - size * 0.2, x, y + size * 0.2, '#a6762080', '#fff5bd80', '#f89c1390'),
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

// Volume flux through each section is constant. Slower water near the apex widens.
export function stream(b, m, g) {
  const { X, Y, u } = m,
    { c, fill, oval } = b
  const sx = m.sx,
    sy = m.sy
  let ribbon = []
  function pour() {
    if (!ribbon.length) return
    const edge = clamp(u * 0.012, 1.3, 2.2) // the dark edge, in pixels
    for (const { x, y, r, nx, ny } of [ribbon[0], ribbon.at(-1)])
      oval(x, y, r + edge, r * 1.38 + edge, CASING, Math.atan2(ny, nx))
    if (ribbon.length > 1) {
      const line = new Path2D()
      const side = (d, h) => [d.x + d.nx * (d.r + edge) * h, d.y + d.ny * (d.r + edge) * h]
      for (const d of ribbon) line.lineTo(...side(d, 1))
      for (let i = ribbon.length - 1; i >= 0; i--) line.lineTo(...side(ribbon[i], -1))
      line.closePath()
      fill(line, CASING)
    }
    for (const point of [ribbon[0], ribbon.at(-1)]) {
      const { x, y, r, nx, ny } = point
      oval(x, y, r, r * 1.38, '#ffcd38ec', Math.atan2(ny, nx))
      oval(x + nx * r * 0.47, y + ny * r * 0.47, r * 0.31, r * 0.64, '#fffbc9', Math.atan2(ny, nx))
    }
    if (ribbon.length === 1) {
      ribbon = []
      return
    }
    const sample = (p, k) => [p.x + p.nx * p.r * k, p.y + p.ny * p.r * k]
    function trace(p, h, dir, first) {
      for (let i = 0; i < ribbon.length; i++) {
        const d = ribbon[dir > 0 ? i : ribbon.length - i - 1]
        const [x, y] = sample(d, h)
        if (!i && first) p.moveTo(x, y)
        else p.lineTo(x, y)
      }
    }
    function band(low, high, color) {
      const path = new Path2D()
      trace(path, low, 1, true)
      trace(path, high, -1, false)
      path.closePath()
      fill(path, color)
    }
    band(-1, 1, '#ffc31a')
    band(-0.87, -0.37, '#fff573ef')
    band(-0.65, -0.4, '#ffffc7ed')
    band(0.38, 0.92, '#ffbe24c9')
    band(0.37, 0.54, '#fffad792')
    for (const p of ribbon) {
      const { x, y, r, nx, ny, gleam } = p
      if (gleam > 0.47)
        oval(
          x + 0.39 * r * nx,
          y + 0.39 * r * ny,
          r * 0.31,
          r * 1.7 * gleam,
          '#ffffbdda',
          Math.atan2(ny, nx),
        )
    }
    ribbon = []
  }
  function add(d) {
    const speed = Math.max(1.75, Math.hypot(d.vx, d.vy))
    const length = Math.hypot(d.vx * sx, d.vy * sy) || 1
    const nx = (-d.vy * sy) / length,
      ny = (-d.vx * sx) / length
    const x = X(d.x),
      y = Y(d.y)
    const press = clamp((d.pressure ?? 100) / 100, 0, 1)
    const thinning = clamp((d.age - 0.24) * 1.1, 0, 1)
    const pulse = Math.sin(d.id * 1.79) * 0.39 + Math.sin(d.id * 0.775) * 0.21
    const r = Math.max(
      1.5,
      u * 0.03 * (0.58 + 0.42 * press) * Math.sqrt(8.4 / speed) * (1 + pulse * thinning),
    )
    const gleam = Math.sin(d.id * 2.48 + d.age * 2.9)
    // Terminal voiding breaks into discrete sputtering droplets as bladder pressure drops.
    if (press < 0.36 || (d.age > 0.8 && d.vy < -2.1 && pulse < -0.29)) pour()
    const last = ribbon.at(-1)
    const maxGap = press < 0.5 ? sy * 0.17 : sy * 0.265
    if (last && Math.hypot(x - last.x, y - last.y) > maxGap) pour()
    ribbon.push({ x, y, nx, ny, r, gleam })
    // Occasional fine spray breaks away as the stream accelerates downwards.
    if (g.motion && d.id % 3 === 0 && d.age > 0.27) {
      const v = Math.sin(d.id * 1.17) * r * (1 + d.age * 3.3)
      oval(x + nx * v, y + ny * v, r * 0.27, r * 0.61, '#ffe46bdc', Math.atan2(ny, nx))
    }
  }
  for (const d of g.drops) add(d)
  const d = g.drops.at(-1)
  if (g.firing && d?.age < 0.025) add({ ...d, x: d.ox ?? d.x, y: d.oy ?? d.y, age: 0 })
  pour()
  for (const d of g.beads) {
    const x = X(d.x),
      y = Y(d.y)
    const radius = Math.max(1.5, u * (0.017 + d.seed * 0.009) * Math.sqrt(d.volume))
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
    oval(x, y, radius * stretch, radius * h, '#ffc023e8', angle, CASING, 1.2)
    oval(x - radius * 0.21, y - radius * 0.36, radius * 0.48, radius * 0.26, '#ffffe5', angle)
  }
  for (const p of g.fx) {
    const x = X(p.x),
      y = Y(p.y),
      r = u * p.size * 0.011 * clamp(p.life * 7, 0, 1)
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
  const dt = g.time - g.impact
  if (dt < 0.55 && g.motion) {
    const dims = dimsOf(g.level)
    const x = X(targetX(g.level, g.time)),
      y = Y((dims.floor ?? dims.rim) + (g.level.lift || 0))
    for (let i = 0; i < 2; i++) {
      const a = (g.time * 4 + i * 0.5) % 1
      oval(
        x,
        y + u * 0.008,
        a * sx * 0.382 * g.level.scale * dimsOf(g.level).kx,
        a * u * 0.048,
        null,
        0,
        'rgba(255,255,255,' + 0.93 * (1 - a) * (1 - dt / 0.55) + ')',
        u * 0.018,
      )
    }
  }
}
