// The picture of Crossing Streams. Matches the main game's sculpted porcelain bowl, single hinged lid,
// 1.7 m glossy beaded aim guide, Catmull-Rom liquid stream ribbon, floor puddles, ripples and stickman
// hit reactions. Gold for the left player, sky blue for the right, with distinct head markers.
import { DROPS, FIELD, bowlHalfAt, lidAt, speedOf, staminaOf, swayOf } from './duel.js'
import { brushes, contact } from './paint.js'
import { pose, stepPose } from './rig.js'
import { paintRoom } from './room.js'
import { runner } from './runner.js'
import { STEP, clamp, integrate } from './physics.js'
import { stepParticles } from './liquid.js'
import { arenaWidth } from './camera.js'
import { renderDpr, renderGovernor, RENDER_QUALITY } from './render-quality.js'

export const INK = [
  {
    main: '#ffc31a', light: '#fff2b8', dark: '#5d4300', band: 'gold',
    casing: 'rgba(28, 14, 2, 0.88)', body: '#ffc31a', lit: '#fff573ef', core: '#ffffc7ed', shade: '#e0a214c9', edge: '#fffad792',
    puddle: '#e6b21a', dot: ['#fff3a0', '#ffd21c', '#ffb000'],
  },
  {
    main: '#39c0ff', light: '#d8f5ff', dark: '#06405e', band: 'sky',
    casing: 'rgba(4, 24, 38, 0.88)', body: '#35bff7', lit: '#b9f3ffef', core: '#f2fdffed', shade: '#1088c2c9', edge: '#dcfaff92',
    puddle: '#299fd6', dot: ['#e6faff', '#48c8ff', '#1692d4'],
  },
]
const ROOM = 8
const GUIDE = 1.7 // exact main-game aim guide length (metres)
const SOFT_CASING = 'rgba(20, 14, 6, 0.48)'
const STEPS = 2 // smooth spline samples between parcels (fast for 2 live streams)
const MAX_SAMPLES = 768
const MAX_FX = 120
const MAX_PUDDLES = 36
const MAX_RIPPLES = 10
const NECK_FROM = 0.62
const DROPS_FROM = 0.86
const WHOLE = 0.8
const [px, py, pr, pnx, pny, pt] = Array.from({ length: 6 }, () => new Float32Array(MAX_SAMPLES))
const run = []
let dotCache = null
function dotSprites() {
  if (dotCache) return dotCache
  dotCache = INK.map((ink) => {
    const cv = document.createElement('canvas')
    cv.width = cv.height = 40
    const g = cv.getContext('2d')
    g.fillStyle = ink.casing
    g.beginPath()
    g.arc(20, 20, 11.5, 0, Math.PI * 2)
    g.fill()
    const core = g.createLinearGradient(20, 13, 20, 27)
    core.addColorStop(0, ink.dot[0])
    core.addColorStop(0.5, ink.dot[1])
    core.addColorStop(1, ink.dot[2])
    g.fillStyle = core
    g.beginPath()
    g.arc(20, 20, 7.6, 0, Math.PI * 2)
    g.fill()
    return cv
  })
  return dotCache
}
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
const ovalPath = (path, x, y, rx, ry, angle) => {
  path.moveTo(x + rx * Math.cos(angle), y + rx * Math.sin(angle))
  path.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2, true)
}

// The mark of a side: a dot or a diamond.
export function mark(c, side, x, y, r) {
  c.beginPath()
  if (side) {
    c.moveTo(x, y - r * 1.25)
    c.lineTo(x + r * 1.25, y)
    c.lineTo(x, y + r * 1.25)
    c.lineTo(x - r * 1.25, y)
    c.closePath()
  } else c.arc(x, y, r, 0, Math.PI * 2)
}
// What the body drawing asks of a game, for somebody who has none.
const actor = (i) => ({
  level: { weather: 'calm', room: ROOM }, tilt: 52, angle: 52, power: 44, stamina: 100, firing: false, kick: 0, kickSpeed: 0, time: 0,
  reaction: 0, zone: '', soaked: -1, selfStains: [], drinkAnim: 0, evolution: { id: INK[i].band, bulk: 1 }, index: 0,
})

