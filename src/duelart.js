// The picture of Crossing Streams. It only reads the match: gold and dots for the left, blue and diamonds
// for the right, so the two are told apart without their colours too.
import { DROPS, FIELD, lidAt, speedOf, swayOf } from './duel.js'
import { brushes, contact } from './paint.js'
import { pose, stepPose } from './rig.js'
import { paintRoom } from './room.js'
import { runner } from './runner.js'
import { clamp } from './physics.js'

export const INK = [
  { main: '#ffcf33', light: '#fff2b8', dark: '#5d4300', band: 'gold' },
  { main: '#45c8ff', light: '#d8f5ff', dark: '#06405e', band: 'sky' },
]
const ROOM = 8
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
  level: { weather: 'calm', room: ROOM }, tilt: 55, angle: 55, power: 60, stamina: 100, firing: false, kick: 0, kickSpeed: 0, time: 0,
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
    this.sparks = []
  }
  // `foot`: how far the room for the keys at the bottom reaches up, in pixels.
  resize(foot = 0) {
    const { clientWidth: w, clientHeight: h } = this.canvas
    if (!w || !h) return
    const dpr = Math.min(devicePixelRatio || 1, 2)
    const ground = Math.round(Math.min(h * 0.86, h - foot - 8))
    if (this.w === w && this.h === h && this.dpr === dpr && this.ground === ground) return
    Object.assign(this, { w, h, dpr, ground })
    for (const cv of [this.canvas, this.back]) {
      cv.width = Math.round(w * dpr)
      cv.height = Math.round(h * dpr)
    }
    this.sx = Math.min(w / 10.6, ground / 4.2)
    this.sy = clamp((ground * 0.62) / 3.1, this.sx, this.sx * 1.6)
    // The body is drawn at the size it is shown, and no larger.
    this.fine = Math.min(2.5, (this.sy / 100) * dpr)
    this.body.canvas.width = Math.ceil(248 * this.fine)
    this.body.canvas.height = Math.ceil(240 * this.fine)
    const back = this.back.getContext('2d')
    back.setTransform(dpr, 0, 0, dpr, 0, 0)
    paintRoom(back, null, w, h, ground, this.sy, ROOM)
  }
  X(x) {
    return this.w / 2 + x * this.sx
  }
  Y(y) {
    return this.ground - y * this.sy
  }
  // The bowl from the front, the same on both sides.
  bowl(lid) {
    const { b, c } = this
    const u = this.sy,
      x = this.X(0),
      rx = FIELD.half * this.sx,
      out = rx + FIELD.lip * this.sx,
      top = this.Y(FIELD.rim),
      foot = this.ground
    contact(b, x, foot, out * 1.15, u * 0.1, 0.6)
    const side = b.linear(x - out, 0, x + out, 0, '#aebfc6', '#ffffff', '#f3f8fa', '#ffffff', '#aebfc6')
    const path = new Path2D()
    path.moveTo(x - out, top)
    path.bezierCurveTo(x - out, top + u * 0.4, x - rx * 0.62, top + u * 0.42, x - rx * 0.56, foot - u * 0.1)
    path.lineTo(x - rx * 0.72, foot)
    path.lineTo(x + rx * 0.72, foot)
    path.lineTo(x + rx * 0.56, foot - u * 0.1)
    path.bezierCurveTo(x + rx * 0.62, top + u * 0.42, x + out, top + u * 0.4, x + out, top)
    path.closePath()
    b.fill(path, side, '#1b2a30', 2)
    b.oval(x, top, out, u * 0.085, '#f8fcfd', 0, '#1b2a30', 2)
    b.oval(x, top + 1, rx, u * 0.06, '#2f8aa0')
    b.oval(x - rx * 0.25, top, rx * 0.4, u * 0.018, '#d9fbff')
    if (!lid) return
    // Two flaps: up beside the rim, down over it. They twitch before they fall.
    const open = lid.shut ? 0 : 1 - 0.16 * lid.warn * (0.5 + 0.5 * Math.sin(this.now * 40))
    for (const s of [-1, 1]) {
      c.save()
      c.translate(x + s * out, top)
      c.rotate(s * open * 1.75)
      b.box(s < 0 ? 0 : -out, -u * 0.075, out, u * 0.075, u * 0.03, lid.shut ? '#ff7a5c' : lid.warn ? '#ffc53d' : '#e8eff2', '#1b2a30', 2)
      c.restore()
    }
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
    b.c.fillStyle = INK[i].main
    c.fill()
    c.lineWidth = 2
    c.strokeStyle = '#0b1216'
    c.stroke()
  }
  // The first part of the way the water would take: the rest is judgement.
  aim(i, side, rule, time) {
    if (side.firing || !side.left) return
    const { c } = this
    const angle = ((side.angle + swayOf(time)) * Math.PI) / 180,
      v = speedOf(side.power, side.left)
    c.fillStyle = INK[i].main
    c.strokeStyle = '#0b1216'
    c.lineWidth = 1.5
    for (let k = 1; k <= 9; k++) {
      const t = k * 0.052 * (9.81 / rule.g) ** 0.5
      const x = side.sign * (FIELD.x - Math.cos(angle) * v * t),
        y = FIELD.y + Math.sin(angle) * v * t - (rule.g * t * t) / 2
      mark(c, i, this.X(x), this.Y(y), 4.4 - k * 0.27)
      c.stroke()
      c.fill()
    }
  }
  stream(i, drops) {
    const { c } = this
    const ink = INK[i],
      wide = clamp(this.sy * 0.075, 4, 8)
    const jet = new Path2D(),
      marks = [],
      loose = []
    let last = null
    for (const d of drops) {
      if (d.clashed) {
        loose.push(d)
        last = null
        continue
      }
      const x = this.X(d.x),
        y = this.Y(d.y)
      // A release and restart can be far apart even with consecutive parcel numbers.
      if (last && d.n === last.n + 1 && Math.hypot(d.x - last.x, d.y - last.y) <= 0.265) jet.lineTo(x, y)
      else jet.moveTo(x, y), jet.lineTo(x + 0.01, y)
      if (d.n % 9 === 0) marks.push([x, y])
      last = d
    }
    c.lineJoin = c.lineCap = 'round'
    for (const [color, width] of [[ink.dark, wide + 3.5], [ink.main, wide], [ink.light, wide * 0.3]]) {
      c.strokeStyle = color
      c.lineWidth = width
      c.stroke(jet)
    }
    for (const [x, y] of marks) {
      mark(c, i, x, y, wide * 0.62)
      c.fillStyle = '#fff'
      c.fill()
      c.lineWidth = 1.2
      c.strokeStyle = ink.dark
      c.stroke()
    }
    for (const d of loose) {
      mark(c, i, this.X(d.x), this.Y(d.y), wide * (0.36 + 0.1 * (d.n % 3)))
      c.fillStyle = ink.main
      c.fill()
      c.lineWidth = 1.2
      c.strokeStyle = ink.dark
      c.stroke()
    }
  }
  // What happened in a step, for the splashes. Looks only.
  note(events, time) {
    for (const e of events) if (e.type !== 'in' || this.sparks.length < 60) this.sparks.push({ ...e, at: time })
    if (this.sparks.length > 120) this.sparks.splice(0, this.sparks.length - 120)
  }
  splashes(time, motion) {
    const { c } = this
    this.sparks = this.sparks.filter((s) => time - s.at < 0.32 && time >= s.at)
    if (!motion) return
    c.lineWidth = 1.8
    for (const s of this.sparks) {
      const k = (time - s.at) / 0.32,
        x = this.X(s.x),
        y = this.Y(s.y)
      c.globalAlpha = 1 - k
      c.strokeStyle = s.type === 'clash' ? '#ffffff' : INK[s.side < 0 ? 0 : 1].light
      const r = (s.type === 'clash' ? 0.17 : 0.1) * this.sy * (0.3 + k)
      c.beginPath()
      if (s.type === 'clash')
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 + s.at * 9
          c.moveTo(x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.45)
          c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
        }
      else c.ellipse(x, y, r, r * 0.35, 0, Math.PI, Math.PI * 2)
      c.stroke()
    }
    c.globalAlpha = 1
  }
  draw(duel, { motion = true, dt = 0, mood } = {}) {
    if (!this.w) return
    const { c } = this
    const time = (this.now = duel.time)
    duel.sides.forEach((side, i) => {
      const a = this.actors[i]
      Object.assign(a, { angle: side.angle + swayOf(time), power: side.power, stamina: (100 * side.left) / DROPS, firing: side.firing, time, soaked: side.wetUntil, endMood: mood?.[i] || '' })
      if (motion) for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) stepPose(a, 1 / 120)
      else a.tilt = a.angle
    })
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, this.canvas.width, this.canvas.height)
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    this.bowl(duel.rule.lid && lidAt(duel.rule, time))
    duel.sides.forEach((side, i) => this.person(i, side, time, motion))
    if (!duel.over) duel.sides.forEach((side, i) => this.aim(i, side, duel.rule, time))
    duel.drops.forEach((drops, i) => this.stream(i, drops))
    this.splashes(time, motion)
  }
}
