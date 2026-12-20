import { TANK, WIDTH, RIM, ORIGIN, targetX, predict, clamp, bowlScale } from './physics.js'
import { brushes, stops } from './paint.js'
import { runner } from './runner.js'
import { pose, bodyCollider } from './rig.js'
import { paintRoom, sunlight, foregroundWeather, drawBumpers, obstruction, contact } from './room.js'
import { floorWater, aim, stream } from './water.js'
import { toiletSprite } from './toilets.js'

const canvas = document.querySelector('#scene')
const atlas = document.querySelector('#rooms')
const room = document.querySelector('#sky')
const upright = document.querySelector('#portrait')
const bowl = document.querySelector('#bowl')
const deck = document.querySelector('.deck')
const banner = document.querySelector('.level')
const envHud = document.querySelector('#env-hud') || document.querySelector('#wind')
const c = canvas.getContext('2d', { alpha: false })
const b = brushes(c)
function layer(w, h) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  return el.getContext('2d')
}
const background = layer(1, 1)
const body = layer(620, 600)
const projection = layer(160, 160)
const bodyBrush = brushes(body)
let w,
  h,
  dpr,
  baseX,
  baseY,
  ground,
  roomAbove,
  zoom = 1,
  userZoom = 1,
  zoomMode = 'fit'
let lastGame
export function getZoom() {
  return { mode: zoomMode, factor: userZoom, percent: Math.round(userZoom * 100) }
}
export function setZoom(action) {
  if (action === 'in') {
    userZoom = clamp(Math.round((userZoom + 0.15) * 100) / 100, 0.6, 1.5)
    zoomMode = 'manual'
  } else if (action === 'out') {
    userZoom = clamp(Math.round((userZoom - 0.15) * 100) / 100, 0.6, 1.5)
    zoomMode = 'manual'
  } else {
    userZoom = 1
    zoomMode = 'fit'
  }
  return getZoom()
}
function changeRoom(index) {
  paintRoom(background, index ? atlas : h > w * 1.19 ? upright : room, w, h, ground, baseY, index)
}
function resize() {
  dpr = Math.min(window.devicePixelRatio, 2)
  w = canvas.clientWidth
  h = canvas.clientHeight
  if (!w || !h) return
  canvas.width = background.canvas.width = Math.round(w * dpr)
  canvas.height = background.canvas.height = Math.round(h * dpr)
  background.setTransform(dpr, 0, 0, dpr, 0, 0)
  const meterTop = deck.getBoundingClientRect().top
  ground = Math.round(meterTop - clamp(h * 0.017, 4, 20))
  roomAbove = ground - banner.getBoundingClientRect().bottom - 12
  const portrait = clamp((ground / w - 0.57) / 0.67, 0, 1)
  baseX = Math.min(w / (WIDTH + portrait * 1.86), ground / 3.88)
  baseY = Math.min(baseX * (1.02 + portrait * 0.94), ground / 3.84)
  changeRoom(lastGame?.level.room || 0)
  if (lastGame) draw(lastGame)
}
const observer = new ResizeObserver(resize)
for (const el of [canvas, deck, banner]) observer.observe(el)
room.addEventListener('load', resize)
atlas.addEventListener('load', resize)
upright.addEventListener('load', resize)
bowl.addEventListener('load', resize)
document.fonts.ready.then(resize)
resize()
export function worldScale() {
  return baseX
}

function metrics(g) {
  // Static camera framing based strictly on stage geometry so dragging sliders
  // or firing never shifts or pumps the scene.
  let stagePeak = 2.85
  if (g.level.lift) stagePeak = Math.max(stagePeak, g.level.lift + 2.15)
  if (g.level.wall) stagePeak = Math.max(stagePeak, g.level.wall[1] + 0.65)
  if (g.level.bumpers) {
    for (const bm of g.level.bumpers) stagePeak = Math.max(stagePeak, bm.y1 + 0.35, bm.y2 + 0.35)
  }
  const reserve =
    envHud && w * 0.8 < h && w < 741
      ? Math.max(0, envHud.getBoundingClientRect().bottom - banner.getBoundingClientRect().bottom)
      : 0
  const fitScale = clamp((roomAbove - reserve) / (baseY * (stagePeak + 0.12)), 0.46, 1)
  const targetZoom = fitScale * userZoom
  zoom = lastGame === g && g.motion ? zoom + (targetZoom - zoom) * 0.22 : targetZoom
  if (Math.abs(zoom - targetZoom) < 0.001) zoom = targetZoom
  const sx = baseX * zoom,
    sy = baseY * zoom
  const X = (x) => w * 0.5 + (x - WIDTH * 0.5) * sx,
    Y = (y) => ground - y * sy
  return { w, h, ground, sx, sy, u: sy, X, Y }
}