export class DuelView {
  // `back`: the canvas beneath, where the room is painted once.
  constructor(canvas, back) {
    this.canvas = canvas
    this.c = canvas.getContext('2d')
    this.b = brushes(this.c)
    this.back = back
    this.body = document.createElement('canvas').getContext('2d')
    this.bodyBrush = brushes(this.body)
    this.actors = [actor(0), actor(1)]
    this.governor = renderGovernor()
    this.quality = RENDER_QUALITY[0]
    this.reset()
  }
  reset() {
    this.sparks = []
    this.wetSpots = []
    this.fx = []
    this.ripples = []
    this.decorN = 1
  }
  decor() {
    this.decorN = (Math.imul(this.decorN, 1664525) + 1013904223) >>> 0
    return this.decorN / 4294967296
  }
  // `foot`: how far the room for the keys at the bottom reaches up, in pixels.
  resize(foot = 0) {
    const { clientWidth: w, clientHeight: h } = this.canvas
    if (!w || !h) return
    const device = devicePixelRatio || 1
    const ground = Math.round(Math.min(h * 0.86, h - foot - 8))
    if (this.w === w && this.h === h && this.device === device && this.ground === ground) return
    Object.assign(this, { w, h, device, ground })
    this.sx = Math.min(arenaWidth(w, h) / 10.6, ground / 4.2)
    this.sy = this.sx
    this.sizeScene()
    const plateDpr = renderDpr(w, h, device, 2, 3_000_000)
    this.back.width = Math.round(w * plateDpr)
    this.back.height = Math.round(h * plateDpr)
    const back = this.back.getContext('2d')
    back.setTransform(plateDpr, 0, 0, plateDpr, 0, 0)
    paintRoom(back, null, w, h, ground, this.sy, ROOM)
  }
  // A quality change only resizes the animated layer, never the static room or the playfield.
  sizeScene() {
    const { w, h, quality, device } = this
    this.dpr = renderDpr(w, h, device, quality.dpr, quality.pixels)
    this.canvas.width = Math.round(w * this.dpr)
    this.canvas.height = Math.round(h * this.dpr)
    this.fine = Math.min(2.5, (this.sy / 100) * this.dpr)
    this.body.canvas.width = Math.ceil(248 * this.fine)
    this.body.canvas.height = Math.ceil(240 * this.fine)
  }
  sampleFrame(now, last) {
    const tier = this.governor.sample(now, last, document.hidden)
    if (tier === undefined) return
    this.quality = RENDER_QUALITY[tier]
    const { w, h, device, quality } = this
    if (w && renderDpr(w, h, device, quality.dpr, quality.pixels) !== this.dpr) this.sizeScene()
  }
  X(x) {
    return this.w / 2 + x * this.sx
  }
  Y(y) {
    return this.ground - y * this.sy
  }
  // Single symmetric domed lid: upright behind the bowl when open, swinging down flat across lidY when shut.
  lidState(lid) {
    if (!lid) return null
    const wobble = lid.warn && this.motion ? 0.1 * lid.warn * (0.5 + 0.5 * Math.sin(this.now * 42)) : 0
    return { shut: lid.shut ? 1 : 0, warn: lid.warn || 0, wobble }
  }
  bowl(lid, time, motion) {
    const { b, c } = this
    const u = this.sy,
      x = this.X(0),
      rx = FIELD.half * this.sx,
      out = (FIELD.half + FIELD.lip) * this.sx,
      top = this.Y(FIELD.rim),
      foot = this.ground,
      strokeW = clamp(u * 0.022, 1.5, 2.6)
    const lidInfo = this.lidState(lid)
    // Contact shadow on the floor.
    contact(b, x, foot, out * 1.24, u * 0.12, 0.58)
    contact(b, x, foot - u * 0.01, out * 0.72, u * 0.05, 0.75)

    // Raised single porcelain lid behind the rim (never two rabbit-ear side flaps).
    if (lidInfo && !lidInfo.shut) {
      const liftY = top - u * (0.38 - lidInfo.wobble * 0.5)
      const domeRx = out * 0.92
      const domeRy = u * (0.42 - lidInfo.wobble * 0.55)
      const fill = b.linear(x - domeRx, liftY - domeRy, x + domeRx, top, '#d6e3e9', '#ffffff', '#edf4f7', '#b6c9d2')
      c.save()
      c.beginPath()
      c.ellipse(x, liftY, domeRx, domeRy, 0, 0, Math.PI * 2)
      c.fillStyle = fill
      c.fill()
      c.lineWidth = strokeW
      c.strokeStyle = lidInfo.warn ? '#e39a19' : '#243540'
      c.stroke()
      c.beginPath()
      c.ellipse(x, liftY, domeRx * 0.74, domeRy * 0.7, 0, 0, Math.PI * 2)
      c.lineWidth = Math.max(1, strokeW * 0.65)
      c.strokeStyle = lidInfo.warn ? '#ffbe3d' : '#c3d3db'
      c.stroke()
      c.restore()
    }

    // Outer ceramic silhouette matching bowlHalfAt(y) (concave toilet pedestal & rounded bowl belly).
    const side = b.linear(x - out, 0, x + out, 0, '#9db2bc', '#e9f2f6', '#ffffff', '#e6eff3', '#93a9b4')
    const ys = [0.81, 0.67, 0.54, 0.42, 0.29, 0.14, 0.07, 0]
    const path = new Path2D()
    path.moveTo(x - bowlHalfAt(ys[0]) * this.sx, this.Y(ys[0]))
    for (let i = 1; i < ys.length; i++) path.lineTo(x - bowlHalfAt(ys[i]) * this.sx, this.Y(ys[i]))
    for (let i = ys.length - 1; i >= 0; i--) path.lineTo(x + bowlHalfAt(ys[i]) * this.sx, this.Y(ys[i]))
    path.closePath()
    b.fill(path, side, '#1b2b34', strokeW)

    // Subtle shaded under-rim belly & waist seam giving 3D porcelain depth.
    c.save()
    c.strokeStyle = 'rgba(28, 52, 66, 0.24)'
    c.lineWidth = Math.max(1.2, u * 0.018)
    c.beginPath()
    c.moveTo(x - bowlHalfAt(0.67) * this.sx * 0.92, this.Y(0.64))
    c.quadraticCurveTo(x, this.Y(0.51), x + bowlHalfAt(0.67) * this.sx * 0.92, this.Y(0.64))
    c.stroke()
    c.strokeStyle = 'rgba(28, 52, 66, 0.16)'
    c.beginPath()
    c.moveTo(x - bowlHalfAt(0.29) * this.sx * 0.95, this.Y(0.29))
    c.quadraticCurveTo(x, this.Y(0.25), x + bowlHalfAt(0.29) * this.sx * 0.95, this.Y(0.29))
    c.stroke()
    c.restore()

    // Flared base trim ring (exact y = 0..0.07 foot collar).
    const baseHalf = bowlHalfAt(0) * this.sx
    b.box(x - baseHalf, this.Y(0.07), baseHalf * 2, this.Y(0) - this.Y(0.07), u * 0.025,
      b.linear(x - baseHalf, 0, x + baseHalf, 0, '#8ba1ac', '#edf5f8', '#b8cbd4', '#7f95a0'), '#1b2b34', strokeW * 0.85)

    // Porcelain rim lip & recessed water basin.
    b.oval(x, top, out, u * 0.095,
      b.linear(x - out, top - u * 0.06, x + out, top + u * 0.06, '#e3edf2', '#ffffff', '#dce8ee'), 0, '#1b2b34', strokeW)
    b.oval(x, top + u * 0.008, rx, u * 0.068,
      b.linear(x, top - u * 0.06, x, top + u * 0.07, '#0d5673', '#238fae', '#62d1e6'), 0, '#224754', Math.max(1, strokeW * 0.6))

    // Animated water highlights & concentric scoring ripples.
    const shift = motion ? Math.sin(time * 2.2) * rx * 0.14 : 0
    b.oval(x - rx * 0.22 + shift, top - u * 0.005, rx * 0.34, u * 0.016, 'rgba(220, 252, 255, 0.78)')
    b.oval(x + rx * 0.28, top + u * 0.015, rx * 0.14, u * 0.011, 'rgba(255, 255, 255, 0.55)')
    for (const rp of this.ripples) {
      const k = (time - rp.at) / 0.55
      if (k < 0 || k >= 1) continue
      const rpx = this.X(rp.x)
      b.oval(rpx, top + u * 0.008, rx * (0.14 + 0.62 * k), u * (0.012 + 0.042 * k),
        null, 0, `rgba(255,255,255,${(0.85 * (1 - k)).toFixed(2)})`, Math.max(1, u * 0.016))
    }

    // Hinge bar along back of the rim.
    b.box(x - out * 0.38, top - u * 0.095, out * 0.76, u * 0.04, u * 0.02, '#b9c9d2', '#1b2b34', Math.max(1, strokeW * 0.7))
  }
  shutLid(lid) {
    if (!lid?.shut) return
    const { b } = this
    const u = this.sy,
      x = this.X(0),
      out = FIELD.lidHalf * this.sx,
      ly = this.Y(FIELD.lidY),
      strokeW = clamp(u * 0.022, 1.5, 2.6)
    // Edge thickness and domed top face covering the rim cleanly.
    b.oval(x, ly + u * 0.032, out, u * 0.095, '#b6c7d0', 0, '#1b2b34', strokeW)
    b.oval(x, ly, out, u * 0.095,
      b.linear(x - out, ly - u * 0.08, x + out, ly + u * 0.08, '#fff7ea', '#f0f5f7', '#d1dfe6'), 0, '#1b2b34', strokeW)
    b.oval(x, ly, out * 0.78, u * 0.062, null, 0, '#ff8f5c', Math.max(1.2, strokeW * 0.7))
  }
  person(i, side, time, motion) {
    const { b, body, c } = this
    const a = this.actors[i]
    const p = pose(a, motion ? time : 0, motion)
    body.setTransform(this.fine, 0, 0, this.fine, 200 * this.fine, 240 * this.fine)
    body.clearRect(-200, -240, 248, 240)
    runner(this.bodyBrush, p, motion ? time : 0)
    const x = this.X(side.sign * FIELD.x),
      k = this.sy / 100
    contact(b, x + side.sign * this.sy * 0.1, this.ground, this.sy * 0.69, this.sy * 0.085, 0.45)
    c.save()
    c.translate(x, this.ground)
    c.scale(-side.sign, 1)
    c.drawImage(body.canvas, -200 * k, -240 * k, 248 * k, 240 * k)
    c.restore()
    // Whose he is, over his head.
    mark(c, i, x + side.sign * this.sy * 0.25, this.Y(2.12), clamp(this.sy * 0.1, 6, 11))
    c.fillStyle = INK[i].main
    c.fill()
    c.lineWidth = 2
    c.strokeStyle = '#0b1216'
    c.stroke()
  }
  // Exact main-game 1.7 m beaded aim guide using the same midpoint integrator.
  aim(i, side, rule, time) {
    if (side.firing || !side.left) return
    const { c } = this
    const sprites = dotSprites()
    const sprite = sprites[i]
    const angle = ((side.angle + swayOf(time, rule.weather)) * Math.PI) / 180
    const v = speedOf(side.power, side.left, rule.weather, 0)
    const d = {
      x: side.sign * FIELD.x,
      y: FIELD.y,
      vx: -side.sign * Math.cos(angle) * v,
      vy: Math.sin(angle) * v,
      age: 0,
    }
    const lvl = { weather: rule.weather, wind: -side.sign * (side.windShift || 0) }
    const { shut } = lidAt(rule, time)
    const path = [{ x: d.x, y: d.y }]
    for (let k = 0; k < 240; k++) {
      const wx = d.x, wy = d.y
      integrate(d, lvl, STEP)
      path.push({ x: d.x, y: d.y })
      if (d.y <= 0 || Math.abs(d.x) > FIELD.end) break
      if (shut && wy > FIELD.lidY && d.y <= FIELD.lidY && Math.abs(d.x) < FIELD.lidHalf) break
      if (wy > FIELD.rim && d.y <= FIELD.rim && Math.abs(d.x) < FIELD.half + FIELD.lip) break
      if (d.y < FIELD.rim && d.y >= 0 && Math.abs(d.x) < bowlHalfAt(d.y)) break
      if (d.age > 0.14 && d.x * side.sign > FIELD.body && d.y < FIELD.tall) break
      if (Math.hypot(d.x - wx, d.y - wy) > 0 && k > 2 && path.length > 200) break
    }
    const u = this.sy
    const gap = Math.max(8, u * 0.18)
    let travelled = 0
    let step = gap * (0.8 + ((time * 0.72) % 1))
    const radius = clamp(u * 0.032, 2.3, 5.4)
    for (let k = 1; k < path.length; k++) {
      const a = path[k - 1], z = path[k]
      const dx = this.X(z.x) - this.X(a.x)
      const dy = this.Y(z.y) - this.Y(a.y)
      const length = Math.hypot(dx, dy)
      if (!length) continue
      const meters = Math.hypot(z.x - a.x, z.y - a.y)
      while (step < length) {
        const along = (travelled + (meters * step) / length) / GUIDE
        if (along >= 1) break
        c.globalAlpha = clamp(6 * (1 - along), 0, 1)
        const sx = this.X(a.x) + (dx * step) / length
        const sy = this.Y(a.y) + (dy * step) / length
        const r = radius * (1 - 0.6 * along * along)
        const s = r * 3
        c.drawImage(sprite, sx - s, sy - s, s * 2, s * 2)
        step += gap
      }
      step -= length
      travelled += meters
      if (travelled >= GUIDE) break
    }
    c.globalAlpha = 1
  }
  // Multi-layered glossy liquid stream ribbon matching water.js.
  stream(i, side, drops, rule, motion) {
    if (!drops.length) return
    const { c } = this
    const ink = INK[i],
      u = this.sy,
      sx = this.sx,
      sy = this.sy
    const casing = new Path2D(),
      ends = new Path2D(),
      body = new Path2D(),
      lit = new Path2D(),
      core = new Path2D(),
      shade = new Path2D(),
      edgeLight = new Path2D(),
      softCasing = new Path2D(),
      loose = new Path2D(),
      glints = new Path2D()
    const drop = (x, y, r, long, angle) => {
      ovalPath(softCasing, x, y, long + 0.9, r + 0.9, angle)
      ovalPath(loose, x, y, long, r, angle)
      if (r > 1.5) ovalPath(glints, x - r * 0.22, y - r * 0.3, r * 0.42, r * 0.26, angle)
    }
    const trace = (path, n, h, dir, first, turn) => {
      for (let j = 0; j < n; j++) {
        const idx = dir > 0 ? j : n - j - 1
        const k = pr[idx] * (h + (turn ? pt[idx] : 0))
        const x = px[idx] + pnx[idx] * k,
          y = py[idx] + pny[idx] * k
        if (!j && first) path.moveTo(x, y)
        else path.lineTo(x, y)
      }
    }
    const band = (path, n, low, high, turn) => {
      trace(path, n, low, 1, true, turn)
      trace(path, n, high, -1, false, turn)
      path.closePath()
    }
    const lone = (p) => {
      const a = hash(p.id + 0.3),
        size = hash(p.id + 1.7),
        along = hash(p.id + 2.9),
        aside = hash(p.id + 4.1)
      const angle = Math.atan2(p.vy, p.vx),
        cos = Math.cos(angle),
        sin = Math.sin(angle)
      const at = (along - 0.5) * p.gap * 0.7,
        off = (aside - 0.5) * p.r * 1.4
      const r = p.r * (0.72 + 0.75 * size * size)
      drop(p.x + cos * at - sin * off, p.y + sin * at + cos * off, r, r * (1.2 + 0.6 * a), angle)
      if (aside > 0.48) {
        const back = at - p.gap * (0.35 + 0.25 * size)
        drop(p.x + cos * back + sin * off, p.y + sin * back - cos * off, p.r * (0.28 + 0.18 * a), p.r * 0.48, angle)
      }
    }
    const pour = () => {
      const n = run.length
      if (!n) return
      if (n === 1) {
        lone(run[0])
        run.length = 0
        return
      }
      let count = 0
      for (let idx = 0; idx < n - 1 && count < MAX_SAMPLES - STEPS - 1; idx++) {
        const a = run[Math.max(0, idx - 1)],
          b0 = run[idx],
          c0 = run[idx + 1],
          d = run[Math.min(n - 1, idx + 2)]
        const last = idx === n - 2 ? STEPS : STEPS - 1
        for (let j = 0; j <= last; j++, count++) {
          const t = j / STEPS
          const s = b0.id + (c0.id - b0.id) * t,
            frac = b0.frac + (c0.frac - b0.frac) * t
          let r = b0.r + (c0.r - b0.r) * t
          if (motion) {
            const wave = 0.55 * Math.sin(s * 2.1) + 0.3 * Math.sin(s * 3.3 + 1.7) + 0.15 * Math.sin(s * 0.73 + 0.4)
            const neck = ease((frac - NECK_FROM) / (DROPS_FROM - NECK_FROM))
            const narrow = Math.max(0, -Math.cos(s * 1.9 + 0.9 * Math.sin(s * 0.47))) ** 2
            r *= (1 - 0.18 * Math.min(1, frac)) * (1 + (0.05 + 0.12 * Math.min(1, frac / NECK_FROM)) * wave) *
              (1 - 0.78 * neck * narrow) * (1 + 0.24 * neck * (1 - narrow))
          }
          px[count] = spline(a.x, b0.x, c0.x, d.x, t)
          py[count] = spline(a.y, b0.y, c0.y, d.y, t)
          pr[count] = r
          pt[count] = motion ? 0.14 * Math.sin(s * 0.9) : 0
        }
      }
      for (let idx = 0; idx < count; idx++) {
        const i0 = Math.max(0, idx - 1),
          i1 = Math.min(count - 1, idx + 1)
        const tx = px[i1] - px[i0],
          ty = py[i1] - py[i0],
          len = Math.hypot(tx, ty) || 1
        pnx[idx] = -ty / len
        pny[idx] = tx / len
      }
      const edge = clamp(u * 0.012, 1.3, 2.2)
      for (let k = 0; k < 2; k++) {
        const idx = k ? count - 1 : 0
        const angle = Math.atan2(pny[idx], pnx[idx])
        ovalPath(casing, px[idx], py[idx], pr[idx] + edge, pr[idx] + edge, angle)
        ovalPath(ends, px[idx], py[idx], pr[idx], pr[idx], angle)
      }
      for (let idx = 0; idx < count; idx++) {
        const k = pr[idx] + edge
        if (idx) casing.lineTo(px[idx] + pnx[idx] * k, py[idx] + pny[idx] * k)
        else casing.moveTo(px[idx] + pnx[idx] * k, py[idx] + pny[idx] * k)
      }
      for (let idx = count - 1; idx >= 0; idx--) casing.lineTo(px[idx] - pnx[idx] * (pr[idx] + edge), py[idx] - pny[idx] * (pr[idx] + edge))
      casing.closePath()
      band(body, count, -1, 1)
      band(lit, count, -0.73, -0.23, true)
      band(core, count, -0.51, -0.26, true)
      band(shade, count, 0.38, 0.92)
      band(edgeLight, count, 0.37, 0.54)
      run.length = 0
    }
    let torn = null
    const add = (d) => {
      const speed = Math.max(1.75, Math.hypot(d.vx, d.vy))
      const press = clamp((d.pressure ?? 100) / 100, 0, 1)
      const r = Math.max(1.6, u * 0.032 * (0.58 + 0.42 * press) * Math.sqrt(8.4 / speed))
      const gravity = d.ay < 0 ? -d.ay : rule.g
      let frac = 0,
        broken = false
      if (motion) {
        const flight = Math.max(0.8, (2 * (d.vy + gravity * d.age)) / gravity)
        const hold = clamp(0.4 + press - 0.36, 0.4, 1)
        frac = d.age / (flight * hold)
        if (press >= 0.6 && d.age * speed < WHOLE) frac = Math.min(frac, NECK_FROM)
        broken = frac > DROPS_FROM + (hash(d.n) - 0.5) * 0.1
      }
      const p = { x: this.X(d.x), y: this.Y(d.y), vx: d.vx * sx, vy: -d.vy * sy, r, frac, id: d.n, gap: (speed * sy) / 60 }
      if (d.clashed) {
        pour()
        torn = null
        const angle = Math.atan2(p.vy, p.vx)
        const dr = r * (0.62 + 0.25 * hash(d.n + 0.7))
        drop(p.x, p.y, dr, dr * (1.25 + Math.min(1, 0.2 * speed)), angle)
        return
      }
      const last = run[run.length - 1] ?? torn
      const maxGap = press < 0.5 ? sy * 0.17 : sy * 0.265
      if (last && (p.id > last.id + 1 || Math.hypot(p.x - last.x, p.y - last.y) > maxGap)) {
        pour()
        torn = null
      }
      const sputter = press < 0.36
      if (sputter || broken) {
        pour()
        lone(p)
        torn = sputter ? null : p
      } else {
        if (!run.length && torn) run.push({ ...torn, r: torn.r * 0.45 })
        torn = null
        run.push(p)
      }
    }
    for (const d of drops) add(d)
    const last = drops.at(-1)
    if (side.firing && last && last.age < 0.025) add({ ...last, x: last.ox, y: last.oy, age: 0, clashed: false })
    pour()
    c.fillStyle = ink.casing; c.fill(casing)
    c.fillStyle = ink.body; c.fill(ends); c.fill(body)
    c.fillStyle = ink.lit; c.fill(lit)
    c.fillStyle = ink.core; c.fill(core)
    c.fillStyle = ink.shade; c.fill(shade)
    c.fillStyle = ink.edge; c.fill(edgeLight)
    c.fillStyle = SOFT_CASING; c.fill(softCasing)
    c.fillStyle = ink.body; c.fill(loose)
    c.fillStyle = '#fffbe0'; c.fill(glints)
  }
  floorWater(time) {
    const { b, c } = this
    const u = this.sy
    for (const f of this.wetSpots) {
      const x = this.X(f.x)
      const y = this.Y(0)
      const age = time - f.last
      const size = f.r * u * (1 - 0.2 * Math.exp(-Math.max(0, age) * 7))
      const color = INK[f.i].puddle
      b.oval(x, y, size, size * 0.18, color + '99', 0, '#fff3d688', 0.85)
      b.oval(x - size * 0.26, y - size * 0.06, size * 0.36, size * 0.022, 'rgba(255,255,225,0.75)')
      if (age >= 0 && age < 0.4) {
        c.globalAlpha = 0.6 * (1 - age / 0.4)
        b.oval(x, y, size * (age * 2 + 0.22), size * (age * 0.38 + 0.025), null, 0, '#ffffff', 1)
        c.globalAlpha = 1
      }
    }
  }
  // What happened in a step: floor puddles, bowl ripples, splash droplets & clash sparks.
  note(events, time) {
    for (const e of events) {
      const i = e.side > 0 ? 1 : 0
      if (e.type === 'in') {
        if (this.ripples.length < MAX_RIPPLES && (!this.ripples.length || time - this.ripples.at(-1).at > 0.06))
          this.ripples.push({ x: e.x, at: time })
        if (this.fx.length < MAX_FX) {
          for (let k = 0; k < 2; k++) {
            const side = k ? 1 : -1
            this.fx.push({
              x: e.x + side * 0.02, y: FIELD.rim + 0.02,
              vx: side * (0.35 + this.decor() * 0.65), vy: 0.7 + this.decor() * 0.9,
              color: k ? '#fffbe0' : INK[i].light, life: 0.18 + this.decor() * 0.12, surface: FIELD.rim - 0.02, size: 0.8 + this.decor() * 0.6,
            })
          }
        }
        continue
      }
      if (e.type === 'floor') {
        const near = this.wetSpots.find((f) => f.i === i && Math.abs(f.x - e.x) < 0.18)
        if (near) {
          near.r = Math.min(0.28, near.r + 0.008)
          near.last = time
        } else {
          this.wetSpots.push({ i, x: e.x, r: 0.075, last: time })
          if (this.wetSpots.length > MAX_PUDDLES) this.wetSpots.shift()
        }
      }
      if (e.type === 'clash' || e.type === 'rim' || e.type === 'lid') {
        if (this.sparks.length < 90) this.sparks.push({ ...e, at: time })
      }
      if (this.fx.length < MAX_FX && (e.type === 'clash' || e.type === 'rim' || e.type === 'lid' || e.type === 'floor')) {
        const n = e.type === 'clash' ? 3 : 2
        for (let k = 0; k < n; k++) {
          const ang = Math.PI * (0.15 + this.decor() * 0.7)
          const spd = (e.type === 'clash' ? 1.4 : 0.9) + this.decor() * 1.4
          this.fx.push({
            x: e.x, y: e.y + 0.02,
            vx: Math.cos(ang) * spd * (k % 2 ? 1 : -1), vy: Math.sin(ang) * spd,
            color: e.type === 'clash' ? '#ffffff' : INK[i].light,
            life: 0.16 + this.decor() * 0.16, surface: e.type === 'floor' ? 0 : Math.max(0, e.y - 0.15), size: 0.75 + this.decor() * 0.65,
          })
        }
      }
    }
    if (this.sparks.length > 90) this.sparks.splice(0, this.sparks.length - 90)
  }
  effects(time, dt, g, motion) {
    const { c, b } = this
    this.sparks = this.sparks.filter((s) => time - s.at < 0.28 && time >= s.at)
    this.ripples = this.ripples.filter((r) => time - r.at < 0.55 && time >= r.at)
    if (!motion) return
    stepParticles(this.fx, clamp(dt, 0, 0.05), g)
    const u = this.sy
    for (let i = 0, n = Math.round(this.fx.length * this.quality.particles); i < n; i++) {
      const d = this.fx[i]
      const r = u * d.size * 0.011 * clamp(d.life * 7, 0, 1)
      const a = Math.atan2(-d.vy, d.vx)
      b.oval(this.X(d.x), this.Y(d.y), r * 1.25, r * 0.72, d.color, a)
    }
    c.lineWidth = 1.8
    for (const s of this.sparks) {
      const k = (time - s.at) / 0.28,
        x = this.X(s.x),
        y = this.Y(s.y)
      c.globalAlpha = 1 - k
      c.strokeStyle = s.type === 'clash' ? '#ffffff' : INK[s.side < 0 ? 0 : 1].light
      const r = (s.type === 'clash' ? 0.15 : 0.09) * u * (0.3 + k)
      c.beginPath()
      if (s.type === 'clash') {
        for (let idx = 0; idx < 6; idx++) {
          const a = (idx * Math.PI) / 3 + s.at * 9
          c.moveTo(x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.45)
          c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
        }
      } else c.ellipse(x, y, r, r * 0.35, 0, Math.PI, Math.PI * 2)
      c.stroke()
    }
    c.globalAlpha = 1
  }
  draw(duel, { motion = true, dt = 0, mood } = {}) {
    if (!this.w) return
    const { c } = this
    const time = (this.now = duel.time)
    this.motion = motion
    const lid = duel.rule.lid && lidAt(duel.rule, time)
    duel.sides.forEach((side, i) => {
      const a = this.actors[i]
      a.level.weather = duel.rule.weather
      Object.assign(a, {
        angle: side.angle + swayOf(time, duel.rule.weather),
        power: side.power,
        stamina: staminaOf(side.left),
        firing: side.firing,
        time,
        soaked: side.wetUntil,
        reaction: side.reaction,
        zone: side.zone,
        selfStains: side.stains,
        endMood: mood?.[i] || '',
      })
      if (motion) for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) stepPose(a, 1 / 120)
      else a.tilt = a.angle
    })
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, this.canvas.width, this.canvas.height)
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    this.floorWater(time)
    this.bowl(lid, time, motion)
    duel.sides.forEach((side, i) => this.person(i, side, time, motion))
    if (!duel.over) duel.sides.forEach((side, i) => this.aim(i, side, duel.rule, time))
    duel.drops.forEach((drops, i) => this.stream(i, duel.sides[i], drops, duel.rule, motion))
    this.shutLid(lid)
    this.effects(time, dt, duel.rule.g, motion)
  }
}