// The floor is satin stone. Reflections lose definition with distance.
// Composite on a small surface to keep the soft shadows inexpensive at high DPI.
const mirrorFade = stops(projection.createLinearGradient(0, 0, 0, 160), [
  [0, '#0000'],
  [0.38, '#0000'],
  [0.59, '#0002'],
  [0.76, '#0006'],
  [0.95, '#000f'],
  [1, '#000f'],
])
function floorLight(img, light, shade) {
  const [image, x, y, width, height, foot] = img
  const s = projection
  s.clearRect(0, 0, 160, 160)
  s.filter = 'blur(1.2px)'
  s.drawImage(image, 0, 0, 160, 160)
  s.filter = 'none'
  s.globalCompositeOperation = 'source-in'
  s.fillStyle = '#201809'
  s.fillRect(0, 0, 160, 160)
  s.globalCompositeOperation = 'source-over'
  c.save()
  c.translate(x, foot)
  c.transform(1, 0, -0.71, -0.125, 0, 0)
  c.globalAlpha = shade
  c.drawImage(s.canvas, 0, y - foot, width, height)
  c.restore()
  s.clearRect(0, 0, 160, 160)
  s.filter = 'blur(.95px)'
  s.drawImage(image, 0, 0, 160, 160)
  s.filter = 'none'
  s.globalCompositeOperation = 'destination-in'
  s.fillStyle = mirrorFade
  s.fillRect(0, 0, 160, 160)
  s.globalCompositeOperation = 'source-over'
  c.save()
  c.translate(x, foot)
  c.scale(1, -0.83)
  c.globalAlpha = light
  c.drawImage(s.canvas, 0, y - foot, width, height)
  c.restore()
}
function drawActor(m, g, t) {
  const { X, Y, u } = m
  const p = pose(g, g.time)
  body.setTransform(2.5, 0, 0, 2.5, 500, 600)
  body.clearRect(-200, -240, 248, 240)
  runner(bodyBrush, p, t)
  const x = X(ORIGIN.x),
    foot = Y(0),
    factor = u / 100
  const img = [body.canvas, x - factor * 200, foot - factor * 240, factor * 248, factor * 240, foot]
  floorLight(img, 0.25, 0.27)
  contact(b, x - u * 0.1, foot, u * 0.69, u * 0.085, 0.43)
  for (const [fx, fy] of [p.backFoot, p.frontFoot])
    contact(b, x + (fx + 6) * factor, foot, factor * 23, factor * 4, Math.min(0.85, 8.5 / -fy))
  c.drawImage(...img.slice(0, 5))
  return p
}
function drawSpeech(b, m, g, p) {
  const { text, until, started = 0 } = g.speech || {}
  if (!text || g.time >= until) return
  const age = g.time - started
  const remain = until - g.time
  const alpha = clamp(Math.min(age / 0.16, remain / 0.32), 0, 1)
  if (alpha <= 0.02) return
  const { X, Y, u, w } = m
  const factor = u / 100
  const anchorX = X(ORIGIN.x) + p.head[0] * factor
  const anchorY = Y(0) + (p.head[1] - 42) * factor
  const fontSize = Math.round(clamp(u * 0.135, 11, 14))
  c.save()
  c.globalAlpha = alpha
  c.font = `800 ${fontSize}px "Be Vietnam Pro", sans-serif`
  const padX = 11,
    padY = 7
  const tw = c.measureText(text).width
  const bw = Math.min(w - 20, tw + padX * 2)
  const bh = fontSize + padY * 2
  const bx = clamp(anchorX - bw * 0.25, 10, w - bw - 10)
  const by = Math.max(12, anchorY - bh - 12)
  const tailX = clamp(anchorX, bx + 14, bx + bw - 14)

  // Drop shadow & comic speech bubble
  c.shadowColor = '#04121966'
  c.shadowBlur = 10
  c.shadowOffsetY = 3
  b.box(bx, by, bw, bh, 12, '#fffffff2', '#10242c', 2)
  c.shadowBlur = 0
  c.shadowOffsetY = 0
  // Comic tail
  c.beginPath()
  c.moveTo(tailX - 6, by + bh - 1)
  c.lineTo(tailX + 2, by + bh + 9)
  c.lineTo(tailX + 8, by + bh - 1)
  c.closePath()
  c.fillStyle = '#fffffff2'
  c.fill()
  c.strokeStyle = '#10242c'
  c.lineWidth = 2
  c.beginPath()
  c.moveTo(tailX - 6, by + bh - 1)
  c.lineTo(tailX + 2, by + bh + 9)
  c.lineTo(tailX + 8, by + bh - 1)
  c.stroke()
  // Text
  c.fillStyle = '#10242c'
  c.textBaseline = 'middle'
  c.fillText(text, bx + padX, by + bh * 0.5 + 0.5, bw - padX * 2)
  c.restore()
}
function drawBowl(m, t, tx, lift, toiletId) {
  const sprite = toiletSprite(toiletId, bowl)
  if (!sprite || !(sprite.naturalWidth || sprite.width)) return
  const { X, Y, u, sx } = m
  const rimY = Y(lift + RIM),
    foot = Y(lift)
  // Calibrated to the projected opening (260,342) and base (y=590) of the 640px render.
  const k = (foot - rimY) / 248
  const xfactor = k * (sx / u) * bowlScale(u / sx)
  const img = [sprite, X(tx) - 260 * xfactor, rimY - 342 * k, 640 * xfactor, 640 * k, foot]
  if (!lift) {
    floorLight(img, 0.31, 0.24)
  }
  contact(b, X(tx) + 86 * xfactor, foot - 5 * k, 256 * xfactor, 47 * k, 0.56)
  contact(b, X(tx) + 88 * xfactor, foot - 7 * k, 190 * xfactor, 21 * k, 0.92)
  c.drawImage(...img.slice(0, 5))
  // Specular light on the surface stays inside the porcelain lip.
  const waterX = X(tx)
  const highlightX = waterX + sx * (0.16 * Math.sin(t * 2) - 0.1)
  b.oval(highlightX, rimY + 2 * k, 0.106 * sx, 1.2 * k, '#e3ffffcf')
  b.oval(waterX + 0.25 * sx, rimY, 0.06 * sx, 1.6 * k, '#fff9')
}
export function draw(g) {
  if (!baseX) return
  if (lastGame?.level.room !== g.level.room) changeRoom(g.level.room)
  g.aspect = baseY / baseX
  g.level.scale = bowlScale(g.aspect)
  const forecast = predict(
    g.level,
    g.time,
    g.angle,
    g.power,
    g.stamina,
    bodyCollider(g),
    g.activeSwayScale ?? g.evolution?.swayScale ?? 1,
    g.activeSpeedBuff ?? 1,
    g.activeWindShield ?? 1,
  )
  const m = metrics(g)
  lastGame = g
  const level = g.level,
    tx = targetX(level, g.time),
    lift = level.lift || 0
  const t = g.motion ? g.time : 0
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.drawImage(background.canvas, 0, 0)
  c.setTransform(dpr, 0, 0, dpr, 0, 0)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  sunlight(b, m, t, level.room, level)
  floorWater(b, m, g)
  drawBumpers(b, m, level, g, t)
  if (level.wall) obstruction(b, m, level.wall[0], 0.48, level.wall[1], true)
  if (lift) obstruction(b, m, tx + 0.16 * level.scale, 1.78 * level.scale, lift, false)
  drawBowl(m, t, tx, lift, g.toilet)
  const p = drawActor(m, g, t)
  foregroundWeather(b, m, t, level)
  if ((!g.firing || g.supportActive) && !g.ended && g.spent < TANK) aim(b, m, g, forecast, t)
  stream(b, m, g)
  drawSpeech(b, m, g, p)
}
